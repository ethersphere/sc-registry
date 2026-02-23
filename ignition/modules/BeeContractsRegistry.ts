import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("BeeContractsRegistryModule", (m) => {
  const admin = m.getParameter("admin");
  const registry = m.contract("BeeContractsRegistry", [admin]);
  return { registry };
});
