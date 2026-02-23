# sc-registry

On-chain registry of smart contracts used by Ethereum Swarm (Bee). Each version maps to a bundle of contract addresses (PostageStamp, Redistribution, Staking, PriceOracle).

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
| `npm run deploy:sepolia` | Deploy to Sepolia + verify on Etherscan |
| `npm run deploy:mainnet` | Deploy to Mainnet + verify on Etherscan |
| `npm run deploy:localhost` | Deploy to local node |

### Ignition parameters

The deploy requires an `admin` address (constructor arg). Pass it via Ignition parameters:

```bash
npx hardhat ignition deploy ignition/modules/BeeContractsRegistry.ts \
  --network sepolia --verify \
  --parameters '{"BeeContractsRegistryModule": {"admin": "0xYourAdminAddress"}}'
```

Or create `ignition/parameters.json`:

```json
{
  "BeeContractsRegistryModule": {
    "admin": "0xYourAdminAddress"
  }
}
```

### Local node

```bash
npx hardhat node
```

## Environment variables

See `.env.example`. Copy to `.env` and set:

| Variable | Required for | Description |
|----------|-------------|-------------|
| `SEPOLIA_RPC_URL` | Sepolia deploy | RPC endpoint (Alchemy, Infura, etc.) |
| `MAINNET_RPC_URL` | Mainnet deploy | RPC endpoint |
| `PRIVATE_KEY` | Any live deploy | Deployer wallet private key |
| `ETHERSCAN_API_KEY` | Verification | Etherscan API key from etherscan.io |

## Project layout

```
contracts/
  BeeContractsRegistry.sol   Registry contract
ignition/modules/
  BeeContractsRegistry.ts    Ignition deployment module
test/
  BeeContractsRegistry.ts    Tests (node:test + viem)
hardhat.config.ts             Hardhat configuration
.env.example                  Environment variable template
```
