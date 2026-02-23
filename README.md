# SC-Registry

On-chain registry of smart contracts used by Ethereum Swarm (Bee). Each version maps to a bundle of 6 contract addresses. The registry is admin-gated -- only a single address (intended to be a Gnosis Safe multisig) can register new versions. Once set, the admin cannot be changed (it is `immutable`).

## Multisig addresses

| Network | Gnosis Safe (admin) |
|---------|---------------------|
| **Mainnet** | `0xD5C070FEb5EA883063c183eDFF10BA6836cf9816` |
| **Sepolia (testnet)** | `0xb1C7F17Ed88189Abf269Bf68A3B2Ed83C5276aAe` |

These are pre-configured in `ignition/parameters/mainnet.json` and `ignition/parameters/sepolia.json` -- the deploy scripts use them automatically.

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
| `npm run deploy:sepolia` | Deploy to Sepolia + verify (admin = testnet Safe) |
| `npm run deploy:mainnet` | Deploy to Mainnet + verify (admin = mainnet Safe) |
| `npm run deploy:localhost` | Deploy to local node |

## Deployment

Just run the deploy command for the target network. The multisig address is loaded automatically from the parameter files:

```bash
# Testnet
npm run deploy:sepolia

# Mainnet
npm run deploy:mainnet
```

The parameter files live in `ignition/parameters/`:

- `sepolia.json` -- admin = `0xb1C7F17Ed88189Abf269Bf68A3B2Ed83C5276aAe`
- `mainnet.json` -- admin = `0xD5C070FEb5EA883063c183eDFF10BA6836cf9816`

### Local / custom deploy

For local testing or a custom admin address:

```bash
npx hardhat ignition deploy ignition/modules/BeeContractsRegistry.ts \
  --parameters '{"BeeContractsRegistryModule": {"admin": "0xYourAddress"}}'
```

## Registering a version via Gnosis Safe

After deployment, only the admin (your Gnosis Safe) can call `registerVersion`. Since the admin is a multisig, all version registrations go through the Safe transaction flow.

### Step-by-step: Gnosis Safe UI

1. **Open your Safe** at [app.safe.global](https://app.safe.global) and connect your signer wallet.

2. Go to **New Transaction > Transaction Builder**.

3. Fill in the fields:

   | Field | Value |
   |-------|-------|
   | **To address** | `0x<deployed BeeContractsRegistry address>` |
   | **Value** | `0` |
   | **ABI** | Paste the contract ABI (see below) or enter manually |

4. Select function **`registerVersion`**.

5. Fill in the parameters:

   | Parameter | Example value |
   |-----------|---------------|
   | `version` | `1.0.0` |
   | `b.bzzToken` | `0x6aab14fe9cccd64a502d23842d916eb5321c26e7` |
   | `b.postageStamp` | `0x621e455C4a139f5C4e4A8122Ce55Dc21630769E4` |
   | `b.redistribution` | `0xc2d5a532cf69AA9A1378737D8cCDEF884B6F7d00` |
   | `b.staking` | `0xfC28330f1ecE0ef2371B724E0D19c1EE60B728bD` |
   | `b.redistributionPriceOracle` | `0x0634iX9C1b1DC5E10d3Fe88a2b92E5200a40000F` |
   | `b.simpleSwapFactory` | `0xABC123...` |
   | `b.simpleSwapOracle` | `0xDEF456...` |

   > All 6 addresses must be non-zero. The version string must not already be registered.

6. Click **Add transaction**, then **Create Batch**.

7. **Review and submit**. Other signers confirm. Once the threshold is met, execute.

### Using the ABI directly

If the Safe UI asks for the ABI, use this minimal snippet for Transaction Builder:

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

Paste this into the **"Enter ABI"** field in Transaction Builder. The UI will then show the function selector and parameter inputs.

### Alternative: raw calldata

If you prefer to paste raw hex calldata (e.g. via the Safe API or CLI), you can encode it with cast:

```bash
cast calldata \
  "registerVersion(string,(address,address,address,address,address,address,address))" \
  "1.0.0" \
  "(0x0000000000000000000000000000000000000bee,0x1111111111111111111111111111111111111111,0x2222222222222222222222222222222222222222,0x3333333333333333333333333333333333333333,0x4444444444444444444444444444444444444444,0x5555555555555555555555555555555555555555,0x6666666666666666666666666666666666666666)"
```

Then use **New Transaction > Send custom data** in Safe with the encoded hex as the data field.

### Reading a registered version

Anyone can read registered versions (no multisig needed):

```bash
cast call <REGISTRY_ADDRESS> \
  "get(string)((address,address,address,address,address,address,address))" \
  "1.0.0" \
  --rpc-url $SEPOLIA_RPC_URL
```

Or in Etherscan: go to **Contract > Read Contract > get** and enter the version string.

## Environment variables

See `.env.example`. Copy to `.env` and set:

| Variable | Required for | Description |
|----------|-------------|-------------|
| `SEPOLIA_RPC_URL` | Sepolia deploy | RPC endpoint (Alchemy, Infura, etc.) |
| `MAINNET_RPC_URL` | Mainnet deploy | RPC endpoint |
| `PRIVATE_KEY` | Any live deploy | Deployer wallet private key |
| `ETHERSCAN_API_KEY` | Verification | Etherscan API key from etherscan.io |

> **Note:** `PRIVATE_KEY` is only used for the initial deployment. After that, all admin operations go through the Gnosis Safe -- no private keys needed in this repo.

## Project layout

```
contracts/
  BeeContractsRegistry.sol        Registry contract (admin = immutable, set at deploy)
ignition/
  modules/
    BeeContractsRegistry.ts       Ignition deployment module
  parameters/
    mainnet.json                  Admin = mainnet Gnosis Safe
    sepolia.json                  Admin = testnet Gnosis Safe
test/
  BeeContractsRegistry.ts         Tests (node:test + viem assertions)
hardhat.config.ts                  Hardhat configuration
.env.example                       Environment variable template
```

## Security notes

- `admin` is **immutable** -- it cannot be changed after deployment. Make sure the Safe address is correct before deploying.
- Version entries are **append-only** -- once registered, a version cannot be overwritten or deleted.
- All 7 addresses in a bundle must be non-zero.
- The contract has no `selfdestruct`, no proxy, no upgrade path. What you deploy is what stays.
