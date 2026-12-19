// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SignoLocker — Cofre Timelock Auditável para LP Tokens e Reserva de SING na Polygon
/// @notice Permite travar qualquer ERC-20 ou LP token (ex.: SING/POL LP ou reserva de SING)
///         até uma data futura imutável (unlockTime). O prazo só pode ser ESTENDIDO, nunca reduzido.
///         Taxa 0%, sem função de resgate antecipado por admin, 100% verificável no Polygonscan.
///         Autocontido (sem interface no topo para evitar erro de seleção no Remix + Trust Wallet).
contract SignoLocker {
    struct LockItem {
        address token;
        address beneficiary;
        uint256 amount;
        uint64 lockTime;
        uint64 unlockTime;
        bool withdrawn;
        string note;
    }

    uint256 private _lockStatus = 1;
    LockItem[] public locks;
    mapping(address => uint256[]) private _locksByBeneficiary;
    mapping(address => uint256[]) private _locksByToken;

    event TokensLocked(
        uint256 indexed lockId,
        address indexed token,
        address indexed beneficiary,
        uint256 amount,
        uint64 unlockTime,
        string note
    );
    event LockExtended(uint256 indexed lockId, uint64 oldUnlockTime, uint64 newUnlockTime);
    event TokensWithdrawn(uint256 indexed lockId, address indexed token, address indexed beneficiary, uint256 amount);
    event BeneficiaryTransferred(uint256 indexed lockId, address indexed oldBeneficiary, address indexed newBeneficiary);

    modifier nonReentrant() {
        require(_lockStatus == 1, "SignoLocker: reentrant");
        _lockStatus = 2;
        _;
        _lockStatus = 1;
    }

    /// @notice Trava tokens ERC-20 ou LP tokens até _unlockTime (Unix timestamp em segundos)
    /// @dev Requer approve prévio do token para este contrato
    function lock(
        address _token,
        address _beneficiary,
        uint256 _amount,
        uint64 _unlockTime,
        string calldata _note
    ) external nonReentrant returns (uint256 lockId) {
        require(_token != address(0), "SignoLocker: zero token");
        require(_beneficiary != address(0), "SignoLocker: zero beneficiary");
        require(_amount > 0, "SignoLocker: zero amount");
        require(_unlockTime > block.timestamp, "SignoLocker: unlock must be future");

        uint256 beforeBal = _balanceOf(_token, address(this));
        _safeTransferFrom(_token, msg.sender, address(this), _amount);
        uint256 received = _balanceOf(_token, address(this)) - beforeBal;
        require(received > 0, "SignoLocker: zero received");

        lockId = locks.length;
        locks.push(LockItem({
            token: _token,
            beneficiary: _beneficiary,
            amount: received,
            lockTime: uint64(block.timestamp),
            unlockTime: _unlockTime,
            withdrawn: false,
            note: _note
        }));

        _locksByBeneficiary[_beneficiary].push(lockId);
        _locksByToken[_token].push(lockId);

        emit TokensLocked(lockId, _token, _beneficiary, received, _unlockTime, _note);
    }

    /// @notice Estende a data de desbloqueio (nunca permite reduzir o prazo)
    function extendLock(uint256 _lockId, uint64 _newUnlockTime) external {
        require(_lockId < locks.length, "SignoLocker: invalid lockId");
        LockItem storage item = locks[_lockId];
        require(msg.sender == item.beneficiary, "SignoLocker: not beneficiary");
        require(!item.withdrawn, "SignoLocker: already withdrawn");
        require(_newUnlockTime > item.unlockTime, "SignoLocker: must extend");

        uint64 oldTime = item.unlockTime;
        item.unlockTime = _newUnlockTime;
        emit LockExtended(_lockId, oldTime, _newUnlockTime);
    }

    /// @notice Transfere o direito de resgate futuro para outro endereço (ex.: multisig)
    function transferBeneficiary(uint256 _lockId, address _newBeneficiary) external {
        require(_lockId < locks.length, "SignoLocker: invalid lockId");
        require(_newBeneficiary != address(0), "SignoLocker: zero beneficiary");
        LockItem storage item = locks[_lockId];
        require(msg.sender == item.beneficiary, "SignoLocker: not beneficiary");
        require(!item.withdrawn, "SignoLocker: already withdrawn");

        address oldBen = item.beneficiary;
        item.beneficiary = _newBeneficiary;
        _locksByBeneficiary[_newBeneficiary].push(_lockId);
        emit BeneficiaryTransferred(_lockId, oldBen, _newBeneficiary);
    }

    /// @notice Resgata os tokens somente após atingir unlockTime
    function withdraw(uint256 _lockId) external nonReentrant {
        require(_lockId < locks.length, "SignoLocker: invalid lockId");
        LockItem storage item = locks[_lockId];
        require(msg.sender == item.beneficiary, "SignoLocker: not beneficiary");
        require(!item.withdrawn, "SignoLocker: already withdrawn");
        require(block.timestamp >= item.unlockTime, "SignoLocker: still locked");

        item.withdrawn = true;
        _safeTransfer(item.token, item.beneficiary, item.amount);
        emit TokensWithdrawn(_lockId, item.token, item.beneficiary, item.amount);
    }

    // ---------- Consultas públicas ----------

    function lockCount() external view returns (uint256) {
        return locks.length;
    }

    function getLocksByBeneficiary(address _beneficiary) external view returns (uint256[] memory) {
        return _locksByBeneficiary[_beneficiary];
    }

    function getLocksByToken(address _token) external view returns (uint256[] memory) {
        return _locksByToken[_token];
    }

    function timeRemaining(uint256 _lockId) external view returns (uint256) {
        require(_lockId < locks.length, "SignoLocker: invalid lockId");
        LockItem storage item = locks[_lockId];
        if (item.withdrawn || block.timestamp >= item.unlockTime) return 0;
        return item.unlockTime - block.timestamp;
    }

    // ---------- SafeERC20 interno (sem interface no topo) ----------

    function _balanceOf(address token, address account) internal view returns (uint256) {
        (bool ok, bytes memory data) = token.staticcall(abi.encodeWithSelector(0x70a08231, account));
        require(ok && data.length >= 32, "SignoLocker: balanceOf failed");
        return abi.decode(data, (uint256));
    }

    function _safeTransfer(address token, address to, uint256 value) internal {
        (bool ok, bytes memory data) = token.call(abi.encodeWithSelector(0xa9059cbb, to, value));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "SignoLocker: transfer failed");
    }

    function _safeTransferFrom(address token, address from, address to, uint256 value) internal {
        (bool ok, bytes memory data) = token.call(abi.encodeWithSelector(0x23b872dd, from, to, value));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "SignoLocker: transferFrom failed");
    }
}
