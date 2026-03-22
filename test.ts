import { analyzeTransaction } from "./agent.ts";

console.log("=========== Test 1 - Transaction normale =======");
const result1 = await analyzeTransaction(
  "Client ID: C001 — Transaction: 50€ à Paris, France à 14h30",
);
console.log(result1);

console.log("\n=== Test 2 — Transaction suspecte ===");
const result2 = await analyzeTransaction(
  "Client ID: C001 — Transaction: 5000€ au Nigeria à 03h15. Dernière transaction il y a 2 minutes à Paris.",
);
console.log(result2);
