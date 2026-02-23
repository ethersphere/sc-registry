import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { network } from "hardhat";

const { viem, networkHelpers } = await network.connect();

describe("Counter", function () {
  async function deployCounterFixture() {
    const counter = await viem.deployContract("Counter");
    return { counter };
  }

  it("should start at 0", async function () {
    const { counter } = await networkHelpers.loadFixture(deployCounterFixture);
    assert.strictEqual(await counter.read.count(), 0n);
  });

  it("should emit Increment when calling inc()", async function () {
    const { counter } = await networkHelpers.loadFixture(deployCounterFixture);
    await viem.assertions.emitWithArgs(
      counter.write.inc(),
      counter,
      "Increment",
      [1n],
    );
  });

  it("should increment by 1", async function () {
    const { counter } = await networkHelpers.loadFixture(deployCounterFixture);
    await counter.write.inc();
    assert.strictEqual(await counter.read.count(), 1n);
  });

  it("should increment by value", async function () {
    const { counter } = await networkHelpers.loadFixture(deployCounterFixture);
    await counter.write.incBy([5n]);
    assert.strictEqual(await counter.read.count(), 5n);
  });

  it("should decrement", async function () {
    const { counter } = await networkHelpers.loadFixture(deployCounterFixture);
    await counter.write.inc();
    await counter.write.inc();
    await counter.write.dec();
    assert.strictEqual(await counter.read.count(), 1n);
  });
});
