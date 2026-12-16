// Configuração do SignoSwap
// 1) Faça o deploy dos contratos (veja README.md)
// 2) Cole os endereços deployados nos campos abaixo
// 3) Troque "active" para a rede que você quer usar

window.SIGNOSWAP_CONFIG = {
  active: "polygon", // "amoy" (teste) ou "polygon" (mainnet)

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
      tokenFactory: "", // ex.: 0x...
      tokens: {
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
      tokenFactory: "",
      tokens: {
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

  signos: [
    { key: "aries", nome: "Áries", emoji: "♈", symbol: "ARIES", desc: "Áries é corajoso, enérgico e impulsivo, um verdadeiro líder que não teme desafios." },
    { key: "touro", nome: "Touro", emoji: "♉", symbol: "TAURUS", desc: "Touro é persistente, determinado e leal, buscando segurança e estabilidade." },
    { key: "gemeos", nome: "Gêmeos", emoji: "♊", symbol: "GEMINI", desc: "Gêmeos é comunicativo, curioso e adaptável, com uma mente inquieta." },
    { key: "cancer", nome: "Câncer", emoji: "♋", symbol: "CANCER", desc: "Câncer é sensível, protetor e emocional, valorizando a família e o lar." },
    { key: "leao", nome: "Leão", emoji: "♌", symbol: "LEO", desc: "Leão é confiante, criativo e carismático, nascido para brilhar no centro das atenções." },
    { key: "virgem", nome: "Virgem", emoji: "♍", symbol: "VIRGO", desc: "Virgem é detalhista, analítico e prático, sempre buscando a perfeição." },
    { key: "libra", nome: "Libra", emoji: "♎", symbol: "LIBRA", desc: "Libra é diplomático, equilibrado e sociável, apaixonado pela harmonia." },
    { key: "escorpiao", nome: "Escorpião", emoji: "♏", symbol: "SCORPIO", desc: "Escorpião é intenso, misterioso e determinado, com uma força interior poderosa." },
    { key: "sagitario", nome: "Sagitário", emoji: "♐", symbol: "SAGI", desc: "Sagitário é aventureiro, otimista e filosófico, sempre em busca de liberdade." },
    { key: "capricornio", nome: "Capricórnio", emoji: "♑", symbol: "CAPRI", desc: "Capricórnio é disciplinado, responsável e ambicioso, focado no sucesso." },
    { key: "aquario", nome: "Aquário", emoji: "♒", symbol: "AQUA", desc: "Aquário é inovador, independente e humanitário, um visionário do futuro." },
    { key: "peixes", nome: "Peixes", emoji: "♓", symbol: "PISCES", desc: "Peixes é sensível, compassivo e imaginativo, conectado com o mundo dos sonhos." },
    { key: "sing", nome: "SignoSwap", emoji: "✦", symbol: "SING", desc: "SING é o token nativo da SignoSwap — o combustível desta DEX na Polygon." }
  ]
};
