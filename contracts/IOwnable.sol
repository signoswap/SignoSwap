// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @notice Interface mínima para chamar funções do Ownable (OZ) nos tokens já deployados.
interface IOwnable {
    function owner() external view returns (address);
    function transferOwnership(address newOwner) external;
}
