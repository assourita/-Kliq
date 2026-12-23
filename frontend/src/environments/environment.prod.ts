export const environment = {
  production: true,
  apiUrl: 'https://kliq-backend.onrender.com/api',
  // Base host only — les clients ajoutent déjà /ws/tracking/...
  wsUrl: 'wss://kliq-backend.onrender.com',

  // Blockchain — Sepolia (ancrage escrow / démo)
  ethereum: {
    chainId: '0xaa36a7', // Sepolia 11155111
    chainName: 'Sepolia Test Network',
    rpcUrl: 'https://ethereum-sepolia-rpc.publicnode.com',
    explorerUrl: 'https://sepolia.etherscan.io',
    nativeCurrency: {
      name: 'SepoliaETH',
      symbol: 'ETH',
      decimals: 18
    }
  },

  // Kliq n’utilise pas la blockchain : adresses vides.
  contracts: {
    escrow: '',
    reputation: '',
    litigation: ''
  },

  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: ''
  },

  googleClientId: '',
  enableGoogleSignIn: true,
  googleMapsApiKey: '',
};
