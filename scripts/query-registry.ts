/**
 * Query the BeeContractsRegistry for a version, then fetch ABI, both bytecodes,
 * and deployment block from Etherscan for each contract in the bundle.
 *
 * Usage:
 *   REGISTRY_ADDRESS=0x... VERSION=0.0.1 npm run query:sepolia
 *   REGISTRY_ADDRESS=0x... VERSION=1.0.0 npm run query:mainnet
 */
import { network } from "hardhat";

if (!process.env.REGISTRY_ADDRESS) {
  console.error("Error: REGISTRY_ADDRESS env var is required");
  process.exit(1);
}
if (!process.env.VERSION) {
  console.error("Error: VERSION env var is required");
  process.exit(1);
}

const REGISTRY_ADDRESS = process.env.REGISTRY_ADDRESS as `0x${string}`;
const VERSION = process.env.VERSION;
const ETHERSCAN_API_KEY = process.env.ETHERSCAN_API_KEY ?? "";

const ETHERSCAN_V2_BASE = "https://api.etherscan.io/v2/api";

const CHAIN_IDS: Record<string, number> = {
  mainnet: 1,
  sepolia: 11155111,
  holesky: 17000,
  gnosis: 100,
};

const BUNDLE_FIELDS = [
  "bzzToken",
  "postageStamp",
  "redistribution",
  "staking",
  "redistributionPriceOracle",
  "simpleSwapFactory",
  "simpleSwapOracle",
] as const;

const REGISTRY_ABI = [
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

interface ContractInfo {
  contractName: string;
  abi: string;
  runtimeBytecode: string;
  creationBytecode: string;
  deployBlock: string;
  deployTxHash: string;
}

const RATE_LIMIT_MS = 350;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function etherscanUrl(chainId: number, params: Record<string, string>): string {
  const qs = new URLSearchParams({ chainid: String(chainId), ...params, apikey: ETHERSCAN_API_KEY });
  return `${ETHERSCAN_V2_BASE}?${qs}`;
}

async function throttledFetch(url: string): Promise<Response> {
  await sleep(RATE_LIMIT_MS);
  return fetch(url);
}

async function fetchContractInfo(
  chainId: number,
  address: string,
): Promise<ContractInfo> {
  // 1. Source code + ABI (verified contracts)
  const sourceResp = await throttledFetch(etherscanUrl(chainId, { module: "contract", action: "getsourcecode", address }));
  const sourceJson = (await sourceResp.json()) as {
    status: string;
    result: Array<{ ContractName: string; ABI: string }>;
  };

  let contractName = "Unknown";
  let abi = "[]";
  if (sourceJson.status === "1" && sourceJson.result?.[0]) {
    contractName = sourceJson.result[0].ContractName || "Unknown";
    abi = sourceJson.result[0].ABI || "[]";
  }

  // 2. Runtime bytecode (what lives at the address now)
  const codeResp = await throttledFetch(etherscanUrl(chainId, { module: "proxy", action: "eth_getCode", address, tag: "latest" }));
  const codeJson = (await codeResp.json()) as { result: string };
  const runtimeBytecode = codeJson.result ?? "0x";

  // 3. Deploy tx (first tx to this address) -- gives us block + tx hash
  let deployBlock = "unknown";
  let deployTxHash = "unknown";
  const txResp = await throttledFetch(etherscanUrl(chainId, { module: "account", action: "txlist", address, startblock: "0", endblock: "99999999", page: "1", offset: "1", sort: "asc" }));
  const txJson = (await txResp.json()) as {
    status: string;
    result: Array<{ blockNumber: string; hash: string }>;
  };
  if (txJson.status === "1" && txJson.result?.[0]) {
    deployBlock = txJson.result[0].blockNumber;
    deployTxHash = txJson.result[0].hash;
  }

  // 4. Creation bytecode (from the deploy transaction's input data)
  let creationBytecode = "0x";
  if (deployTxHash !== "unknown") {
    const txDetailResp = await throttledFetch(etherscanUrl(chainId, { module: "proxy", action: "eth_getTransactionByHash", txhash: deployTxHash }));
    const txDetailJson = (await txDetailResp.json()) as {
      result: { input: string } | null;
    };
    if (txDetailJson.result?.input) {
      creationBytecode = txDetailJson.result.input;
    }
  }

  return {
    contractName,
    abi,
    runtimeBytecode,
    creationBytecode,
    deployBlock,
    deployTxHash,
  };
}

function bytesSize(hex: string): number {
  return Math.max(0, Math.floor((hex.length - 2) / 2));
}

async function main() {
  const { viem, networkName } = await network.connect();
  const client = await viem.getPublicClient();

  const chainId = CHAIN_IDS[networkName];
  if (!chainId) {
    console.error(`No chain ID configured for network: ${networkName}`);
    console.error(`Available: ${Object.keys(CHAIN_IDS).join(", ")}`);
    process.exitCode = 1;
    return;
  }

  console.log(`\n  Network:  ${networkName}`);
  console.log(`  Registry: ${REGISTRY_ADDRESS}`);
  console.log(`  Version:  ${VERSION}\n`);

  const bundle = await client.readContract({
    address: REGISTRY_ADDRESS,
    abi: REGISTRY_ABI,
    functionName: "get",
    args: [VERSION],
  });

  console.log("  === Bundle from Registry ===\n");
  for (const field of BUNDLE_FIELDS) {
    console.log(`  ${field.padEnd(30)} ${bundle[field]}`);
  }

  const allZero = BUNDLE_FIELDS.every(
    (f) => bundle[f] === "0x0000000000000000000000000000000000000000",
  );
  if (allZero) {
    console.log("\n  Version not registered. Nothing to fetch.\n");
    return;
  }

  console.log("\n  === Etherscan Contract Info ===\n");

  for (const field of BUNDLE_FIELDS) {
    const addr = bundle[field];
    if (addr === "0x0000000000000000000000000000000000000000") continue;

    console.log(`  --- ${field} (${addr}) ---`);

    try {
      const info = await fetchContractInfo(chainId, addr);
      console.log(`    Contract name:      ${info.contractName}`);
      console.log(`    Deploy block:       ${info.deployBlock}`);
      console.log(`    Deploy tx:          ${info.deployTxHash}`);
      console.log(`    ABI length:         ${info.abi.length} chars`);
      console.log(
        `    Runtime bytecode:   ${bytesSize(info.runtimeBytecode)} bytes  (on-chain code)`,
      );
      console.log(
        `    Creation bytecode:  ${bytesSize(info.creationBytecode)} bytes  (constructor + init code)`,
      );
      console.log();
    } catch (err) {
      console.error(`    Error fetching: ${err}\n`);
    }
  }

  console.log("  Done.\n");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
