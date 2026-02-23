# Bee Node Integration Guide

How a Bee node (Go) can use the BeeContractsRegistry to discover contract addresses and fetch ABI, bytecodes, and deploy blocks at runtime.

## Step 1: Read the registry

The registry's `get(string)` function returns all 7 contract addresses for a given Bee node version. Call it via JSON-RPC `eth_call`:

```bash
curl -s -X POST $RPC_URL \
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

The `data` field is the ABI-encoded call to `get("1.0.0")`. The function selector is `0x693ec85e` (keccak256 of `"get(string)"`).

The response `result` is an ABI-encoded tuple of 7 addresses.

### Go example using go-ethereum

```go
registryABI, _ := abi.JSON(strings.NewReader(`[{
  "inputs":[{"name":"version","type":"string"}],
  "name":"get",
  "outputs":[{"name":"","type":"tuple","components":[
    {"name":"bzzToken","type":"address"},
    {"name":"postageStamp","type":"address"},
    {"name":"redistribution","type":"address"},
    {"name":"staking","type":"address"},
    {"name":"redistributionPriceOracle","type":"address"},
    {"name":"simpleSwapFactory","type":"address"},
    {"name":"simpleSwapOracle","type":"address"}
  ]}],
  "stateMutability":"view",
  "type":"function"
}]`))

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

## Step 2: Fetch ABI, bytecodes, and deploy block from Etherscan

For each address in the bundle, there are 4 things to fetch.

### Two types of bytecode

| | Runtime bytecode | Creation bytecode |
|---|---|---|
| **What** | Code stored on-chain at the contract address | Full deploy transaction input data |
| **Contains** | Only the operational code (function dispatch, logic) | Constructor logic + constructor args + runtime code |
| **When used** | Every time someone calls the contract | Only once, during deployment |
| **How to get** | `eth_getCode` on the address | `input` field of the deploy transaction |
| **Use case** | Verify on-chain code matches expected; interact with contract | Redeploy the same contract; reproduce exact deployment |

### 1. Get ABI + contract name (verified source)

All Etherscan API calls use the **V2 endpoint**: `https://api.etherscan.io/v2/api` with a `chainid` parameter.

| Network | Chain ID |
|---------|----------|
| Ethereum Mainnet | `1` |
| Sepolia | `11155111` |
| Gnosis/xDai | `100` |

```bash
curl -s "https://api.etherscan.io/v2/api\
?chainid=11155111\
&module=contract\
&action=getsourcecode\
&address=<CONTRACT_ADDRESS>\
&apikey=<ETHERSCAN_API_KEY>"
```

Response fields: `.result[0].ContractName`, `.result[0].ABI`

### 2. Get runtime bytecode (on-chain code)

The operational bytecode currently stored at the address. Use this to verify the deployed code matches what you expect.

```bash
curl -s "https://api.etherscan.io/v2/api\
?chainid=11155111\
&module=proxy\
&action=eth_getCode\
&address=<CONTRACT_ADDRESS>\
&tag=latest\
&apikey=<ETHERSCAN_API_KEY>"
```

Response field: `.result` (hex-encoded runtime bytecode)

### 3. Get deploy block + deploy tx hash

The first transaction to the address is the deployment.

```bash
curl -s "https://api.etherscan.io/v2/api\
?chainid=11155111\
&module=account\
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

### 4. Get creation bytecode (from the deploy transaction)

Using the deploy tx hash from step 3, fetch the full transaction to get its `input` field. This is the creation bytecode: constructor code + constructor arguments appended at the end.

```bash
curl -s "https://api.etherscan.io/v2/api\
?chainid=11155111\
&module=proxy\
&action=eth_getTransactionByHash\
&txhash=<DEPLOY_TX_HASH>\
&apikey=<ETHERSCAN_API_KEY>"
```

Response field: `.result.input` (hex-encoded creation bytecode)

## Complete flow

1. On startup, the node knows its own version (e.g. `"1.0.0"`) and the registry address (config/hardcoded).
2. Call `registry.get("1.0.0")` via `eth_call` -- returns 7 addresses.
3. If all zero, the version is not registered -- fail or fall back.
4. For each non-zero address, fetch from Etherscan:
   - **ABI** -- needed to encode/decode function calls and events.
   - **Runtime bytecode** -- compare against expected hash to verify the on-chain contract is authentic.
   - **Deploy block** -- set as `fromBlock` when scanning for past events, avoiding scanning from genesis.
   - **Creation bytecode** -- only needed if the node wants to redeploy or fully reproduce the deployment.
