// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./SignoToken.sol";

/// @title SignoTokenFactory - cria os 12 tokens dos signos em uma única transação
/// @notice A oferta inicial de cada token vai para o owner que deployou a factory
contract SignoTokenFactory {
    uint256 public constant INITIAL_SUPPLY = 1_000_000_000 * 1e18;

    address public immutable owner;
    address[] public createdTokens;

    event TokenCreated(string name, string symbol, address token);

    constructor() {
        owner = msg.sender;
    }

    function deployAll() external returns (address[] memory) {
        require(msg.sender == owner, "SignoTokenFactory: forbidden");
        require(createdTokens.length == 0, "SignoTokenFactory: already deployed");

        _create(unicode"AriesSwap", "ARIES");
        _create(unicode"TaurusSwap", "TAURUS");
        _create(unicode"GeminiSwap", "GEMINI");
        _create(unicode"CancerSwap", "CANCER");
        _create(unicode"LeoSwap", "LEO");
        _create(unicode"VirgoSwap", "VIRGO");
        _create(unicode"LibraSwap", "LIBRA");
        _create(unicode"ScorpioSwap", "SCORPIO");
        _create(unicode"SagittariusSwap", "SAGI");
        _create(unicode"CapricornSwap", "CAPRI");
        _create(unicode"AquariusSwap", "AQUA");
        _create(unicode"PiscesSwap", "PISCES");

        return createdTokens;
    }

    function tokensCount() external view returns (uint256) {
        return createdTokens.length;
    }

    function _create(string memory _name, string memory _symbol) internal {
        SignoToken token = new SignoToken(_name, _symbol, INITIAL_SUPPLY, msg.sender);
        createdTokens.push(address(token));
        emit TokenCreated(_name, _symbol, address(token));
    }
}
