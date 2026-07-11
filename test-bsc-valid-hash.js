const url = "https://bnb-mainnet.g.alchemy.com/v2/ICnDPSx2Y8IfuaSNT_T8t";

async function run() {
  const hash = "0x88bc00000000000000000000000000000000000000000000000000000002f917"; // 66 chars including 0x
  console.log("Length:", hash.length);
  
  console.log("Calling eth_getTransactionReceipt...");
  const receipt = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'eth_getTransactionReceipt', params: [hash]
    })
  }).then(r => r.json());
  
  console.log("Receipt:", receipt);
}
run();
