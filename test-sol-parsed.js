const url = "https://api.mainnet-beta.solana.com";

async function run() {
  const signature = "dz218dvxonPjKyiiNGZPnxp1nyKbqjFSvhL3aAtGdSAeQvSemXi6DPgZyW3AWf5XTiZVpoMU2EJKLkJq4fTdvuB"; 
  
  const receipt = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'getParsedTransaction', params: [signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]
    })
  }).then(r => r.json());
  
  console.log(JSON.stringify(receipt, null, 2));
}
run();
