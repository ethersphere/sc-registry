// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title BeeContractsRegistry
/// @notice On-chain registry of Ethereum Swarm (Bee) smart contract addresses.
///         Each Bee node version is mapped to a bundle of 7 contract addresses
///         that the node needs to operate. Only a single admin (Gnosis Safe multisig)
///         can register new versions. Entries are append-only and immutable once written.
/// @dev The admin is set at deploy time via the constructor and cannot be changed.
///      Version keys are keccak256 hashes of human-readable version strings (e.g. "2.3.0").
contract BeeContractsRegistry {
    /// @notice Thrown when attempting to register a version that already exists.
    error VersionAlreadyRegistered();

    /// @notice Thrown when any address in the bundle is the zero address.
    error ZeroAddress();

    /// @notice Thrown when a non-admin address calls a restricted function.
    error NotAuthorized();

    /// @notice The admin address (Gnosis Safe multisig). Set once at deploy, cannot be changed.
    address public immutable admin;

    /// @param _admin The address that will be allowed to register new versions.
    ///               Intended to be a Gnosis Safe multisig wallet.
    constructor(address _admin) {
        admin = _admin;
    }

    /// @notice A bundle of contract addresses that a Bee node needs for a given version.
    /// @param bzzToken The BZZ ERC-20 token contract.
    /// @param postageStamp The PostageStamp contract for buying batches.
    /// @param redistribution The Redistribution contract for storage incentives.
    /// @param staking The Staking contract for node operator stakes.
    /// @param redistributionPriceOracle The price oracle used by the redistribution system.
    /// @param simpleSwapFactory The factory contract for creating SimpleSwap chequebooks.
    /// @param simpleSwapOracle The oracle contract used by the swap system.
    struct Bundle {
        address bzzToken;
        address postageStamp;
        address redistribution;
        address staking;
        address redistributionPriceOracle;
        address simpleSwapFactory;
        address simpleSwapOracle;
    }

    /// @dev Maps keccak256(versionString) to its Bundle. Private to force reads through get().
    mapping(bytes32 => Bundle) private bundles;

    /// @notice Emitted when a new version is registered.
    /// @param versionKey The keccak256 hash of the version string (indexed for log filtering).
    /// @param versionString The human-readable version string (e.g. "2.3.0").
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

    /// @dev Restricts access to the admin address.
    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAuthorized();
        _;
    }

    /// @notice Register a new Bee node version with its contract addresses.
    ///         Can only be called by the admin. Each version can only be registered once.
    /// @param version The human-readable version string (e.g. "2.3.0").
    /// @param b The bundle of 7 contract addresses. All must be non-zero.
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

    /// @notice Look up the contract addresses for a given Bee node version.
    /// @param version The human-readable version string (e.g. "2.3.0").
    /// @return The Bundle struct. All fields will be address(0) if the version is not registered.
    function get(
        string calldata version
    ) external view returns (Bundle memory) {
        return bundles[keccak256(bytes(version))];
    }
}
