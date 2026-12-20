// Configuração oficial do Bot Guardião da SignoSwap (Polygon Mainnet — Chain ID 137)

export const SITE_URL = "https://signoswap.com.br";
export const X_URL = "https://x.com/SignoSwap";
export const TELEGRAM_URL = "https://t.me/SignoSwap";
export const GITHUB_URL = "https://github.com/signoswap/SignoSwap";
export const EXPLORER_URL = "https://polygonscan.com";
export const RPC_URL = "https://polygon-bor-rpc.publicnode.com";

export const CONTRACTS = {
  wpol: "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270",
  polUsdFeed: "0xAB594600376Ec9fD91F8e885dADF0CE036862dE0",
  factory: "0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE",
  router: "0xae47BB3bc94c0Bd166B3a7E2e22d20C0EF3D9351",
  farm: "0x041f1dB92359d91eAB5eC028301AEeeFf31e1Ed0",
  vault: "0x122276979c0752f37a3731d4f445c1a1effa9037",
  multiVault: "0xBD912F5c66ce70f68790340dA0CA69740371deE2",
  nft: "0x18cED74dc2D60F47C662889B8dB99E29a424DFfe",
  locker: "0x6B47F469F031C5c5F2626CFC5EE24a89B88B3555",
  sing: "0xC127c34e3b974eb58998Ad3E50377b07417d7afD",
  singPolPair: "0x3a53206978827cec121de45b71e955e77a151eb4"
};

export const PAIRS = [
  { key: "aries", name: "Áries", symbol: "ARIES", emoji: "♈", elem: "fire", token: "0x55129255949DCad1672A02DD3Ed47a3576f77AA4", pair: "0x28694ee80ca61481f59320923679f89fc11ece54" },
  { key: "touro", name: "Touro", symbol: "TAURUS", emoji: "♉", elem: "earth", token: "0x1148571D4d9558112FF8C5f34C0e619c25D8C6C3", pair: "0x95dc77ee32f27b05bb607df676ec136bc132f912" },
  { key: "gemeos", name: "Gêmeos", symbol: "GEMINI", emoji: "♊", elem: "air", token: "0x182444254F64a566ebb906B349AF5a348023504f", pair: "0x578054a56fb7949633aa15e19944e54c66d0a5b2" },
  { key: "cancer", name: "Câncer", symbol: "CANCER", emoji: "♋", elem: "water", token: "0xE76987a5895844CDb35d43dC2BB390250AeBA5BF", pair: "0x42fbb0c8c8aec6f82d0d752424eab8e1f45ac941" },
  { key: "leao", name: "Leão", symbol: "LEO", emoji: "♌", elem: "fire", token: "0x7a72aBf7802496B014fe75eF06CE8bb7a750A611", pair: "0x3c38647e776792cb9f9ad78c18ec13ae909205dd" },
  { key: "virgem", name: "Virgem", symbol: "VIRGO", emoji: "♍", elem: "earth", token: "0x9b07997544Ba11aE3efd3fDdFdEe39A2E821987f", pair: "0xa78157f9942633a50a8a0eada89363d2ec15580e" },
  { key: "libra", name: "Libra", symbol: "LIBRA", emoji: "♎", elem: "air", token: "0x9084C2d17aaA9285782DFC0d21F8b46b615200D2", pair: "0xcfc1f003261203206cfadcaf3f4a8fba2f943529" },
  { key: "escorpiao", name: "Escorpião", symbol: "SCORPIO", emoji: "♏", elem: "water", token: "0x6D08bf761B5E174F6dED47B6491471d7F7308964", pair: "0xf84d00f673b3bc38ce44f1a52b6a21a5e22319f5" },
  { key: "sagitario", name: "Sagitário", symbol: "SAGI", emoji: "♐", elem: "fire", token: "0x3E3dC0383f0503F8A5c88aEb0CA3F23F6e787C77", pair: "0x5ba7c81fe5450f7b840bd58704976596513f4130" },
  { key: "capricornio", name: "Capricórnio", symbol: "CAPRI", emoji: "♑", elem: "earth", token: "0x945CAE8fDeE48B6112E917De30153243e4Da3F3c", pair: "0xd43706528c830ad24c32a55c627d3807f275fc3f" },
  { key: "aquario", name: "Aquário", symbol: "AQUA", emoji: "♒", elem: "air", token: "0x8A03f5E82fcea763cd7E0D8Aeb781B77dD8C5A01", pair: "0x8d2044cebfbd7a308e1dfad4bc3b9498bbe14956" },
  { key: "peixes", name: "Peixes", symbol: "PISCES", emoji: "♓", elem: "water", token: "0x26c2c9fE8273D4BadCAC2882Dd8a2B60FF7Bd05d", pair: "0x749ec531d777e744d7f0e6a9e2876b77b4d36551" }
];

