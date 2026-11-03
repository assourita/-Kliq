# Déploiement blockchain Sepolia — guide rapide

Deux options équivalentes. **Remix + MetaMask** est souvent le plus simple.

---

## Option A — Remix + MetaMask (recommandé)

### 1. Prérequis
- MetaMask sur **Sepolia** avec un peu d’ETH test ([faucet Alchemy](https://www.alchemy.com/faucets/ethereum-sepolia))
- Remix : https://remix.ethereum.org/

### 2. Dans Remix
1. Créez / collez les 3 fichiers depuis `smart-contracts/contracts/` :
   - `EscrowContract.sol`
   - `ReputationContract.sol`
   - `LitigationContract.sol`
2. Compiler → Solidity **0.8.20**
3. Deploy & Run → **Environment = Injected Provider - MetaMask** (réseau Sepolia)
4. Déployer dans cet ordre :
   1. `ReputationContract` (sans argument)
   2. `EscrowContract` (sans argument) → **copier l’adresse**
   3. `LitigationContract` → constructeur = **adresse Escrow**
5. Copier les 3 adresses dans « Deployed Contracts »

⚠️ Ne choisissez **pas** « Remix VM » si vous voulez Render / l’app réelle : ces adresses meurent avec l’onglet.

### 3. Brancher BlockTask

```bash
cd smart-contracts
npm run remix:addresses -- --sepolia --escrow 0x... --reputation 0x... --litigation 0x...
```

Cela écrit `deployments/sepolia.json` et met à jour `backend/.env` + `environment.ts` + `environment.prod.ts`.

Relayer (backend qui signe) : utilisez la **même** clé MetaMask (testnet) dans :
- `BLOCKCHAIN_RELAYER_PRIVATE_KEY`
- `BLOCKCHAIN_RELAYER_ADDRESS`

Puis Render : mêmes 3 adresses + `ETHEREUM_RPC_URL` + `CHAIN_ID=11155111`.

Guide détaillé : `README_REMIX_GUIDE.md`

---

## Option B — Hardhat CLI

### 1. Wallet deployer

```bash
cd smart-contracts
npm install
npm run init:sepolia-wallet
```

Alimentez l’adresse affichée via un faucet, puis :

```bash
npm run deploy:sepolia:full
```

---

## Vérifier

```bash
cd ../backend
python manage.py check_blockchain
```

Attendu : `Blockchain opérationnelle.` + 3 adresses Sepolia.

API : `GET /api/escrow/blockchain/status/`

## Dépannage

| Problème | Solution |
|----------|----------|
| `insufficient funds` | Faucet Sepolia sur MetaMask / deployer |
| Adresses Remix VM sur Render | Redéployer avec Injected Provider Sepolia |
| `connected: false` | `ETHEREUM_RPC_URL` (ex. publicnode Sepolia) |
