# sc-registry

Smart contract registry – Hardhat 3 project for developing, deploying, and verifying Solidity contracts.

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

### Compile & test

| Command | Description |
|--------|-------------|
| `npm run compile` | Compile contracts |
| `npm test` | Run tests |
| `npm run test:coverage` | Run tests with coverage |
| `npm run clean` | Clean artifacts and cache |

### Deploy via Ignition (with auto-verify on live networks)

| Command | Description |
|--------|-------------|
| `npm run deploy` | Deploy (simulated, no verify) |
| `npm run deploy:sepolia` | Deploy to Sepolia + verify on Etherscan |
| `npm run deploy:mainnet` | Deploy to Mainnet + verify on Etherscan |
| `npm run deploy:localhost` | Deploy to local node |

### Deploy via script (with auto-verify + explorer link)

| Command | Description |
|--------|-------------|
| `npm run deploy:script` | Deploy (simulated, no verify) |
| `npm run deploy:script:sepolia` | Deploy to Sepolia + verify + explorer link |
| `npm run deploy:script:mainnet` | Deploy to Mainnet + verify + explorer link |

The script deploy (`scripts/deploy.ts`) will:
1. Deploy the contract
2. Wait for 5 block confirmations on live networks
3. Auto-verify on Etherscan
4. Print a **clickable explorer link** to the deployed contract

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
contracts/             Solidity source files
ignition/modules/      Hardhat Ignition deployment modules
scripts/               Custom deploy/automation scripts
test/                  TypeScript and Solidity tests
hardhat.config.ts      Main Hardhat configuration
.env.example           Environment variable template
```
