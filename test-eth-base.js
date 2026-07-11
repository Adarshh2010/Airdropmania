async function testEth() {
  const url = "https://ethereum-rpc.publicnode.com";
  const contract = "0xdAC17F958D2ee523a2206206994597C13D831ec7";
  
  const latestHex = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] })
  }).then(r => r.json()).then(d => d.result);
  
  const latest = parseInt(latestHex, 16);
  console.log("ETH Latest block:", latest);
  
  const from = latest - 300;
  
  const logs = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'eth_getLogs', params: [{
        fromBlock: "0x" + from.toString(16),
        toBlock: "0x" + latest.toString(16),
        address: contract,
        topics: ["0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"]
      }]
    })
  }).then(r => r.json());
  
  console.log("ETH Logs count for 300 blocks:", logs.result ? logs.result.length : logs);
}

async function testBase() {
  const url = "https://mainnet.base.org";
  const contract = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"; // USDC on Base
  
  const latestHex = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] })
  }).then(r => r.json()).then(d => d.result);
  
  const latest = parseInt(latestHex, 16);
  console.log("Base Latest block:", latest);
  
  const from = latest - 1000;
  
  const logs = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'eth_getLogs', params: [{
        fromBlock: "0x" + from.toString(16),
        toBlock: "0x" + latest.toString(16),
        address: contract,
        topics: ["0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"]
      }]
    })
  }).then(r => r.json());
  
  console.log("Base Logs count for 1000 blocks:", logs.result ? logs.result.length : logs);
}

testEth().then(testBase);
