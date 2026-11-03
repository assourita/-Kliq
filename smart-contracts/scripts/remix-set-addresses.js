/**
 * Enregistre les adresses copiées depuis Remix et propage vers backend/frontend.
 *
 * Remix VM (éphémère, tests locaux uniquement) :
 *   npm run remix:addresses -- --escrow 0x... --reputation 0x... --litigation 0x...
 *
 * Remix → MetaMask → Sepolia (recommandé pour Render / prod testnet) :
 *   npm run remix:addresses -- --network sepolia --escrow 0x... --reputation 0x... --litigation 0x...
 *
 * Puis redémarrer Django + rebuild frontend.
 */
const fs = require("fs");
const path = require("path");
const readline = require("readline");
const { spawnSync } = require("child_process");

function parseArgs() {
  const args = process.argv.slice(2);
  const out = { apply: true, network: "remix-vm" };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--escrow") out.escrow = args[++i];
    else if (a === "--reputation") out.reputation = args[++i];
    else if (a === "--litigation") out.litigation = args[++i];
    else if (a === "--network") out.network = args[++i];
    else if (a === "--sepolia") out.network = "sepolia";
    else if (a === "--no-apply") out.apply = false;
    else if (a === "--help" || a === "-h") out.help = true;
  }
  return out;
}

function isAddress(v) {
  return /^0x[a-fA-F0-9]{40}$/.test(v || "");
}

function buildDeployment(network, escrow, reputation, litigation) {
  const isSepolia = network === "sepolia";
  return {
    network: isSepolia ? "sepolia" : "Remix VM (Prague)",
    chainId: isSepolia ? 11155111 : null,
    deployer: "",
    timestamp: new Date().toISOString(),
    note: isSepolia
      ? "Déployé via Remix + MetaMask sur Sepolia"
      : "Adresses locales à la session Remix VM — recopier après chaque redémarrage Remix",
    contracts: {
      EscrowContract: { address: escrow, envKey: "ESCROW_CONTRACT_ADDRESS" },
      ReputationContract: { address: reputation, envKey: "REPUTATION_CONTRACT_ADDRESS" },
      LitigationContract: {
        address: litigation,
        envKey: "LITIGATION_CONTRACT_ADDRESS",
        constructorArgs: [escrow],
      },
    },
  };
}

function prompt(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function promptAddresses() {
  console.log("\n📋 Collez les adresses depuis Remix → Deployed Contracts\n");
  console.log("Ordre Remix : Reputation → Escrow → Litigation (constructeur = adresse Escrow)\n");

  let escrow, reputation, litigation;

  while (!isAddress(reputation)) {
    reputation = await prompt("ReputationContract : ");
    if (!isAddress(reputation)) console.log("   ❌ Adresse invalide (format 0x + 40 hex)\n");
  }
  while (!isAddress(escrow)) {
    escrow = await prompt("EscrowContract : ");
    if (!isAddress(escrow)) console.log("   ❌ Adresse invalide\n");
  }
  while (!isAddress(litigation)) {
    litigation = await prompt("LitigationContract : ");
    if (!isAddress(litigation)) console.log("   ❌ Adresse invalide\n");
  }

  return { escrow, reputation, litigation };
}

async function main() {
  const args = parseArgs();

  if (args.help) {
    console.log(`
Usage:
  npm run remix:addresses
  npm run remix:addresses -- --sepolia --escrow 0x... --reputation 0x... --litigation 0x...

Options:
  --sepolia / --network sepolia   Enregistre deployments/sepolia.json (Render / MetaMask)
  --network remix-vm              Session Remix locale (éphémère)
  --no-apply                      N'applique pas backend/frontend
`);
    process.exit(0);
  }

  const network = args.network === "sepolia" ? "sepolia" : "remix-vm";
  let { escrow, reputation, litigation } = args;

  if (!escrow || !reputation || !litigation) {
    const interactive = await promptAddresses();
    escrow = interactive.escrow;
    reputation = interactive.reputation;
    litigation = interactive.litigation;
  }

  for (const [label, addr] of [
    ["escrow", escrow],
    ["reputation", reputation],
    ["litigation", litigation],
  ]) {
    if (!isAddress(addr)) {
      console.error(`❌ Adresse ${label} invalide: ${addr}`);
      process.exit(1);
    }
  }

  const deploymentPath = path.join(__dirname, "..", "deployments", `${network}.json`);
  const deployment = buildDeployment(network, escrow, reputation, litigation);
  fs.mkdirSync(path.dirname(deploymentPath), { recursive: true });
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2) + "\n");
  console.log(`\n✅ deployments/${network}.json enregistré`);

  if (args.apply) {
    const result = spawnSync("node", [path.join(__dirname, "apply-config.js"), network], {
      stdio: "inherit",
      cwd: path.join(__dirname, ".."),
    });
    if (result.status !== 0) process.exit(result.status || 1);
  } else {
    console.log(`   Lancez: node scripts/apply-config.js ${network}`);
  }

  if (network === "sepolia") {
    console.log("\n🔗 Vérifiez sur Etherscan:");
    console.log(`   Escrow:     https://sepolia.etherscan.io/address/${escrow}`);
    console.log(`   Reputation: https://sepolia.etherscan.io/address/${reputation}`);
    console.log(`   Litigation: https://sepolia.etherscan.io/address/${litigation}`);
    console.log("\n→ Copiez aussi ces adresses + BLOCKCHAIN_RELAYER_* dans Render.");
  } else {
    console.log("\n⚠️  Remix VM : adresses inutilisables sur Render (session navigateur uniquement).");
    console.log("   Pour la prod testnet : redéployez avec Environment = Injected Provider (Sepolia).");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
