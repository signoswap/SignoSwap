// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SignoMultiVault — Cofre Anti-Inflação Multi-Token para os 12 Signos na Polygon
/// @notice Um único contrato auditável para trancar 90% de cada um dos 12 tokens dos signos com:
///         1) Liberação mensal máxima decrescente (releaseBps sobre o SALDO RESTANTE de cada signo),
///            com cliff inicial de 30 dias e sem acúmulo de meses atrasados.
///         2) Queima pública semestral automática (burnBps a cada 180 dias) via burn() nativo do ERC-20
///            (fallback 0x...dEaD), executável por signo ou em lote (executeAllSemiAnnualBurns).
///         3) Taxa 0%, sem backdoor de saque antecipado, owner só pode REDUZIR releaseBps ou queimar extras.
contract SignoMultiVault {
    address public constant DEAD_ADDRESS = 0x000000000000000000000000000000000000dEaD;
    uint16 public constant MAX_RELEASE_BPS = 1000; // Máx. absoluto: 10%/mês
    uint16 public constant MAX_BURN_BPS = 2500;    // Máx. absoluto: 25%/semestre
    uint64 public constant MIN_RELEASE_INTERVAL = 28 days;
    uint64 public constant MIN_BURN_INTERVAL = 90 days;

    struct TokenVault {
        bool exists;
        uint64 nextReleaseTime;
        uint64 nextBurnTime;
        uint256 totalDeposited;
        uint256 totalReleased;
        uint256 totalBurned;
    }

    address public owner;
    address public pendingOwner;
    address public beneficiary;

    uint16 public releaseBps;              // Ex.: 150 = 1,50% do saldo restante/mês
    uint16 public burnBps;                 // Ex.: 300 = 3,00% do saldo restante/6 meses
    uint64 public immutable releaseInterval; // Ex.: 2592000 (30 dias)
    uint64 public immutable burnInterval;    // Ex.: 15552000 (180 dias)

    address[] public trackedTokens;
    mapping(address => TokenVault) public vaults;

    uint256 private _status = 1;

    event TokenVaultFunded(address indexed token, address indexed sender, uint256 amount, uint256 newBalance);
    event MonthlyReleased(address indexed token, address indexed beneficiary, uint256 amount, uint64 nextReleaseTime);
    event SemiAnnualBurnExecuted(address indexed token, address indexed caller, uint256 amount, bool nativeBurn, uint64 nextBurnTime);
    event ExtraBurnExecuted(address indexed token, address indexed caller, uint256 amount, bool nativeBurn);
    event ReleaseBpsLowered(uint16 oldBps, uint16 newBps);
    event BeneficiaryUpdated(address indexed oldBeneficiary, address indexed newBeneficiary);
    event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "SignoMultiVault: not owner");
        _;
    }

    modifier nonReentrant() {
        require(_status == 1, "SignoMultiVault: reentrant");
        _status = 2;
        _;
        _status = 1;
    }

    /// @param _beneficiary Carteira que recebe as liberações mensais (ex.: sua carteira ou multisig)
    /// @param _releaseBps Percentual máximo por mês em basis points (recomendado: 150 = 1,5%)
    /// @param _burnBps Percentual de queima semestral em basis points (recomendado: 300 = 3%)
    /// @param _releaseInterval Intervalo de liberação em segundos (recomendado: 2592000 = 30 dias)
    /// @param _burnInterval Intervalo de queima em segundos (recomendado: 15552000 = 180 dias)
    constructor(
        address _beneficiary,
        uint16 _releaseBps,
        uint16 _burnBps,
        uint64 _releaseInterval,
        uint64 _burnInterval
    ) {
        require(_beneficiary != address(0), "SignoMultiVault: zero beneficiary");
        require(_releaseBps > 0 && _releaseBps <= MAX_RELEASE_BPS, "SignoMultiVault: invalid releaseBps");
        require(_burnBps <= MAX_BURN_BPS, "SignoMultiVault: invalid burnBps");
        require(_releaseInterval >= MIN_RELEASE_INTERVAL, "SignoMultiVault: release interval too short");
        require(_burnInterval >= MIN_BURN_INTERVAL, "SignoMultiVault: burn interval too short");

        owner = msg.sender;
        beneficiary = _beneficiary;
        releaseBps = _releaseBps;
        burnBps = _burnBps;
        releaseInterval = _releaseInterval;
        burnInterval = _burnInterval;

        emit OwnershipTransferred(address(0), msg.sender);
    }

    /// @notice Deposita e tranca um token no cofre (requer approve prévio)
    function fundVault(address _token, uint256 _amount) public nonReentrant {
        _fundInternal(_token, _amount);
    }

    /// @notice Deposita e tranca vários tokens (ex.: todos os 12 signos) numa única transação!
    function fundVaultsBatch(address[] calldata _tokens, uint256[] calldata _amounts) external nonReentrant {
        require(_tokens.length > 0 && _tokens.length == _amounts.length, "SignoMultiVault: length mismatch");
        for (uint256 i = 0; i < _tokens.length; i++) {
            _fundInternal(_tokens[i], _amounts[i]);
        }
    }

    function _fundInternal(address _token, uint256 _amount) internal {
        require(_token != address(0), "SignoMultiVault: zero token");
        require(_amount > 0, "SignoMultiVault: zero amount");

        uint256 beforeBal = _balanceOf(_token, address(this));
        _safeTransferFrom(_token, msg.sender, address(this), _amount);
        uint256 afterBal = _balanceOf(_token, address(this));
        uint256 received = afterBal - beforeBal;
        require(received > 0, "SignoMultiVault: zero received");

        TokenVault storage v = vaults[_token];
        if (!v.exists) {
            v.exists = true;
            v.nextReleaseTime = uint64(block.timestamp) + releaseInterval;
            v.nextBurnTime = uint64(block.timestamp) + burnInterval;
            trackedTokens.push(_token);
        }
        v.totalDeposited += received;

        emit TokenVaultFunded(_token, msg.sender, received, afterBal);
    }

    /// @notice Libera até o teto mensal (releaseBps do saldo restante) de um signo específico
    /// @param _requestedAmount Passe 0 para o teto máximo mensal, ou valor menor para sacar só o necessário
    function releaseMonthly(address _token, uint256 _requestedAmount) external onlyOwner nonReentrant {
        TokenVault storage v = vaults[_token];
        require(v.exists, "SignoMultiVault: unknown token");
        require(block.timestamp >= v.nextReleaseTime, "SignoMultiVault: release locked");

        uint256 bal = _balanceOf(_token, address(this));
        require(bal > 0, "SignoMultiVault: empty vault");

        uint256 maxAllowed = (bal * releaseBps) / 10000;
        require(maxAllowed > 0, "SignoMultiVault: amount too small");

        uint256 amount = (_requestedAmount == 0 || _requestedAmount > maxAllowed)
            ? maxAllowed
            : _requestedAmount;

        v.nextReleaseTime = uint64(block.timestamp) + releaseInterval;
        v.totalReleased += amount;

        _safeTransfer(_token, beneficiary, amount);
        emit MonthlyReleased(_token, beneficiary, amount, v.nextReleaseTime);
    }

    /// @notice Executa a queima semestral programada de um signo específico (pública — qualquer carteira pode chamar)
    function executeSemiAnnualBurn(address _token) external nonReentrant {
        require(burnBps > 0, "SignoMultiVault: burn disabled");
        require(_executeBurnInternal(_token), "SignoMultiVault: burn not ready");
    }

    /// @notice Executa a queima semestral de TODOS os signos prontos de uma só vez (pública)
    function executeAllSemiAnnualBurns() external nonReentrant returns (uint256 burnedCount) {
        require(burnBps > 0, "SignoMultiVault: burn disabled");
        uint256 len = trackedTokens.length;
        for (uint256 i = 0; i < len; i++) {
            if (_executeBurnInternal(trackedTokens[i])) {
                burnedCount++;
            }
        }
        require(burnedCount > 0, "SignoMultiVault: no burns ready");
    }

    function _executeBurnInternal(address _token) internal returns (bool) {
        TokenVault storage v = vaults[_token];
        if (!v.exists || block.timestamp < v.nextBurnTime) return false;
        uint256 bal = _balanceOf(_token, address(this));
        if (bal == 0) return false;

        uint256 amount = (bal * burnBps) / 10000;
        if (amount == 0) return false;

        v.nextBurnTime = uint64(block.timestamp) + burnInterval;
        v.totalBurned += amount;

        bool nativeBurn = _burnOrDead(_token, amount);
        emit SemiAnnualBurnExecuted(_token, msg.sender, amount, nativeBurn, v.nextBurnTime);
        return true;
    }

    /// @notice Permite ao owner queimar tokens extras voluntariamente de qualquer signo no cofre
    function burnExtra(address _token, uint256 _amount) external onlyOwner nonReentrant {
        TokenVault storage v = vaults[_token];
        require(v.exists, "SignoMultiVault: unknown token");
        require(_amount > 0, "SignoMultiVault: zero amount");
        uint256 bal = _balanceOf(_token, address(this));
        require(_amount <= bal, "SignoMultiVault: exceeds balance");

        v.totalBurned += _amount;
        bool nativeBurn = _burnOrDead(_token, _amount);
        emit ExtraBurnExecuted(_token, msg.sender, _amount, nativeBurn);
    }

    /// @notice Permite ao owner REDUZIR permanentemente o teto mensal global (nunca permite aumentar)
    function lowerReleaseBps(uint16 _newBps) external onlyOwner {
        require(_newBps > 0 && _newBps < releaseBps, "SignoMultiVault: can only lower");
        uint16 old = releaseBps;
        releaseBps = _newBps;
        emit ReleaseBpsLowered(old, _newBps);
    }

    function setBeneficiary(address _newBeneficiary) external onlyOwner {
        require(_newBeneficiary != address(0), "SignoMultiVault: zero beneficiary");
        address old = beneficiary;
        beneficiary = _newBeneficiary;
        emit BeneficiaryUpdated(old, _newBeneficiary);
    }

    function transferOwnership(address _newOwner) external onlyOwner {
        require(_newOwner != address(0), "SignoMultiVault: zero owner");
        pendingOwner = _newOwner;
        emit OwnershipTransferStarted(owner, _newOwner);
    }

    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "SignoMultiVault: not pending owner");
        address old = owner;
        owner = pendingOwner;
        pendingOwner = address(0);
        emit OwnershipTransferred(old, owner);
    }

    // ---------- Consultas públicas ----------

    function tokenCount() external view returns (uint256) {
        return trackedTokens.length;
    }

    function getTrackedTokens() external view returns (address[] memory) {
        return trackedTokens;
    }

    function getVaultInfo(address _token) external view returns (
        uint256 balance,
        uint256 totalDeposited,
        uint256 totalReleased,
        uint256 totalBurned,
        uint64 nextReleaseTime,
        uint64 nextBurnTime
    ) {
        TokenVault storage v = vaults[_token];
        return (
            _balanceOf(_token, address(this)),
            v.totalDeposited,
            v.totalReleased,
            v.totalBurned,
            v.nextReleaseTime,
            v.nextBurnTime
        );
    }

    // ---------- Helpers internos (sem interface no topo para evitar erro de seleção no Remix!) ----------

    function _balanceOf(address _tok, address _who) internal view returns (uint256) {
        (bool ok, bytes memory data) = _tok.staticcall(abi.encodeWithSelector(0x70a08231, _who));
        require(ok && data.length >= 32, "SignoMultiVault: balanceOf failed");
        return abi.decode(data, (uint256));
    }

    function _burnOrDead(address _tok, uint256 _amount) internal returns (bool) {
        // selector burn(uint256) = 0x42966c68
        (bool ok, ) = _tok.call(abi.encodeWithSelector(0x42966c68, _amount));
        if (ok) return true;
        _safeTransfer(_tok, DEAD_ADDRESS, _amount);
        return false;
    }

    function _safeTransfer(address _tok, address _to, uint256 _val) internal {
        // selector transfer(address,uint256) = 0xa9059cbb
        (bool ok, bytes memory data) = _tok.call(abi.encodeWithSelector(0xa9059cbb, _to, _val));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "SignoMultiVault: transfer failed");
    }

    function _safeTransferFrom(address _tok, address _from, address _to, uint256 _val) internal {
        // selector transferFrom(address,address,uint256) = 0x23b872dd
        (bool ok, bytes memory data) = _tok.call(abi.encodeWithSelector(0x23b872dd, _from, _to, _val));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "SignoMultiVault: transferFrom failed");
    }
}
