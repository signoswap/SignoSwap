// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Interface mínima ERC-20 usada pelo SignoFarm
interface IERC20Minimal {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// @title SignoFarm — Staking / Farming de LP Tokens e SING na Polygon
/// @notice Modelo MasterChef pré-financiado (NÃO exige permissão mint no token SING):
///         - O owner deposita SING via fundRewards() e define taxa por segundo + duração.
///         - Emissão para automaticamente em rewardEndTime (protegendo 100% do principal em stake).
///         - Suporta staking de LP tokens (ex.: ARIES/POL LP, SING/POL LP, USDC/POL LP) e single-stake de SING.
///         - Taxa zero de depósito/saque, ReentrancyGuard nativo e transferência de ownership em 2 passos.
contract SignoFarm {
    uint256 private constant ACC_PRECISION = 1e18;

    struct PoolInfo {
        address stakeToken;       // LP token ou SING
        uint256 allocPoint;       // Peso da pool nas recompensas
        uint256 lastRewardTime;   // Último timestamp contabilizado
        uint256 accRewardPerShare;// Recompensa acumulada por token (escala 1e18)
        uint256 totalStaked;      // Total depositado nesta pool (isolado das recompensas)
    }

    struct UserInfo {
        uint256 amount;           // Quantidade em stake do usuário
        uint256 rewardDebt;       // Dívida de recompensa (padrão MasterChef)
    }

    IERC20Minimal public immutable rewardToken; // SING
    address public owner;
    address public pendingOwner;

    uint256 public rewardPerSecond;
    uint256 public rewardEndTime;
    uint256 public totalAllocPoint;
    uint256 public rewardReserve; // SING disponível exclusivamente para pagar recompensas

    PoolInfo[] public poolInfo;
    mapping(address => bool) public poolAdded;
    mapping(uint256 => mapping(address => UserInfo)) public userInfo;

    uint256 private unlocked = 1;

    event PoolAdded(uint256 indexed pid, address indexed stakeToken, uint256 allocPoint);
    event PoolUpdated(uint256 indexed pid, uint256 allocPoint);
    event RewardsFunded(address indexed funder, uint256 amount, uint256 rewardPerSecond, uint256 rewardEndTime);
    event RewardRateUpdated(uint256 rewardPerSecond, uint256 rewardEndTime);
    event Deposit(address indexed user, uint256 indexed pid, uint256 amount);
    event Withdraw(address indexed user, uint256 indexed pid, uint256 amount);
    event Harvest(address indexed user, uint256 indexed pid, uint256 amount);
    event EmergencyWithdraw(address indexed user, uint256 indexed pid, uint256 amount);
    event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "SignoFarm: forbidden");
        _;
    }

    modifier nonReentrant() {
        require(unlocked == 1, "SignoFarm: reentrant");
        unlocked = 0;
        _;
        unlocked = 1;
    }

    /// @param _rewardToken Endereço do token de recompensa (SING: 0xC127c34e3b974eb58998Ad3E50377b07417d7afD)
    constructor(address _rewardToken) {
        require(_rewardToken != address(0), "SignoFarm: zero reward token");
        rewardToken = IERC20Minimal(_rewardToken);
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    // ---------- Views ----------

    function poolLength() external view returns (uint256) {
        return poolInfo.length;
    }

    /// @notice Retorna recompensa pendente em SING para (pid, user)
    function pendingReward(uint256 _pid, address _user) external view returns (uint256) {
        require(_pid < poolInfo.length, "SignoFarm: invalid pid");
        PoolInfo storage pool = poolInfo[_pid];
        UserInfo storage user = userInfo[_pid][_user];

        uint256 acc = pool.accRewardPerShare;
        uint256 supply = pool.totalStaked;
        uint256 currentTime = _applicableTime();

        if (currentTime > pool.lastRewardTime && supply > 0 && totalAllocPoint > 0 && rewardPerSecond > 0) {
            uint256 elapsed = currentTime - pool.lastRewardTime;
            uint256 reward = (elapsed * rewardPerSecond * pool.allocPoint) / totalAllocPoint;
            if (reward > rewardReserve) {
                reward = rewardReserve;
            }
            acc += (reward * ACC_PRECISION) / supply;
        }

        uint256 accumulated = (user.amount * acc) / ACC_PRECISION;
        if (accumulated <= user.rewardDebt) return 0;
        uint256 pending = accumulated - user.rewardDebt;
        return pending > rewardReserve ? rewardReserve : pending;
    }

    // ---------- Administração (Owner) ----------

    /// @notice Adiciona uma nova pool (LP token ou SING)
    function addPool(address _stakeToken, uint256 _allocPoint) public onlyOwner {
        require(_stakeToken != address(0), "SignoFarm: zero stake token");
        require(!poolAdded[_stakeToken], "SignoFarm: duplicate pool");
        massUpdatePools();

        uint256 lastTime = _applicableTime();
        totalAllocPoint += _allocPoint;
        poolAdded[_stakeToken] = true;

        poolInfo.push(PoolInfo({
            stakeToken: _stakeToken,
            allocPoint: _allocPoint,
            lastRewardTime: lastTime,
            accRewardPerShare: 0,
            totalStaked: 0
        }));

        emit PoolAdded(poolInfo.length - 1, _stakeToken, _allocPoint);
    }

    /// @notice Adiciona várias pools de uma vez (economiza transações no Remix)
    function addPoolsBatch(address[] calldata _stakeTokens, uint256[] calldata _allocPoints) external onlyOwner {
        require(_stakeTokens.length == _allocPoints.length, "SignoFarm: length mismatch");
        for (uint256 i = 0; i < _stakeTokens.length; i++) {
            addPool(_stakeTokens[i], _allocPoints[i]);
        }
    }

    /// @notice Atualiza o peso (allocPoint) de uma pool existente
    function setPoolAllocPoint(uint256 _pid, uint256 _allocPoint) external onlyOwner {
        require(_pid < poolInfo.length, "SignoFarm: invalid pid");
        massUpdatePools();
        totalAllocPoint = totalAllocPoint - poolInfo[_pid].allocPoint + _allocPoint;
        poolInfo[_pid].allocPoint = _allocPoint;
        emit PoolUpdated(_pid, _allocPoint);
    }

    /// @notice Financia o contrato com SING e configura uma nova temporada de recompensas
    /// @dev Requer approve prévio de SING para este contrato.
    ///      Qualquer SING ainda não distribuído da reserva é somado ao novo depósito e dividido por _durationSeconds.
    function fundRewards(uint256 _amount, uint256 _durationSeconds) external onlyOwner nonReentrant {
        require(_durationSeconds >= 1 hours && _durationSeconds <= 3650 days, "SignoFarm: invalid duration");
        massUpdatePools();

        uint256 received = 0;
        if (_amount > 0) {
            uint256 beforeBal = rewardToken.balanceOf(address(this));
            _safeTransferFrom(address(rewardToken), msg.sender, address(this), _amount);
            uint256 afterBal = rewardToken.balanceOf(address(this));
            received = afterBal - beforeBal;
            rewardReserve += received;
        }

        require(rewardReserve > 0, "SignoFarm: empty reward reserve");

        // Calcula quanto ainda falta distribuir no ciclo atual (se ativo) + novo valor
        uint256 remainingFuture = 0;
        if (block.timestamp < rewardEndTime) {
            remainingFuture = (rewardEndTime - block.timestamp) * rewardPerSecond;
        }
        uint256 totalForNewPeriod = remainingFuture + received;
        if (totalForNewPeriod > rewardReserve) {
            totalForNewPeriod = rewardReserve;
        }
        require(totalForNewPeriod >= _durationSeconds, "SignoFarm: amount too small for duration");

        rewardPerSecond = totalForNewPeriod / _durationSeconds;
        rewardEndTime = block.timestamp + _durationSeconds;

        // Sincroniza lastRewardTime de todas as pools para o início da nova taxa
        for (uint256 i = 0; i < poolInfo.length; i++) {
            poolInfo[i].lastRewardTime = block.timestamp;
        }

        emit RewardsFunded(msg.sender, received, rewardPerSecond, rewardEndTime);
    }

    /// @notice Pausa novas emissões mantendo 100% das recompensas já acumuladas sacáveis
    function stopRewards() external onlyOwner {
        massUpdatePools();
        rewardPerSecond = 0;
        rewardEndTime = block.timestamp;
        emit RewardRateUpdated(0, block.timestamp);
    }

    /// @notice Transferência de ownership segura em 2 passos (evita erro de digitação de endereço)
    function transferOwnership(address _newOwner) external onlyOwner {
        require(_newOwner != address(0), "SignoFarm: zero owner");
        pendingOwner = _newOwner;
        emit OwnershipTransferStarted(owner, _newOwner);
    }

    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "SignoFarm: not pending owner");
        address prev = owner;
        owner = pendingOwner;
        pendingOwner = address(0);
        emit OwnershipTransferred(prev, owner);
    }

    // ---------- Operações dos Usuários ----------

    function massUpdatePools() public {
        uint256 len = poolInfo.length;
        for (uint256 pid = 0; pid < len; pid++) {
            updatePool(pid);
        }
    }

    function updatePool(uint256 _pid) public {
        require(_pid < poolInfo.length, "SignoFarm: invalid pid");
        PoolInfo storage pool = poolInfo[_pid];
        uint256 currentTime = _applicableTime();
        if (currentTime <= pool.lastRewardTime) return;

        uint256 supply = pool.totalStaked;
        if (supply == 0 || totalAllocPoint == 0 || rewardPerSecond == 0) {
            pool.lastRewardTime = currentTime;
            return;
        }

        uint256 elapsed = currentTime - pool.lastRewardTime;
        uint256 reward = (elapsed * rewardPerSecond * pool.allocPoint) / totalAllocPoint;
        if (reward > rewardReserve) {
            reward = rewardReserve;
        }

        pool.accRewardPerShare += (reward * ACC_PRECISION) / supply;
        pool.lastRewardTime = currentTime;
    }

    /// @notice Deposita LP tokens (ou SING) e colhe automaticamente recompensas pendentes
    function deposit(uint256 _pid, uint256 _amount) external nonReentrant {
        require(_pid < poolInfo.length, "SignoFarm: invalid pid");
        require(_amount > 0, "SignoFarm: zero amount");
        PoolInfo storage pool = poolInfo[_pid];
        UserInfo storage user = userInfo[_pid][msg.sender];

        updatePool(_pid);

        if (user.amount > 0) {
            uint256 pending = (user.amount * pool.accRewardPerShare) / ACC_PRECISION - user.rewardDebt;
            if (pending > 0) {
                uint256 paid = _safeRewardTransfer(msg.sender, pending);
                emit Harvest(msg.sender, _pid, paid);
            }
        }

        uint256 beforeBal = IERC20Minimal(pool.stakeToken).balanceOf(address(this));
        _safeTransferFrom(pool.stakeToken, msg.sender, address(this), _amount);
        uint256 received = IERC20Minimal(pool.stakeToken).balanceOf(address(this)) - beforeBal;
        require(received > 0, "SignoFarm: zero received");

        user.amount += received;
        pool.totalStaked += received;
        user.rewardDebt = (user.amount * pool.accRewardPerShare) / ACC_PRECISION;

        emit Deposit(msg.sender, _pid, received);
    }

    /// @notice Saca LP tokens (ou SING) e colhe automaticamente recompensas pendentes
    function withdraw(uint256 _pid, uint256 _amount) external nonReentrant {
        require(_pid < poolInfo.length, "SignoFarm: invalid pid");
        require(_amount > 0, "SignoFarm: zero amount");
        PoolInfo storage pool = poolInfo[_pid];
        UserInfo storage user = userInfo[_pid][msg.sender];
        require(user.amount >= _amount, "SignoFarm: insufficient staked");

        updatePool(_pid);

        uint256 pending = (user.amount * pool.accRewardPerShare) / ACC_PRECISION - user.rewardDebt;
        if (pending > 0) {
            uint256 paid = _safeRewardTransfer(msg.sender, pending);
            emit Harvest(msg.sender, _pid, paid);
        }

        user.amount -= _amount;
        pool.totalStaked -= _amount;
        user.rewardDebt = (user.amount * pool.accRewardPerShare) / ACC_PRECISION;

        _safeTransfer(pool.stakeToken, msg.sender, _amount);
        emit Withdraw(msg.sender, _pid, _amount);
    }

    /// @notice Colhe apenas as recompensas em SING sem sacar os LP tokens
    function harvest(uint256 _pid) external nonReentrant {
        require(_pid < poolInfo.length, "SignoFarm: invalid pid");
        PoolInfo storage pool = poolInfo[_pid];
        UserInfo storage user = userInfo[_pid][msg.sender];

        updatePool(_pid);

        uint256 pending = (user.amount * pool.accRewardPerShare) / ACC_PRECISION - user.rewardDebt;
        require(pending > 0, "SignoFarm: nothing to harvest");

        user.rewardDebt = (user.amount * pool.accRewardPerShare) / ACC_PRECISION;
        uint256 paid = _safeRewardTransfer(msg.sender, pending);
        emit Harvest(msg.sender, _pid, paid);
    }

    /// @notice Saque de emergência: devolve 100% do stake sem contabilizar recompensas
    function emergencyWithdraw(uint256 _pid) external nonReentrant {
        require(_pid < poolInfo.length, "SignoFarm: invalid pid");
        PoolInfo storage pool = poolInfo[_pid];
        UserInfo storage user = userInfo[_pid][msg.sender];
        uint256 amount = user.amount;
        require(amount > 0, "SignoFarm: nothing staked");

        user.amount = 0;
        user.rewardDebt = 0;
        pool.totalStaked -= amount;

        _safeTransfer(pool.stakeToken, msg.sender, amount);
        emit EmergencyWithdraw(msg.sender, _pid, amount);
    }

    // ---------- Helpers Internos ----------

    function _applicableTime() internal view returns (uint256) {
        if (rewardEndTime == 0) return block.timestamp;
        return block.timestamp < rewardEndTime ? block.timestamp : rewardEndTime;
    }

    function _safeRewardTransfer(address _to, uint256 _amount) internal returns (uint256 paid) {
        paid = _amount > rewardReserve ? rewardReserve : _amount;
        if (paid > 0) {
            rewardReserve -= paid;
            _safeTransfer(address(rewardToken), _to, paid);
        }
    }

    function _safeTransfer(address token, address to, uint256 value) internal {
        (bool ok, bytes memory data) = token.call(
            abi.encodeWithSelector(IERC20Minimal.transfer.selector, to, value)
        );
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "SignoFarm: transfer failed");
    }

    function _safeTransferFrom(address token, address from, address to, uint256 value) internal {
        (bool ok, bytes memory data) = token.call(
            abi.encodeWithSelector(IERC20Minimal.transferFrom.selector, from, to, value)
        );
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "SignoFarm: transferFrom failed");
    }
}
