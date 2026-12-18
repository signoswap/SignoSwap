// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SignoZodiacNFT — Coleção Oficial ERC-1155 dos 12 Signos + Guardião SING na Polygon
/// @notice 13 NFTs oficiais (ID 0 = Guardião SING Lendário; IDs 1..12 = os 12 Signos do Zodíaco).
///         - Mint pago em SING com QUEIMA AUTOMÁTICA (padrão 50% queimado via SING.burn() + 50% Tesouro/Farm).
///         - 100% compatível com OpenSea, Magic Eden, MetaMask e Trust Wallet (ERC-1155 + EIP-2981 Royalties 5%).
///         - Autocontido (sem imports externos e sem interface no topo para evitar erro de seleção no Remix).
contract SignoZodiacNFT {
    address public constant DEAD_ADDRESS = 0x000000000000000000000000000000000000dEaD;
    uint256 public constant MAX_TOKEN_ID = 12; // 0 = SING, 1..12 = 12 Signos

    string public name = "SignoSwap Zodiac Guardians";
    string public symbol = "SIGNONFT";

    address public immutable singToken;
    address public owner;
    address public pendingOwner;
    address public treasury;

    string public baseURI;           // Ex.: "https://signoswap-a7020.web.app/nft/metadata/"
    string public contractMetadata;  // Ex.: "https://signoswap-a7020.web.app/nft/metadata/collection.json"

    uint16 public burnBps = 5000;    // 50,00% dos SING pagos no mint são queimados automaticamente
    uint16 public royaltyBps = 500;  // 5,00% royalty secundário (EIP-2981 para OpenSea/Magic Eden)
    bool public mintActive = true;

    uint256 public totalSingBurned;
    uint256 public totalSingToTreasury;
    uint256 private _status = 1;

    mapping(uint256 => uint256) public maxSupply;
    mapping(uint256 => uint256) public totalSupply;
    mapping(uint256 => uint256) public mintPrice; // em wei de SING (18 decimais)

    mapping(uint256 => mapping(address => uint256)) private _balances;
    mapping(address => mapping(address => bool)) private _operatorApprovals;

    // Eventos padrão ERC-1155
    event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value);
    event TransferBatch(address indexed operator, address indexed from, address indexed to, uint256[] ids, uint256[] values);
    event ApprovalForAll(address indexed account, address indexed operator, bool approved);
    event URI(string value, uint256 indexed id);

    // Eventos SignoSwap
    event ZodiacMinted(address indexed buyer, uint256 indexed id, uint256 qty, uint256 singBurned, uint256 singTreasury);
    event ConfigUpdated(uint16 burnBps, uint16 royaltyBps, bool mintActive);
    event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "SignoNFT: not owner");
        _;
    }

    modifier nonReentrant() {
        require(_status == 1, "SignoNFT: reentrant");
        _status = 2;
        _;
        _status = 1;
    }

    /// @param _singToken Endereço do token SING (0xC127c34e3b974eb58998Ad3E50377b07417d7afD)
    /// @param _treasury Carteira que recebe a parcela não-queimada (ex.: 0x43B7C63e457Aac6f644a14ECdaafAfEe72AEa82B)
    /// @param _baseURI Prefixo dos metadados (ex.: "https://signoswap-a7020.web.app/nft/metadata/")
    constructor(address _singToken, address _treasury, string memory _baseURI) {
        require(_singToken != address(0), "SignoNFT: zero SING");
        require(_treasury != address(0), "SignoNFT: zero treasury");

        singToken = _singToken;
        owner = msg.sender;
        treasury = _treasury;
        baseURI = _baseURI;
        contractMetadata = string.concat(_baseURI, "collection.json");

        // ID 0: Guardião SING (Lendário — 50 unidades, 50.000 SING)
        maxSupply[0] = 50;
        mintPrice[0] = 50_000 ether;

        // IDs 1..12: Os 12 Signos do Zodíaco (Épicos — 100 unidades cada, 10.000 SING)
        for (uint256 i = 1; i <= MAX_TOKEN_ID; i++) {
            maxSupply[i] = 100;
            mintPrice[i] = 10_000 ether;
        }

        emit OwnershipTransferred(address(0), msg.sender);
    }

    // ---------- Mint Público (pago em SING com queima automática de 50%) ----------

    /// @notice Cunha `qty` unidades do NFT `id` (0..12) pagando em SING (requer approve prévio)
    function mint(uint256 id, uint256 qty) external nonReentrant {
        require(mintActive, "SignoNFT: mint paused");
        require(id <= MAX_TOKEN_ID, "SignoNFT: invalid id");
        require(qty > 0 && qty <= 10, "SignoNFT: invalid qty");
        require(totalSupply[id] + qty <= maxSupply[id], "SignoNFT: sold out");

        uint256 cost = mintPrice[id] * qty;
        uint256 burned = 0;
        uint256 toTreas = 0;

        if (cost > 0) {
            _safeTransferFromSing(msg.sender, address(this), cost);
            burned = (cost * burnBps) / 10000;
            toTreas = cost - burned;

            if (burned > 0) {
                _burnSing(burned);
                totalSingBurned += burned;
            }
            if (toTreas > 0) {
                _safeTransferSing(treasury, toTreas);
                totalSingToTreasury += toTreas;
            }
        }

        _mint(msg.sender, id, qty);
        emit ZodiacMinted(msg.sender, id, qty, burned, toTreas);
    }

    /// @notice Permite ao owner cunhar unidades grátis para sorteios/airdrops da comunidade (respeita maxSupply)
    function ownerMint(address to, uint256 id, uint256 qty) external onlyOwner nonReentrant {
        require(to != address(0), "SignoNFT: zero to");
        require(id <= MAX_TOKEN_ID, "SignoNFT: invalid id");
        require(qty > 0, "SignoNFT: zero qty");
        require(totalSupply[id] + qty <= maxSupply[id], "SignoNFT: exceeds maxSupply");
        _mint(to, id, qty);
    }

    // ---------- Administração ----------

    function setTokenConfig(uint256 id, uint256 _priceSingWei, uint256 _maxSupply) external onlyOwner {
        require(id <= MAX_TOKEN_ID, "SignoNFT: invalid id");
        require(_maxSupply >= totalSupply[id], "SignoNFT: below minted");
        mintPrice[id] = _priceSingWei;
        maxSupply[id] = _maxSupply;
    }

    function setGlobalConfig(uint16 _burnBps, uint16 _royaltyBps, bool _mintActive) external onlyOwner {
        require(_burnBps <= 10000, "SignoNFT: invalid burnBps");
        require(_royaltyBps <= 1000, "SignoNFT: max 10% royalty");
        burnBps = _burnBps;
        royaltyBps = _royaltyBps;
        mintActive = _mintActive;
        emit ConfigUpdated(_burnBps, _royaltyBps, _mintActive);
    }

    function setBaseURI(string calldata _newBaseURI) external onlyOwner {
        baseURI = _newBaseURI;
        contractMetadata = string.concat(_newBaseURI, "collection.json");
        for (uint256 i = 0; i <= MAX_TOKEN_ID; i++) {
            emit URI(uri(i), i);
        }
    }

    function setTreasury(address _newTreasury) external onlyOwner {
        require(_newTreasury != address(0), "SignoNFT: zero treasury");
        treasury = _newTreasury;
    }

    function transferOwnership(address _newOwner) external onlyOwner {
        require(_newOwner != address(0), "SignoNFT: zero owner");
        pendingOwner = _newOwner;
        emit OwnershipTransferStarted(owner, _newOwner);
    }

    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "SignoNFT: not pending owner");
        address old = owner;
        owner = pendingOwner;
        pendingOwner = address(0);
        emit OwnershipTransferred(old, owner);
    }

    // ---------- Metadados & Royalties (OpenSea / Magic Eden / EIP-2981) ----------

    function uri(uint256 id) public view returns (string memory) {
        require(id <= MAX_TOKEN_ID, "SignoNFT: invalid id");
        return string.concat(baseURI, _toString(id), ".json");
    }

    function contractURI() external view returns (string memory) {
        return contractMetadata;
    }

    function royaltyInfo(uint256, uint256 salePrice) external view returns (address receiver, uint256 royaltyAmount) {
        return (treasury, (salePrice * royaltyBps) / 10000);
    }

    function getAllStats() external view returns (
        uint256[13] memory minted,
        uint256[13] memory caps,
        uint256[13] memory prices
    ) {
        for (uint256 i = 0; i <= MAX_TOKEN_ID; i++) {
            minted[i] = totalSupply[i];
            caps[i] = maxSupply[i];
            prices[i] = mintPrice[i];
        }
    }

    function getUserBalances(address account) external view returns (uint256[13] memory bals) {
        for (uint256 i = 0; i <= MAX_TOKEN_ID; i++) {
            bals[i] = _balances[i][account];
        }
    }

    // ---------- Padrão ERC-1155 Completo ----------

    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return
            interfaceId == 0x01ffc9a7 || // ERC-165
            interfaceId == 0xd9b67a26 || // ERC-1155
            interfaceId == 0x0e89341c || // ERC-1155MetadataURI
            interfaceId == 0x2a55205a;   // EIP-2981 Royalties
    }

    function balanceOf(address account, uint256 id) public view returns (uint256) {
        require(account != address(0), "SignoNFT: zero address");
        return _balances[id][account];
    }

    function balanceOfBatch(address[] calldata accounts, uint256[] calldata ids) external view returns (uint256[] memory) {
        require(accounts.length == ids.length, "SignoNFT: length mismatch");
        uint256[] memory out = new uint256[](accounts.length);
        for (uint256 i = 0; i < accounts.length; i++) {
            out[i] = balanceOf(accounts[i], ids[i]);
        }
        return out;
    }

    function setApprovalForAll(address operator, bool approved) external {
        require(msg.sender != operator, "SignoNFT: self approval");
        _operatorApprovals[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function isApprovedForAll(address account, address operator) public view returns (bool) {
        return _operatorApprovals[account][operator];
    }

    function safeTransferFrom(address from, address to, uint256 id, uint256 value, bytes calldata data) external {
        require(to != address(0), "SignoNFT: zero to");
        require(from == msg.sender || isApprovedForAll(from, msg.sender), "SignoNFT: not authorized");
        require(_balances[id][from] >= value, "SignoNFT: insufficient balance");

        unchecked {
            _balances[id][from] -= value;
            _balances[id][to] += value;
        }
        emit TransferSingle(msg.sender, from, to, id, value);
        _checkOnERC1155Received(msg.sender, from, to, id, value, data);
    }

    function safeBatchTransferFrom(
        address from,
        address to,
        uint256[] calldata ids,
        uint256[] calldata values,
        bytes calldata data
    ) external {
        require(to != address(0), "SignoNFT: zero to");
        require(ids.length == values.length, "SignoNFT: length mismatch");
        require(from == msg.sender || isApprovedForAll(from, msg.sender), "SignoNFT: not authorized");

        for (uint256 i = 0; i < ids.length; i++) {
            uint256 id = ids[i];
            uint256 val = values[i];
            require(_balances[id][from] >= val, "SignoNFT: insufficient balance");
            unchecked {
                _balances[id][from] -= val;
                _balances[id][to] += val;
            }
        }
        emit TransferBatch(msg.sender, from, to, ids, values);
        _checkOnERC1155BatchReceived(msg.sender, from, to, ids, values, data);
    }

    // ---------- Internos ----------

    function _mint(address to, uint256 id, uint256 qty) internal {
        totalSupply[id] += qty;
        _balances[id][to] += qty;
        emit TransferSingle(msg.sender, address(0), to, id, qty);
        _checkOnERC1155Received(msg.sender, address(0), to, id, qty, "");
    }

    function _checkOnERC1155Received(
        address operator,
        address from,
        address to,
        uint256 id,
        uint256 value,
        bytes memory data
    ) internal {
        if (to.code.length > 0) {
            (bool ok, bytes memory ret) = to.call(
                abi.encodeWithSelector(0xf23a6e61, operator, from, id, value, data)
            );
            require(ok && ret.length >= 32 && abi.decode(ret, (bytes4)) == 0xf23a6e61, "SignoNFT: receiver rejected");
        }
    }

    function _checkOnERC1155BatchReceived(
        address operator,
        address from,
        address to,
        uint256[] calldata ids,
        uint256[] calldata values,
        bytes calldata data
    ) internal {
        if (to.code.length > 0) {
            (bool ok, bytes memory ret) = to.call(
                abi.encodeWithSelector(0xbc197c81, operator, from, ids, values, data)
            );
            require(ok && ret.length >= 32 && abi.decode(ret, (bytes4)) == 0xbc197c81, "SignoNFT: batch receiver rejected");
        }
    }

    function _burnSing(uint256 amount) internal {
        // selector burn(uint256) = 0x42966c68
        (bool ok, ) = singToken.call(abi.encodeWithSelector(0x42966c68, amount));
        if (!ok) {
            _safeTransferSing(DEAD_ADDRESS, amount);
        }
    }

    function _safeTransferSing(address to, uint256 amount) internal {
        (bool ok, bytes memory data) = singToken.call(abi.encodeWithSelector(0xa9059cbb, to, amount));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "SignoNFT: transfer failed");
    }

    function _safeTransferFromSing(address from, address to, uint256 amount) internal {
        (bool ok, bytes memory data) = singToken.call(abi.encodeWithSelector(0x23b872dd, from, to, amount));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "SignoNFT: transferFrom failed");
    }

    function _toString(uint256 value) internal pure returns (string memory) {
        if (value == 0) return "0";
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits--;
            buffer[digits] = bytes1(uint8(48 + (value % 10)));
            value /= 10;
        }
        return string(buffer);
    }
}
