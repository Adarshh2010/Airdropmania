const url = "https://api.mainnet-beta.solana.com";

async function run() {
  const address = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"; // USDT mint, has lots of txs
  
  console.log("Calling getSignaturesForAddress...");
  const receipt = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'getSignaturesForAddress', params: [address, { limit: 1 }]
    })
  }).then(r => r.json());
  
  console.log("Receipt:", receipt);
}
run();
