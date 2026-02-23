# sc-registry

Smart contract registry – Hardhat 3 project for developing and deploying Solidity contracts.

## Requirements

- Node.js v22+
- npm, pnpm, or yarn

## Setup

```bash
npm install
cp .env.example .env
# Edit .env and set your RPC URLs, PRIVATE_KEY, and optional ETHERSCAN_API_KEY
```

## Commands

| Command | Description |
|--------|-------------|
| `npm run compile` | Compile contracts |
| `npm test` | Run tests |
| `npm run test:coverage` | Run tests with coverage |
| `npm run clean` | Clean artifacts and cache |
| `npm run deploy` | Deploy via Ignition (simulated) |
| `npm run deploy:sepolia` | Deploy to Sepolia |
| `npm run deploy:localhost` | Deploy to local node |

### Scripts

- **Deploy (script):** `npx hardhat run scripts/deploy.ts [--network <name>]`
- **Deploy (Ignition):** `npx hardhat ignition deploy ignition/modules/Counter.ts [--network <name>]`
- **Local node:** `npx hardhat node`

## Environment variables

See `.env.example`. Copy to `.env` and set:

- `SEPOLIA_RPC_URL` – Sepolia RPC (required for Sepolia deploy)
- `MAINNET_RPC_URL` – Mainnet RPC (for mainnet)
- `PRIVATE_KEY` – Deployer private key (no `0x` or with, both work)
- `ETHERSCAN_API_KEY` – Optional, for contract verification

## Project layout

- `contracts/` – Solidity sources
- `ignition/modules/` – Hardhat Ignition deployment modules
- `scripts/` – Custom scripts
- `test/` – TypeScript and Solidity tests
