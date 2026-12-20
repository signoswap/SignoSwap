// Configuração do SignoSwap
// 1) Faça o deploy dos contratos (veja README.md)
// 2) Cole os endereços deployados nos campos abaixo
// 3) Troque "active" para a rede que você quer usar

window.SIGNOSWAP_CONFIG = {
  active: "polygon", // "amoy" (teste) ou "polygon" (mainnet)
  walletConnectProjectId: "fde6563003a45635621108e60f877a4b",
  // Link público oficial do Canal Telegram (ativado no rodapé e vitrines de todas as páginas)
  telegramUrl: "https://t.me/SignoSwap",

  networks: {
    amoy: {
      chainId: 80002,
      chainIdHex: "0x13882",
      name: "Polygon Amoy (teste)",
      rpc: "https://rpc-amoy.polygon.technology",
      explorer: "https://amoy.polygonscan.com",
      wmatic: "0x360ad4f9a9A8EFe9A8DCB5f461c4Cc1047E1Dcf9",
      polUsdFeed: "",
      multicall3: "",
      router: "", // ex.: 0x...
      factory: "", // ex.: 0x...
      farm: "", // endereço do SignoFarm deployado (veja contracts/FARM_DEPLOY.md)
      vault: "", // endereço do SignoTreasuryVault (veja contracts/VAULT_DEPLOY.md)
      multiVault: "", // endereço do SignoMultiVault (12 signos — veja contracts/MULTIVAULT_DEPLOY.md)
      nft: "", // endereço do SignoZodiacNFT ERC-1155 (veja contracts/NFT_DEPLOY.md)
      locker: "", // endereço do SignoLocker Timelock (contracts/SignoLocker.sol)
      tokenFactory: "", // ex.: 0x...
      tokens: {
        usdc: "",
        usdt: "",
        weth: "",
        wbtc: "",
        aries: "",
        touro: "",
        gemeos: "",
        cancer: "",
        leao: "",
        virgem: "",
        libra: "",
        escorpiao: "",
        sagitario: "",
        capricornio: "",
        aquario: "",
        peixes: "",
        sing: ""
      }
    },

    polygon: {
      chainId: 137,
      chainIdHex: "0x89",
      name: "Polygon",
      rpc: "https://polygon-bor-rpc.publicnode.com",
      explorer: "https://polygonscan.com",
      wmatic: "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270",
      polUsdFeed: "0xAB594600376Ec9fD91F8e885dADF0CE036862dE0",
      multicall3: "0xcA11bde05977b3631167028862bE2a173976CA11",
      router: "0xae47BB3bc94c0Bd166B3a7E2e22d20C0EF3D9351",
      factory: "0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE",
      farm: "0x041f1dB92359d91eAB5eC028301AEeeFf31e1Ed0",
      vault: "0x122276979c0752f37a3731d4f445c1a1effa9037",
      multiVault: "0xBD912F5c66ce70f68790340dA0CA69740371deE2",
      nft: "0x18cED74dc2D60F47C662889B8dB99E29a424DFfe",
      locker: "0x6B47F469F031C5c5F2626CFC5EE24a89B88B3555",
      tokenFactory: "",
      tokens: {
        usdc: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
        usdt: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
        weth: "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619",
        wbtc: "0x1BFD67037B42Cf73acF2047067bd4F2C47D9BfD6",
        aries: "0x55129255949DCad1672A02DD3Ed47a3576f77AA4",
        touro: "0x1148571D4d9558112FF8C5f34C0e619c25D8C6C3",
        gemeos: "0x182444254F64a566ebb906B349AF5a348023504f",
        cancer: "0xE76987a5895844CDb35d43dC2BB390250AeBA5BF",
        leao: "0x7a72aBf7802496B014fe75eF06CE8bb7a750A611",
        virgem: "0x9b07997544Ba11aE3efd3fDdFdEe39A2E821987f",
        libra: "0x9084C2d17aaA9285782DFC0d21F8b46b615200D2",
        escorpiao: "0x6D08bf761B5E174F6dED47B6491471d7F7308964",
        sagitario: "0x3E3dC0383f0503F8A5c88aEb0CA3F23F6e787C77",
        capricornio: "0x945CAE8fDeE48B6112E917De30153243e4Da3F3c",
        aquario: "0x8A03f5E82fcea763cd7E0D8Aeb781B77dD8C5A01",
        peixes: "0x26c2c9fE8273D4BadCAC2882Dd8a2B60FF7Bd05d",
        sing: "0xC127c34e3b974eb58998Ad3E50377b07417d7afD"
      }
    }
  },

  majors: [
    { key: "usdc", nome: "USD Coin", emoji: "💵", symbol: "USDC", decimals: 6, stable: true, desc: "USDC é o dólar digital oficial da Circle na rede Polygon (paridade 1:1 com USD)." },
    { key: "usdt", nome: "Tether USD", emoji: "💲", symbol: "USDT", decimals: 6, stable: true, desc: "USDT é a stablecoin em dólar oficial da Tether na rede Polygon (paridade 1:1 com USD)." },
    { key: "weth", nome: "Ethereum", emoji: "⟠", symbol: "WETH", decimals: 18, desc: "WETH é o Ether (Ethereum) oficial na rede Polygon." },
    { key: "wbtc", nome: "Bitcoin", emoji: "₿", symbol: "WBTC", decimals: 8, desc: "WBTC é o Bitcoin oficial (Wrapped BTC) na rede Polygon." }
  ],

  signos: [
    { key: "aries", nome: "Áries", emoji: "♈", symbol: "ARIES", decimals: 18, desc: "Áries é corajoso, enérgico e impulsivo, um verdadeiro líder que não teme desafios." },
    { key: "touro", nome: "Touro", emoji: "♉", symbol: "TAURUS", decimals: 18, desc: "Touro é persistente, determinado e leal, buscando segurança e estabilidade." },
    { key: "gemeos", nome: "Gêmeos", emoji: "♊", symbol: "GEMINI", decimals: 18, desc: "Gêmeos é comunicativo, curioso e adaptável, com uma mente inquieta." },
    { key: "cancer", nome: "Câncer", emoji: "♋", symbol: "CANCER", decimals: 18, desc: "Câncer é sensível, protetor e emocional, valorizando a família e o lar." },
    { key: "leao", nome: "Leão", emoji: "♌", symbol: "LEO", decimals: 18, desc: "Leão é confiante, criativo e carismático, nascido para brilhar no centro das atenções." },
    { key: "virgem", nome: "Virgem", emoji: "♍", symbol: "VIRGO", decimals: 18, desc: "Virgem é detalhista, analítico e prático, sempre buscando a perfeição." },
    { key: "libra", nome: "Libra", emoji: "♎", symbol: "LIBRA", decimals: 18, desc: "Libra é diplomático, equilibrado e sociável, apaixonado pela harmonia." },
    { key: "escorpiao", nome: "Escorpião", emoji: "♏", symbol: "SCORPIO", decimals: 18, desc: "Escorpião é intenso, misterioso e determinado, com uma força interior poderosa." },
    { key: "sagitario", nome: "Sagitário", emoji: "♐", symbol: "SAGI", decimals: 18, desc: "Sagitário é aventureiro, otimista e filosófico, sempre em busca de liberdade." },
    { key: "capricornio", nome: "Capricórnio", emoji: "♑", symbol: "CAPRI", decimals: 18, desc: "Capricórnio é disciplinado, responsável e ambicioso, focado no sucesso." },
    { key: "aquario", nome: "Aquário", emoji: "♒", symbol: "AQUA", decimals: 18, desc: "Aquário é inovador, independente e humanitário, um visionário do futuro." },
    { key: "peixes", nome: "Peixes", emoji: "♓", symbol: "PISCES", decimals: 18, desc: "Peixes é sensível, compassivo e imaginativo, conectado com o mundo dos sonhos." },
    { key: "sing", nome: "SignoSwap", emoji: "✦", symbol: "SING", decimals: 18, desc: "SING é o token nativo da SignoSwap — o combustível desta DEX na Polygon." }
  ]
};
