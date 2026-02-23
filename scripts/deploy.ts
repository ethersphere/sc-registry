/**
 * Deploy Counter contract via script.
 * Run: npx hardhat run scripts/deploy.ts [--network <name>]
 */
import { network } from "hardhat";

async function main() {
  const { viem, networkName } = await network.connect();
  console.log(`Deploying Counter to ${networkName}...`);
  const counter = await viem.deployContract("Counter");
  console.log("Counter deployed to:", counter.address);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
