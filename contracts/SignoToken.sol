// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SignoToken - ERC-20 de oferta fixa, 18 casas decimais
/// @notice Compatível com UniswapV2Router02 (retorna bool em transfer/transferFrom/approve)
contract SignoToken {
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public totalSupply;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    constructor(string memory _name, string memory _symbol, uint256 _supply, address _holder) {
        require(bytes(_name).length > 0, "SignoToken: empty name");
        require(bytes(_symbol).length > 0, "SignoToken: empty symbol");
        require(_holder != address(0), "SignoToken: zero holder");
        name = _name;
        symbol = _symbol;
        totalSupply = _supply;
        balanceOf[_holder] = _supply;
        emit Transfer(address(0), _holder, _supply);
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _transfer(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            require(allowed >= value, "SignoToken: allowance exceeded");
            allowance[from][msg.sender] = allowed - value;
        }
        _transfer(from, to, value);
        return true;
    }

    function _transfer(address from, address to, uint256 value) internal {
        require(to != address(0), "SignoToken: zero address");
        uint256 fromBalance = balanceOf[from];
        require(fromBalance >= value, "SignoToken: balance exceeded");
        unchecked {
            balanceOf[from] = fromBalance - value;
            balanceOf[to] += value;
        }
        emit Transfer(from, to, value);
    }
}
