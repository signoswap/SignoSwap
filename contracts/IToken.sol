// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @notice Interface mínima ERC-20 para mover LP tokens e saldos dos tokens para a carteira nova.
interface IToken {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 value) external returns (bool);
}