export const NFT_NAMES = [
  "✦ Guardião SING (Lendário)",
  "♈ Guardião Áries",
  "♉ Guardião Touro",
  "♊ Guardião Gêmeos",
  "♋ Guardião Câncer",
  "♌ Guardião Leão",
  "♍ Guardião Virgem",
  "♎ Guardião Libra",
  "♏ Guardião Escorpião",
  "♐ Guardião Sagitário",
  "♑ Guardião Capricórnio",
  "♒ Guardião Aquário",
  "♓ Guardião Peixes"
];

// Domínios permitidos no chat de discussão (todos os demais links de não-admins são bloqueados!)
export const ALLOWED_DOMAINS = [
  "signoswap.com.br",
  "signoswap-a7020.web.app",
  "polygonscan.com",
  "dexscreener.com",
  "geckoterminal.com",
  "opensea.io",
  "sourcify.dev",
  "github.com/signoswap",
  "x.com/signoswap",
  "twitter.com/signoswap",
  "t.me/signoswap"
];

// Padrões típicos de golpe / spam cripto (case-insensitive)
export const SCAM_PATTERNS = [
  /dm\s*(me|for)\s*(listing|promo|marketing|call|collab)/i,
  /coingecko\s*(fast\s*track|listing\s*agent)/i,
  /coinmarketcap\s*(fast\s*track|listing\s*agent)/i,
  /seed\s*phrase|frase[\s-]*semente|chave\s*privada|private\s*key/i,
  /validate\s*(your\s*)?wallet|validar\s*(sua\s*)?carteira|rectify\s*wallet/i,
  /claim\s*(free\s*)?airdrop|resgate\s*seu\s*airdrop/i,
  /guaranteed\s*(profit|100x|1000x)|lucro\s*garantido/i,
  /whatsapp\.com|wa\.me|bit\.ly|tinyurl\.com|cutt\.ly/i,
  /promo\s*manager|marketing\s*proposal|buy\s*followers|comprar\s*seguidores/i
];

// Palavras ofensivas / ataques graves / discurso de ódio (mantém dúvidas respeitosas liberadas)
export const TOXIC_PATTERNS = [
  /\b(golpe|scam|rug\s*pull|ladr[aã]o|estelionat[aá]rio|pir[aâ]mide)\b/i,
  /\b(filho\s*da\s*puta|fdp|arrombado|desgra[cç]ado|vai\s*se\s*foder|vsf|vagabundo|lixo\s*humano)\b/i,
  /\b(fuck\s*you|motherfucker|piece\s*of\s*shit|scammer|rugpull)\b/i
];

export const MODERATION = {
  maxStrikes: 3,            // 1º avisa, 2º muta 1h, 3º bane
  muteMinutesStrike2: 60,
  floodWindowMs: 8000,      // 5+ mensagens em 8 segundos = anti-flood
  floodMaxMsgs: 5,
  floodMuteMinutes: 15,
  minBuyAlertPol: 10        // Alerta de compra de $SING no canal a partir de 10 POL
};
