// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20Burnable {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function burn(uint256 value) external;
}

/// @title SignoTreasuryVault — Cofre Anti-Inflação (Vesting Decrescente Mensal + Queima Semestral)
/// @notice Trava a reserva de SING (ex.: 90% = 9.000.000.000 SING) com regras imutáveis na Polygon:
///         1) Liberação mensal limitada a um teto percentual (releaseBps) sobre o SALDO RESTANTE no cofre
///            (curva decrescente anti-inflação: a emissão cai naturalmente com o tempo, sem despejo).
///         2) O owner pode sacar MENOS que o teto mensal (ou reduzir o teto permanentemente), mas
///            NUNCA aumentar o percentual nem antecipar datas.
///         3) A cada 180 dias (6 meses), QUALQUER pessoa pode disparar a queima programada (burnBps),
///            reduzindo o totalSupply real via burn() (ou enviando para 0x...dEaD como fallback).
///         4) Taxa 0%, sem backdoor de saque emergencial, transferência de owner em 2 etapas.
contract SignoTreasuryVault {
    address public constant DEAD_ADDRESS = 0x000000000000000000000000000000000000dEaD;
    uint16 public constant MAX_RELEASE_BPS = 1000; // Máx. absoluto: 10% por mês
    uint16 public constant MAX_BURN_BPS = 2500;    // Máx. absoluto: 25% por semestre
    uint64 public constant MIN_RELEASE_INTERVAL = 28 days;
    uint64 public constant MIN_BURN_INTERVAL = 90 days;

    IERC20Burnable public immutable token;

    address public owner;
    address public pendingOwner;
    address public beneficiary;

    uint16 public releaseBps;          // Ex.: 150 = 1,50% do saldo restante por mês
    uint16 public burnBps;             // Ex.: 300 = 3,00% do saldo restante a cada 6 meses
    uint64 public immutable releaseInterval; // Ex.: 30 days (2592000)
    uint64 public immutable burnInterval;    // Ex.: 180 days (15552000)

    uint64 public nextReleaseTime;
    uint64 public nextBurnTime;

    uint256 public totalDeposited;
    uint256 public totalReleased;
    uint256 public totalBurned;

    uint256 private _status = 1;

    event VaultFunded(address indexed sender, uint256 amount, uint256 newBalance);
    event MonthlyReleased(address indexed beneficiary, uint256 amount, uint64 nextReleaseTime);
    event SemiAnnualBurnExecuted(address indexed caller, uint256 amount, bool nativeBurn, uint64 nextBurnTime);
    event ExtraBurnExecuted(address indexed caller, uint256 amount, bool nativeBurn);
    event ReleaseBpsLowered(uint16 oldBps, uint16 newBps);
    event BeneficiaryUpdated(address indexed oldBeneficiary, address indexed newBeneficiary);
    event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "SignoVault: not owner");
        _;
    }

    modifier nonReentrant() {
        require(_status == 1, "SignoVault: reentrant");
        _status = 2;
        _;
        _status = 1;
    }

    /// @param _token Endereço do token ERC-20 (ex.: SING 0xC127c34e3b974eb58998Ad3E50377b07417d7afD)
    /// @param _beneficiary Carteira que recebe as liberações mensais (ex.: sua carteira ou multisig)
    /// @param _releaseBps Percentual máximo por mês em basis points (100 = 1%, 150 = 1,5%, 200 = 2%)
    /// @param _burnBps Percentual de queima semestral em basis points (200 = 2%, 300 = 3%, 500 = 5%)
    /// @param _releaseInterval Intervalo de liberação em segundos (recomendado: 2592000 = 30 dias)
    /// @param _burnInterval Intervalo de queima em segundos (recomendado: 15552000 = 180 dias)
    constructor(
        address _token,
        address _beneficiary,
        uint16 _releaseBps,
        uint16 _burnBps,
        uint64 _releaseInterval,
        uint64 _burnInterval
    ) {
        require(_token != address(0), "SignoVault: zero token");
        require(_beneficiary != address(0), "SignoVault: zero beneficiary");
        require(_releaseBps > 0 && _releaseBps <= MAX_RELEASE_BPS, "SignoVault: invalid releaseBps");
        require(_burnBps <= MAX_BURN_BPS, "SignoVault: invalid burnBps");
        require(_releaseInterval >= MIN_RELEASE_INTERVAL, "SignoVault: release interval too short");
        require(_burnInterval >= MIN_BURN_INTERVAL, "SignoVault: burn interval too short");

        token = IERC20Burnable(_token);
        owner = msg.sender;
        beneficiary = _beneficiary;
        releaseBps = _releaseBps;
        burnBps = _burnBps;
        releaseInterval = _releaseInterval;
        burnInterval = _burnInterval;

        // Cliff automático: 1ª liberação somente após 1 período completo e 1ª queima após 6 meses
        nextReleaseTime = uint64(block.timestamp) + _releaseInterval;
        nextBurnTime = uint64(block.timestamp) + _burnInterval;

        emit OwnershipTransferred(address(0), msg.sender);
    }

    /// @notice Deposita tokens no cofre (requer approve prévio). Qualquer pessoa pode reforçar o cofre.
    function fundVault(uint256 _amount) external nonReentrant {
        require(_amount > 0, "SignoVault: zero amount");
        uint256 beforeBal = token.balanceOf(address(this));
        _safeTransferFrom(address(token), msg.sender, address(this), _amount);
        uint256 received = token.balanceOf(address(this)) - beforeBal;
        require(received > 0, "SignoVault: zero received");

        totalDeposited += received;
        emit VaultFunded(msg.sender, received, token.balanceOf(address(this)));
    }

    /// @notice Libera até o teto mensal (releaseBps do saldo restante) para o beneficiário.
    /// @param _requestedAmount Passe 0 para sacar o teto mensal completo, ou um valor menor para sacar só o necessário
    ///                         e manter o restante travado no cofre (evitando inflação desnecessária).
    function releaseMonthly(uint256 _requestedAmount) external onlyOwner nonReentrant {
        require(block.timestamp >= nextReleaseTime, "SignoVault: next release locked");
        uint256 bal = token.balanceOf(address(this));
        require(bal > 0, "SignoVault: empty vault");

        uint256 maxAllowed = (bal * releaseBps) / 10000;
        require(maxAllowed > 0, "SignoVault: amount too small");

        uint256 amount = (_requestedAmount == 0 || _requestedAmount > maxAllowed)
            ? maxAllowed
            : _requestedAmount;

        // Sempre avança 1 intervalo inteiro a partir de agora (impede acúmulo de meses para despejo)
        nextReleaseTime = uint64(block.timestamp) + releaseInterval;
        totalReleased += amount;

        _safeTransfer(address(token), beneficiary, amount);
        emit MonthlyReleased(beneficiary, amount, nextReleaseTime);
    }

    /// @notice Executa a queima semestral programada (burnBps do saldo restante).
    /// @dev Qualquer endereço da comunidade pode chamar assim que block.timestamp >= nextBurnTime.
    function executeSemiAnnualBurn() external nonReentrant {
        require(burnBps > 0, "SignoVault: burn disabled");
        require(block.timestamp >= nextBurnTime, "SignoVault: next burn locked");
        uint256 bal = token.balanceOf(address(this));
        require(bal > 0, "SignoVault: empty vault");

        uint256 amount = (bal * burnBps) / 10000;
        require(amount > 0, "SignoVault: burn too small");

        nextBurnTime = uint64(block.timestamp) + burnInterval;
        totalBurned += amount;

        bool nativeBurn = _burnOrDead(amount);
        emit SemiAnnualBurnExecuted(msg.sender, amount, nativeBurn, nextBurnTime);
    }

    /// @notice Permite ao owner queimar tokens extras do cofre voluntariamente a qualquer momento
    function burnExtra(uint256 _amount) external onlyOwner nonReentrant {
        require(_amount > 0, "SignoVault: zero amount");
        uint256 bal = token.balanceOf(address(this));
        require(_amount <= bal, "SignoVault: exceeds balance");

        totalBurned += _amount;
        bool nativeBurn = _burnOrDead(_amount);
        emit ExtraBurnExecuted(msg.sender, _amount, nativeBurn);
    }

    /// @notice Permite ao owner REDUZIR permanentemente o teto mensal (nunca permite aumentar)
    function lowerReleaseBps(uint16 _newBps) external onlyOwner {
        require(_newBps > 0 && _newBps < releaseBps, "SignoVault: can only lower");
        uint16 old = releaseBps;
        releaseBps = _newBps;
        emit ReleaseBpsLowered(old, _newBps);
    }

    /// @notice Atualiza o endereço beneficiário que recebe as liberações mensais
    function setBeneficiary(address _newBeneficiary) external onlyOwner {
        require(_newBeneficiary != address(0), "SignoVault: zero beneficiary");
        address old = beneficiary;
        beneficiary = _newBeneficiary;
        emit BeneficiaryUpdated(old, _newBeneficiary);
    }

    function transferOwnership(address _newOwner) external onlyOwner {
        require(_newOwner != address(0), "SignoVault: zero owner");
        pendingOwner = _newOwner;
        emit OwnershipTransferStarted(owner, _newOwner);
    }

    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "SignoVault: not pending owner");
        address old = owner;
        owner = pendingOwner;
        pendingOwner = address(0);
        emit OwnershipTransferred(old, owner);
    }

    // ---------- Consultas públicas (exibição ao vivo na DEX / sobre.html) ----------

    function vaultBalance() external view returns (uint256) {
        return token.balanceOf(address(this));
    }

    function nextMaxReleaseAmount() external view returns (uint256) {
        return (token.balanceOf(address(this)) * releaseBps) / 10000;
    }

    function nextBurnAmount() external view returns (uint256) {
        return (token.balanceOf(address(this)) * burnBps) / 10000;
    }

    function secondsUntilNextRelease() external view returns (uint256) {
        if (block.timestamp >= nextReleaseTime) return 0;
        return nextReleaseTime - block.timestamp;
    }

    function secondsUntilNextBurn() external view returns (uint256) {
        if (block.timestamp >= nextBurnTime) return 0;
        return nextBurnTime - block.timestamp;
    }

    // ---------- Internos ----------

    function _burnOrDead(uint256 _amount) internal returns (bool nativeBurn) {
        // Tenta chamar burn(uint256) nativo para reduzir totalSupply() na blockchain
        (bool ok, ) = address(token).call(abi.encodeWithSelector(IERC20Burnable.burn.selector, _amount));
        if (ok) return true;
        // Fallback universal: envia para 0x...dEaD
        _safeTransfer(address(token), DEAD_ADDRESS, _amount);
        return false;
    }

    function _safeTransfer(address _tok, address _to, uint256 _val) internal {
        (bool ok, bytes memory data) = _tok.call(abi.encodeWithSelector(IERC20Burnable.transfer.selector, _to, _val));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "SignoVault: transfer failed");
    }

    function _safeTransferFrom(address _tok, address _from, address _to, uint256 _val) internal {
        (bool ok, bytes memory data) = _tok.call(abi.encodeWithSelector(IERC20Burnable.transferFrom.selector, _from, _to, _val));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "SignoVault: transferFrom failed");
    }
}
