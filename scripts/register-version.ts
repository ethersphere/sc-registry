/**
 * Register a version in the BeeContractsRegistry.
 * Only works if the deployer key IS the admin (e.g. on sepolia testnet).
 *
 * Usage:
 *   REGISTRY_ADDRESS=0x... npx hardhat run scripts/register-version.ts --network sepolia
 */
import { network } from "hardhat";
import { getAddress } from "viem";

const REGISTRY_ADDRESS =
  (process.env.REGISTRY_ADDRESS as `0x${string}`) ??
  "0x0000000000000000000000000000000000000000";

const REGISTRY_ABI = [
  {
    inputs: [
      { name: "version", type: "string" },
      {
        name: "b",
        type: "tuple",
        components: [
          { name: "bzzToken", type: "address" },
          { name: "postageStamp", type: "address" },
          { name: "redistribution", type: "address" },
          { name: "staking", type: "address" },
          { name: "redistributionPriceOracle", type: "address" },
          { name: "simpleSwapFactory", type: "address" },
          { name: "simpleSwapOracle", type: "address" },
        ],
      },
    ],
    name: "registerVersion",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "version", type: "string" }],
    name: "get",
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "bzzToken", type: "address" },
          { name: "postageStamp", type: "address" },
          { name: "redistribution", type: "address" },
          { name: "staking", type: "address" },
          { name: "redistributionPriceOracle", type: "address" },
          { name: "simpleSwapFactory", type: "address" },
          { name: "simpleSwapOracle", type: "address" },
        ],
      },
    ],
    stateMutability: "view",
    type: "function",
  },
] as const;

const SEPOLIA_BUNDLE = {
  version: "1.0.0",
  bundle: {
    bzzToken: "0x543dDb01Ba47acB11de34891cD86B675F04840db",
    postageStamp: "0xcdfdc3752caaA826fE62531E0000C40546eC56A6",
    redistribution: "0x5b718E36F5Ce2F2F7e25A397040436Ce6af3e89e",
    staking: "0xEEF13Ef9eD9cDD169701eeF3cd832df298dD1bB4",
    redistributionPriceOracle: "0x95Dc18380e92C13E4F8a4e94C99FB1b97250174B",
    simpleSwapFactory: "0x0fF044F6bB4F684a5A149B46D7eC03ea659F98A1",
    simpleSwapOracle: "0xe821533d30A4250e50812Aa060EEb2E8Ef3D98f6",
  },
} as const;

const GNOSIS_BUNDLE = {
  version: "1.0.0",
  bundle: {
    bzzToken: "0xdBF3Ea6F5beE45c02255B2c26a16F300502F68da",
    postageStamp: "0x45a1502382541Cd610CC9068e88727426b696293",
    redistribution: "0x5069cdfB3D9E56d23B1cAeE83CE6109A7E4fd62d",
    staking: "0xda2a16EE889E7F04980A8d597b48c8D51B9518F4",
    redistributionPriceOracle: "0x47EeF336e7fE5bED98499A4696bce8f28c1B0a8b",
    simpleSwapFactory: "0xc2d5a532cf69aa9a1378737d8ccdef884b6e7420",
    simpleSwapOracle: "0x0FDc5429C50e2a39066D8A94F3e2D2476fcc3b85",
  },
} as const;

async function main() {
  const { viem, networkName } = await network.connect();
  const client = await viem.getPublicClient();
  const [wallet] = await viem.getWalletClients();

  const preset =
    networkName === "sepolia" ? SEPOLIA_BUNDLE : GNOSIS_BUNDLE;

  const version = process.env.VERSION ?? preset.version;
  const bundle = preset.bundle;

  console.log(`\n  Network:       ${networkName}`);
  console.log(`  Registry:      ${REGISTRY_ADDRESS}`);
  console.log(`  Version:       ${version}`);
  console.log(`  Sender:        ${wallet.account.address}\n`);

  console.log("  Bundle:");
  for (const [k, v] of Object.entries(bundle)) {
    console.log(`    ${k.padEnd(30)} ${v}`);
  }

  console.log("\n  Sending registerVersion tx...");

  const hash = await wallet.writeContract({
    address: REGISTRY_ADDRESS,
    abi: REGISTRY_ABI,
    functionName: "registerVersion",
    args: [version, bundle],
  });

  console.log(`  Tx hash: ${hash}`);
  console.log("  Waiting for confirmation...");

  const receipt = await client.waitForTransactionReceipt({
    hash,
    confirmations: 2,
  });

  console.log(`  Confirmed in block ${receipt.blockNumber}`);

  console.log("\n  Verifying by reading back...");
  const stored = await client.readContract({
    address: REGISTRY_ADDRESS,
    abi: REGISTRY_ABI,
    functionName: "get",
    args: [version],
  });

  for (const [k, v] of Object.entries(bundle)) {
    const storedVal = stored[k as keyof typeof stored];
    const match =
      getAddress(storedVal) === getAddress(v) ? "OK" : "MISMATCH";
    console.log(`    ${k.padEnd(30)} ${match}`);
  }

  console.log("\n  Done.\n");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
