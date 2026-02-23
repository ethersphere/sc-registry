import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { network } from "hardhat";
import { zeroAddress, getAddress } from "viem";

const { viem, networkHelpers } = await network.connect();

const ADMIN = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const NON_ADMIN = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

const STUB_ADDRESSES = {
  bzzToken: "0x0000000000000000000000000000000000000bee" as `0x${string}`,
  postageStamp: "0x1111111111111111111111111111111111111111" as `0x${string}`,
  redistribution: "0x2222222222222222222222222222222222222222" as `0x${string}`,
  staking: "0x3333333333333333333333333333333333333333" as `0x${string}`,
  redistributionPriceOracle: "0x4444444444444444444444444444444444444444" as `0x${string}`,
  simpleSwapFactory: "0x5555555555555555555555555555555555555555" as `0x${string}`,
  simpleSwapOracle: "0x6666666666666666666666666666666666666666" as `0x${string}`,
};

function bundle(overrides: Partial<typeof STUB_ADDRESSES> = {}) {
  return { ...STUB_ADDRESSES, ...overrides };
}

describe("BeeContractsRegistry", function () {
  async function deployFixture() {
    const registry = await viem.deployContract("BeeContractsRegistry", [
      ADMIN,
    ]);
    return { registry };
  }

  describe("deployment", function () {
    it("sets the admin", async function () {
      const { registry } = await networkHelpers.loadFixture(deployFixture);
      assert.strictEqual(
        getAddress(await registry.read.admin()),
        getAddress(ADMIN),
      );
    });
  });

  describe("registerVersion", function () {
    it("registers a version and stores the bundle", async function () {
      const { registry } = await networkHelpers.loadFixture(deployFixture);
      const b = bundle();

      await registry.write.registerVersion(["1.0.0", b], { account: ADMIN });
      const stored = await registry.read.get(["1.0.0"]);

      assert.strictEqual(getAddress(stored.bzzToken), getAddress(b.bzzToken));
      assert.strictEqual(getAddress(stored.postageStamp), getAddress(b.postageStamp));
      assert.strictEqual(getAddress(stored.redistribution), getAddress(b.redistribution));
      assert.strictEqual(getAddress(stored.staking), getAddress(b.staking));
      assert.strictEqual(getAddress(stored.redistributionPriceOracle), getAddress(b.redistributionPriceOracle));
      assert.strictEqual(getAddress(stored.simpleSwapFactory), getAddress(b.simpleSwapFactory));
      assert.strictEqual(getAddress(stored.simpleSwapOracle), getAddress(b.simpleSwapOracle));
    });

    it("reverts with NotAuthorized when called by non-admin", async function () {
      const { registry } = await networkHelpers.loadFixture(deployFixture);
      await networkHelpers.impersonateAccount(NON_ADMIN);
      await networkHelpers.setBalance(NON_ADMIN, 10n ** 18n);

      await viem.assertions.revertWithCustomError(
        registry.write.registerVersion(["1.0.0", bundle()], {
          account: NON_ADMIN,
        }),
        registry,
        "NotAuthorized",
      );
    });

    it("reverts with VersionAlreadyRegistered on duplicate", async function () {
      const { registry } = await networkHelpers.loadFixture(deployFixture);
      await registry.write.registerVersion(["1.0.0", bundle()], {
        account: ADMIN,
      });

      await viem.assertions.revertWithCustomError(
        registry.write.registerVersion(["1.0.0", bundle()], {
          account: ADMIN,
        }),
        registry,
        "VersionAlreadyRegistered",
      );
    });

    it("reverts with ZeroAddress when any address is zero", async function () {
      const { registry } = await networkHelpers.loadFixture(deployFixture);

      const fields = [
        "bzzToken",
        "postageStamp",
        "redistribution",
        "staking",
        "redistributionPriceOracle",
        "simpleSwapFactory",
        "simpleSwapOracle",
      ] as const;

      for (const field of fields) {
        await viem.assertions.revertWithCustomError(
          registry.write.registerVersion(
            [`zero-${field}`, bundle({ [field]: zeroAddress })],
            { account: ADMIN },
          ),
          registry,
          "ZeroAddress",
        );
      }
    });
  });

  describe("get", function () {
    it("returns zero addresses for unregistered version", async function () {
      const { registry } = await networkHelpers.loadFixture(deployFixture);
      const result = await registry.read.get(["9.9.9"]);

      assert.strictEqual(result.bzzToken, zeroAddress);
      assert.strictEqual(result.postageStamp, zeroAddress);
      assert.strictEqual(result.redistribution, zeroAddress);
      assert.strictEqual(result.staking, zeroAddress);
      assert.strictEqual(result.redistributionPriceOracle, zeroAddress);
      assert.strictEqual(result.simpleSwapFactory, zeroAddress);
      assert.strictEqual(result.simpleSwapOracle, zeroAddress);
    });

    it("returns correct bundle for multiple versions", async function () {
      const { registry } = await networkHelpers.loadFixture(deployFixture);

      const b1 = bundle();
      const b2 = bundle({
        bzzToken: "0x7070707070707070707070707070707070707070",
        postageStamp: "0x7777777777777777777777777777777777777777",
        redistribution: "0x8888888888888888888888888888888888888888",
        staking: "0x9999999999999999999999999999999999999999",
        redistributionPriceOracle: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        simpleSwapFactory: "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        simpleSwapOracle: "0xcccccccccccccccccccccccccccccccccccccccc",
      });

      await registry.write.registerVersion(["1.0.0", b1], { account: ADMIN });
      await registry.write.registerVersion(["2.0.0", b2], { account: ADMIN });

      const r1 = await registry.read.get(["1.0.0"]);
      const r2 = await registry.read.get(["2.0.0"]);

      assert.strictEqual(getAddress(r1.postageStamp), getAddress(b1.postageStamp));
      assert.strictEqual(getAddress(r1.simpleSwapFactory), getAddress(b1.simpleSwapFactory));
      assert.strictEqual(getAddress(r2.postageStamp), getAddress(b2.postageStamp));
      assert.strictEqual(getAddress(r2.simpleSwapOracle), getAddress(b2.simpleSwapOracle));
    });
  });
});
