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
| `REGISTRY_ADDRESS=0x... VERSION=0.0.1 npm run query:sepolia` | Query registry + fetch Etherscan info |
| `REGISTRY_ADDRESS=0x... VERSION=1.0.0 npm run query:mainnet` | Query registry + fetch Etherscan info |
| `REGISTRY_ADDRESS=0x... VERSION=0.0.1 npm run generate:sepolia` | Generate `abi/testnet.go` from on-chain data |
| `REGISTRY_ADDRESS=0x... VERSION=1.0.0 npm run generate:mainnet` | Generate `abi/mainnet.go` from on-chain data |

## Deployment

```bash
# Deploy to Sepolia (admin = testnet Safe, auto from parameter file)
npm run deploy:sepolia

# Deploy to Mainnet (admin = mainnet Safe)
npm run deploy:mainnet
```

After deploying, note the printed contract address.

## Registering a version via Gnosis Safe

Both Sepolia and Mainnet use a Gnosis Safe multisig as admin, so all version registrations go through the Safe UI.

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

## Querying the registry

### Query script

After deploying and registering, test the full flow:

```bash
REGISTRY_ADDRESS=0x<deployed_address> VERSION=1.0.0 npm run query:sepolia
```

This will:
1. Read the bundle from the registry on-chain
2. For each contract address, fetch from Etherscan: contract name, ABI, both bytecodes, deploy block

### Reading on Etherscan

Go to the registry contract on Etherscan > **Contract > Read Contract > `get`** > enter version string.

## Generating Go bindings

Generate Go constant files containing ABIs, runtime bytecodes, deploy blocks, and addresses for each contract in the registry bundle:

```bash
REGISTRY_ADDRESS=0x<deployed_address> VERSION=0.0.1 npm run generate:sepolia
REGISTRY_ADDRESS=0x<deployed_address> VERSION=1.0.0 npm run generate:mainnet
```

This produces `abi/testnet.go` and `abi/mainnet.go` respectively. Each file contains one `const` block with constants per contract in the format `{Network}{ContractName}{BlockNumber|Address|Bin|ABI}`. These files are committed and copied into the Bee node Go codebase so that ABIs and bytecodes are baked in at compile time -- no Etherscan dependency at runtime. See [BEE-INTEGRATION.md](BEE-INTEGRATION.md) for details on the trust model.

---

## Bee node integration (Go)

See **[BEE-INTEGRATION.md](BEE-INTEGRATION.md)** for the full guide: how the Bee node uses the generated `abi/*.go` files for ABIs, bytecodes, and deploy blocks (no Etherscan dependency at runtime), and verifies on-chain bytecode via `eth_getCode`.

---

## Environment variables

See `.env.example`. Copy to `.env` and set:

| Variable | Required for | Description |
|----------|-------------|-------------|
| `SEPOLIA_RPC_URL` | Sepolia | RPC endpoint |
| `MAINNET_RPC_URL` | Mainnet | RPC endpoint |
| `PRIVATE_KEY` | Deploy | Deployer wallet private key |
| `ETHERSCAN_API_KEY` | Verification + query script | Etherscan API key |

> `PRIVATE_KEY` is only used for the initial deployment. After that, all admin operations go through Gnosis Safe.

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
abi/
  mainnet.go                       Generated Go constants (mainnet)
  testnet.go                       Generated Go constants (testnet)
scripts/
  generate-go-bindings.ts          Generate abi/*.go from Etherscan
  query-registry.ts                Query registry + Etherscan info
test/
  BeeContractsRegistry.ts         Tests (node:test + viem assertions)
ADDRESSES.md                       Contract addresses per network
BEE-INTEGRATION.md                 Bee node Go integration guide
hardhat.config.ts                  Hardhat configuration
.env.example                       Environment variable template
```

## Security notes

- `admin` is **immutable** -- cannot be changed after deployment. Verify the Safe address before deploying.
- Version entries are **append-only** -- once registered, a version cannot be overwritten or deleted.
- All 7 addresses in a bundle must be non-zero.
- The contract has no `selfdestruct`, no proxy, no upgrade path. What you deploy is what stays.
