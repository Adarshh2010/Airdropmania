const url = "https://bsc-mainnet.public.blastapi.io";
const contract = "0x55d398326f99059ff775485246999027b3197955";

async function run() {
  const latestHex = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] })
  }).then(r => r.json()).then(d => d.result);
  
  const latest = parseInt(latestHex, 16);
  console.log("Latest block:", latest);
  
  const from = latest - 1000;
  
  const logs = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'eth_getLogs', params: [{
        fromBlock: "0x" + from.toString(16),
        toBlock: "0x" + latest.toString(16),
        address: contract,
        topics: [
          "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"
        ]
      }]
    })
  }).then(r => r.json());
  
  console.log("Logs count:", logs.result ? logs.result.length : logs);
}
run();
