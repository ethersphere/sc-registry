# sc-registry

On-chain registry of smart contracts used by Ethereum Swarm (Bee). Each version maps to a bundle of 7 contract addresses. The registry is admin-gated -- only a single address (a Gnosis Safe multisig) can register new versions. Once set, the admin cannot be changed (it is `immutable`).

## Multisig addresses

| Network | Gnosis Safe (admin) |
|---------|---------------------|
| **Gnosis Mainnet** | `0xD5C070FEb5EA883063c183eDFF10BA6836cf9816` |
| **Sepolia (testnet)** | `0x0E064042cf69FCFfbC49394c302C69ea94f5300a` |

These are pre-configured in `ignition/parameters/mainnet.json` and `ignition/parameters/sepolia.json`.

## Bundle fields

Each registered version stores:

| Field | Description |
|-------|-------------|
| `bzzToken` | BZZ token contract |
| `postageStamp` | PostageStamp contract |
| `redistribution` | Redistribution contract |
| `staking` | Staking contract |
| `redistributionPriceOracle` | Redistribution price oracle |
| `simpleSwapFactory` | SimpleSwap factory |
| `simpleSwapOracle` | SimpleSwap oracle |

See [ADDRESSES.md](ADDRESSES.md) for the actual addresses per network.

## Requirements

- Node.js v22+
- npm, pnpm, or yarn

## Setup

```bash
npm install
cp .env.example .env
# Edit .env and set your RPC URLs, PRIVATE_KEY, and ETHERSCAN_API_KEY
```

## Commands

| Command | Description |
|--------|-------------|
| `npm run compile` | Compile contracts |
| `npm test` | Run tests |
| `npm run test:coverage` | Run tests with coverage |
| `npm run clean` | Clean artifacts and cache |
| `npm run deploy` | Deploy (simulated, no verify) |
| `npm run deploy:sepolia` | Deploy to Sepolia + verify |
| `npm run deploy:mainnet` | Deploy to Mainnet + verify |
| `npm run register:sepolia` | Register testnet addresses (needs `REGISTRY_ADDRESS`) |
| `npm run register:mainnet` | Register mainnet addresses (needs `REGISTRY_ADDRESS`) |
| `npm run query:sepolia` | Query registry + fetch Etherscan info |
| `npm run query:mainnet` | Query registry + fetch Etherscan info |

## Deployment

```bash
# Deploy to Sepolia (admin = testnet Safe, auto from parameter file)
npm run deploy:sepolia

# Deploy to Mainnet (admin = mainnet Safe)
npm run deploy:mainnet
```

After deploying, note the printed contract address.

## Registering a version

### Via script (testnet -- deployer key = admin)

On Sepolia the admin is a Gnosis Safe, so registration goes through the Safe UI (same as mainnet). For quick testing, you can also use the script if the deployer key has Safe signer access:

```bash
REGISTRY_ADDRESS=0x<deployed_address> npm run register:sepolia
```

The script has the Sepolia addresses hardcoded and will register version `"1.0.0"`. Override with `VERSION=2.0.0`.

### Via Gnosis Safe (mainnet -- multisig)

