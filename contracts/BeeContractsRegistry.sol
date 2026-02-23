// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract BeeContractsRegistry {
    error VersionAlreadyRegistered();
    error ZeroAddress();
    error NotAuthorized();

    address public immutable admin;

    constructor(address _admin) {
        admin = _admin;
    }

    struct Bundle {
        address bzzToken;
        address postageStamp;
        address redistribution;
        address staking;
        address redistributionPriceOracle;
        address simpleSwapFactory;
        address simpleSwapOracle;
    }

    // versionKey (keccak256(versionString)) => Bundle
    mapping(bytes32 => Bundle) private bundles;

    event VersionRegistered(
        bytes32 indexed versionKey,
        string versionString,
        address bzzToken,
        address postageStamp,
        address redistribution,
        address staking,
        address redistributionPriceOracle,
        address simpleSwapFactory,
        address simpleSwapOracle
    );

    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAuthorized();
        _;
    }

    function registerVersion(
        string calldata version,
        Bundle calldata b
    ) external onlyAdmin {
        bytes32 key = keccak256(bytes(version));

        if (bundles[key].bzzToken != address(0)) {
            revert VersionAlreadyRegistered();
        }

        if (
            b.bzzToken == address(0) ||
            b.postageStamp == address(0) ||
            b.redistribution == address(0) ||
            b.staking == address(0) ||
            b.redistributionPriceOracle == address(0) ||
            b.simpleSwapFactory == address(0) ||
            b.simpleSwapOracle == address(0)
        ) revert ZeroAddress();

        bundles[key] = b;

        emit VersionRegistered(
            key,
            version,
            b.bzzToken,
            b.postageStamp,
            b.redistribution,
            b.staking,
            b.redistributionPriceOracle,
            b.simpleSwapFactory,
            b.simpleSwapOracle
        );
    }

    function get(
        string calldata version
    ) external view returns (Bundle memory) {
        return bundles[keccak256(bytes(version))];
    }
}