1. Open your Safe at [app.safe.global](https://app.safe.global).
2. Go to **New Transaction > Transaction Builder**.
3. Set **To address** = deployed BeeContractsRegistry address, **Value** = `0`.
4. Paste this ABI:

```json
[
  {
    "inputs": [
      { "name": "version", "type": "string" },
      {
        "name": "b",
        "type": "tuple",
        "components": [
          { "name": "bzzToken", "type": "address" },
          { "name": "postageStamp", "type": "address" },
          { "name": "redistribution", "type": "address" },
          { "name": "staking", "type": "address" },
          { "name": "redistributionPriceOracle", "type": "address" },
          { "name": "simpleSwapFactory", "type": "address" },
          { "name": "simpleSwapOracle", "type": "address" }
        ]
      }
    ],
    "name": "registerVersion",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
]
```

5. Select **`registerVersion`**, fill in `version` = `"1.0.0"` and all 7 addresses from [ADDRESSES.md](ADDRESSES.md).
6. **Create Batch > Review > Submit**. Other signers confirm and execute.

### Alternative: raw calldata via cast

```bash
cast calldata \
  "registerVersion(string,(address,address,address,address,address,address,address))" \
  "1.0.0" \
  "(0xdBF3Ea6F5beE45c02255B2c26a16F300502F68da,0x45a1502382541Cd610CC9068e88727426b696293,0x5069cdfB3D9E56d23B1cAeE83CE6109A7E4fd62d,0xda2a16EE889E7F04980A8d597b48c8D51B9518F4,0x47EeF336e7fE5bED98499A4696bce8f28c1B0a8b,0xc2d5a532cf69aa9a1378737d8ccdef884b6e7420,0x0FDc5429C50e2a39066D8A94F3e2D2476fcc3b85)"
```

Use this hex as the data field in Safe > **Send custom data**.

## Querying the registry

### Query script

After deploying and registering, test the full flow:

```bash
REGISTRY_ADDRESS=0x<deployed_address> VERSION=1.0.0 npm run query:sepolia
```

This will:
1. Read the bundle from the registry on-chain
2. For each contract address, fetch from Etherscan: contract name, ABI, bytecode, deploy block

### Reading on-chain (cast)

```bash
cast call <REGISTRY_ADDRESS> \
  "get(string)((address,address,address,address,address,address,address))" \
  "1.0.0" \
  --rpc-url $SEPOLIA_RPC_URL
```

### Reading on Etherscan

Go to the registry contract on Etherscan > **Contract > Read Contract > `get`** > enter version string.

---

## Bee node integration (Go)

This is how a Bee node (or any client) can use the registry to discover contract addresses and fetch their ABI/bytecode/deploy block at runtime.

### Step 1: Read the registry

The registry's `get(string)` function returns all 7 addresses for a given version. Call it via JSON-RPC `eth_call`:

```bash
# Encode the call: get("1.0.0")
# Function selector: 0x693ec85e (keccak256 of "get(string)")
# The string argument is ABI-encoded

curl -s -X POST $SEPOLIA_RPC_URL \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "method": "eth_call",
    "params": [{
      "to": "<REGISTRY_ADDRESS>",
      "data": "0x693ec85e00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000005312e302e30000000000000000000000000000000000000000000000000000000"
    }, "latest"],
    "id": 1
  }'
```

The response `result` is an ABI-encoded tuple of 7 addresses. Decode it in Go with `abi.Arguments.Unpack()`.

In Go, you'd use `abigen` or `go-ethereum`'s ABI package:

```go
registryABI, _ := abi.JSON(strings.NewReader(`[{"inputs":[{"name":"version","type":"string"}],"name":"get","outputs":[{"name":"","type":"tuple","components":[{"name":"bzzToken","type":"address"},{"name":"postageStamp","type":"address"},{"name":"redistribution","type":"address"},{"name":"staking","type":"address"},{"name":"redistributionPriceOracle","type":"address"},{"name":"simpleSwapFactory","type":"address"},{"name":"simpleSwapOracle","type":"address"}]}],"stateMutability":"view","type":"function"}]`))

input, _ := registryABI.Pack("get", "1.0.0")
result, _ := client.CallContract(ctx, ethereum.CallMsg{
    To:   &registryAddress,
    Data: input,
}, nil)

var bundle struct {
    BzzToken                  common.Address
    PostageStamp              common.Address
    Redistribution            common.Address
    Staking                   common.Address
    RedistributionPriceOracle common.Address
    SimpleSwapFactory         common.Address
    SimpleSwapOracle          common.Address
}
registryABI.UnpackIntoInterface(&bundle, "get", result)
```

### Step 2: Fetch ABI, bytecodes, and deploy block from Etherscan

For each address from the bundle, there are 4 things to fetch. Note that there are **two types of bytecode**:

| | Runtime bytecode | Creation bytecode |
|---|---|---|
| **What** | The code stored on-chain at the contract address | The full deploy transaction input data |
| **Contains** | Only the operational code (function dispatch, logic) | Constructor logic + constructor args + runtime code |
| **When used** | Every time someone calls the contract | Only once, during deployment |
| **How to get** | `eth_getCode` on the address | `input` field of the deploy transaction |
| **Use case** | Verify on-chain code matches expected; interact with contract | Redeploy the same contract; reproduce exact deployment |

#### 1. Get ABI + contract name (verified source)

```bash
curl -s "https://api-sepolia.etherscan.io/api\
?module=contract\
&action=getsourcecode\
&address=<CONTRACT_ADDRESS>\
&apikey=<ETHERSCAN_API_KEY>"
```

Response fields: `.result[0].ContractName`, `.result[0].ABI`

#### 2. Get runtime bytecode (on-chain code)

This is the operational bytecode currently stored at the address. Use this to verify the deployed code matches what you expect.

```bash
curl -s "https://api-sepolia.etherscan.io/api\
?module=proxy\
&action=eth_getCode\
&address=<CONTRACT_ADDRESS>\
&tag=latest\
&apikey=<ETHERSCAN_API_KEY>"
```

Response field: `.result` (hex-encoded runtime bytecode)

#### 3. Get deploy block + deploy tx hash (first tx to the address)

```bash
curl -s "https://api-sepolia.etherscan.io/api\
?module=account\
&action=txlist\
&address=<CONTRACT_ADDRESS>\
&startblock=0\
&endblock=99999999\
&page=1\
&offset=1\
&sort=asc\
&apikey=<ETHERSCAN_API_KEY>"
```

Response fields: `.result[0].blockNumber`, `.result[0].hash`

#### 4. Get creation bytecode (from the deploy transaction)

Using the deploy tx hash from step 3, fetch the full transaction to get its `input` field. This is the creation bytecode: constructor code + constructor arguments appended at the end. You need this if you want to redeploy the same contract.

```bash
curl -s "https://api-sepolia.etherscan.io/api\
?module=proxy\
&action=eth_getTransactionByHash\
&txhash=<DEPLOY_TX_HASH>\
&apikey=<ETHERSCAN_API_KEY>"
```

Response field: `.result.input` (hex-encoded creation bytecode)

### Etherscan API URLs

| Network | API base URL |
|---------|-------------|
| Ethereum Mainnet | `https://api.etherscan.io/api` |
| Sepolia | `https://api-sepolia.etherscan.io/api` |
| Gnosis/xDai | `https://api.gnosisscan.io/api` |

### Complete flow for a Bee node

1. On startup, the node knows its own version (e.g. `"1.0.0"`) and the registry address (config/hardcoded).
2. Call `registry.get("1.0.0")` via `eth_call` -- returns 7 addresses.
3. If all zero, the version is not registered -- fail or fall back.
4. For each non-zero address, fetch from Etherscan:
   - **ABI** -- needed to encode/decode function calls and events.
   - **Runtime bytecode** -- compare against expected hash to verify the on-chain contract is authentic.
   - **Deploy block** -- set as `fromBlock` when scanning for past events, avoiding scanning from genesis.
   - **Creation bytecode** -- only needed if the node wants to redeploy or fully reproduce the deployment.

---

## Environment variables

See `.env.example`. Copy to `.env` and set:

| Variable | Required for | Description |
|----------|-------------|-------------|
| `SEPOLIA_RPC_URL` | Sepolia | RPC endpoint |
| `MAINNET_RPC_URL` | Mainnet | RPC endpoint |
| `PRIVATE_KEY` | Deploy + register (testnet) | Deployer wallet private key |
| `ETHERSCAN_API_KEY` | Verification + query script | Etherscan API key |

> `PRIVATE_KEY` is only used for the initial deployment (and testnet registration). On mainnet, all admin operations go through Gnosis Safe.

## Project layout

```
contracts/
  BeeContractsRegistry.sol        Registry contract
ignition/
  modules/
    BeeContractsRegistry.ts       Ignition deployment module
  parameters/
    mainnet.json                  Admin = mainnet Gnosis Safe
    sepolia.json                  Admin = testnet Gnosis Safe
scripts/
  query-registry.ts               Query registry + Etherscan info
  register-version.ts             Register addresses (testnet direct / mainnet via Safe)
test/
  BeeContractsRegistry.ts         Tests (node:test + viem assertions)
ADDRESSES.md                       Contract addresses per network
hardhat.config.ts                  Hardhat configuration
.env.example                       Environment variable template
```

## Security notes

- `admin` is **immutable** -- cannot be changed after deployment. Verify the Safe address before deploying.
- Version entries are **append-only** -- once registered, a version cannot be overwritten or deleted.
- All 7 addresses in a bundle must be non-zero.
- The contract has no `selfdestruct`, no proxy, no upgrade path. What you deploy is what stays.
