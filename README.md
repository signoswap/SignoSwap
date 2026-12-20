<p align="center">
  <img src="public/og-image.jpg" alt="SignoSwap — DEX dos Signos na Polygon" width="100%" />
</p>

<h1 align="center">✦ SignoSwap — DEX, Farm, Cofres & NFTs na Polygon</h1>

<p align="center">
  Ecossistema DeFi 100% não custodial na rede <strong>Polygon PoS (Chain ID 137)</strong> baseado no padrão imutável <strong>Uniswap V2</strong>, com os 12 tokens dos signos do zodíaco + <strong>SING</strong>, <strong>SignoFarm</strong> (14 pools · taxa 0%), <strong>Cofres Anti-Inflação (90% travado)</strong> e <strong>Coleção NFT ERC-1155</strong> com queima real de <strong>50% em $SING</strong>.
</p>

<p align="center">
  <a href="https://signoswap.com.br/"><strong>🚀 Acessar DEX ao vivo</strong></a> ·
  <a href="https://signoswap.com.br/nfts.html"><strong>🎴 NFTs (50% Burn)</strong></a> ·
  <a href="https://signoswap.com.br/sobre.html"><strong>📖 Sobre & Cofres</strong></a> ·
  <a href="https://x.com/SignoSwap"><strong>𝕏 @SignoSwap</strong></a> ·
  <a href="https://t.me/SignoSwap"><strong>✈️ Telegram @SignoSwap</strong></a> ·
  <a href="https://polygonscan.com/address/0x3a53206978827cec121de45b71e955e77a151eb4"><strong>🔍 Pool SING/POL</strong></a> ·
  <a href="https://opensea.io/assets/matic/0x18cED74dc2D60F47C662889B8dB99E29a424DFfe/0"><strong>🌊 OpenSea</strong></a>
</p>

---

## ✨ Recursos do Ecossistema SignoSwap

* **🔄 Swap Inteligente (*Best Route*):** compara automaticamente par direto e rotas multi-hop via `POL`, `USDC` e `USDT`, suportando entrada exata (`exactIn`) e saída exata (`exactOut`), decimais dinâmicos (`6 / 8 / 18`), *Price Impact*, rota visual, estimativa de gas ao vivo, slippage customizado e aprovação exata por padrão.
* **🌾 SignoFarm (Staking & LP Farming — Temporada 1):** contrato pré-financiado com **1.000.000 $SING** distribuídos por segundo durante **90 dias** (~11.111 $SING/dia) em **14 pools ativas** (`SING/POL LP` 3x, `SING Staking` 1,5x e todos os **12 pares Signos/POL LP** 1x), com **taxa 0%** de depósito/saque e reserva segregada (`rewardReserve`).
* **🔒 90% do Ecossistema Travado nos Cofres (19,8 bilhões de tokens):** `SignoTreasuryVault` (9 bi `$SING`) e `SignoMultiVault` (10,8 bi dos 12 Signos) com teto decrescente de **1,5%/mês** sem acúmulo + **queima pública de 3% a cada 6 meses** via `burn()`.
* **🎴 Coleção NFT Guardiões do Zodíaco (ERC-1155 com 50% Burn):** 12 Guardiões dos Signos (100 un. cada) + 1 Guardião `$SING` Lendário (50 un.). Todo mint é pago em `$SING` e queima **50% para sempre on-chain** via `SING.burn()` (com placar ao vivo e selo **`👑 Guardião`** na DEX).
* **🏆 Batalha dos Signos & Analytics On-Chain:** ranking ao vivo dos 12 Signos e 4 Elementos (Fogo, Terra, Ar, Água) por TVL com preços em **POL e US\$** via oráculo Chainlink `POL/USD`, gráficos SVG on-chain, simulador de LP e feed de eventos em tempo real.
* **🤖 Bot Guardião 24/7 (`@SignoSwapGuardiaoBot`):** rodando em Cloudflare Workers + `GUARDIAN_KV`, monitorando mints NFT com queima real e compras de `$SING` na Polygon, com comandos ao vivo (`/preco`, `/queima`, `/signos`, `/contratos`, `/convidar`, `/topconvites`) e proteção anti-spam/anti-scam.
* **📱 Web, PWA & App Android TWA (`v1.1.0`):** suporte multi-carteira **EIP-6963** e **WalletConnect v2 / Reown** (MetaMask, Trust Wallet, Rabby, Phantom, +300 carteiras), idioma **PT / EN**, SEO completo e aplicativo Android TWA (SDK 35).

---

## 🛡️ Contratos Oficiais na Polygon Mainnet (Chain ID `137`)

Todos os **19/19 contratos oficiais** da SignoSwap estão **verificados no Sourcify** e auditáveis no Polygonscan.

### Core, Farm, Cofres & NFTs
| Contrato | Função | Endereço |
|---|---|---|
| **UniswapV2Factory** | Fábrica de pares AMM | `0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE` |
| **UniswapV2Router02** | Roteador Swap & Liquidez | `0xae47BB3bc94c0Bd166B3a7E2e22d20C0EF3D9351` |
| **SignoFarm** | Staking & Farming (14 Pools · 0% taxa) | `0x041f1dB92359d91eAB5eC028301AEeeFf31e1Ed0` |
| **SignoTreasuryVault** | Cofre 90% `$SING` (1,5%/mês + 3% burn/6m) | `0x122276979c0752f37a3731d4f445c1a1effa9037` |
| **SignoMultiVault** | Cofre 90% dos 12 Signos (10,8 bi travados) | `0xBD912F5c66ce70f68790340dA0CA69740371deE2` |
| **SignoZodiacNFT** | Coleção ERC-1155 (50% `$SING` burn/mint) | `0x18cED74dc2D60F47C662889B8dB99E29a424DFfe` |
| **Pair `SING/POL`** | Pool principal de liquidez | `0x3a53206978827cec121de45b71e955e77a151eb4` |

### Infraestrutura Polygon & Oráculos
| Contrato | Endereço |
|---|---|
| **WPOL / WMATIC** | `0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270` |
| **Chainlink POL/USD** | `0xAB594600376Ec9fD91F8e885dADF0CE036862dE0` |
| **Multicall3** | `0xcA11bde05977b3631167028862bE2a173976CA11` |

### Moedas Principais (Hubs na Polygon)
| Token | Decimais | Endereço |
|---|---|---|
| 💵 **USDC** (Circle Native) | 6 | `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` |
| 💲 **USDT** (Polygon PoS) | 6 | `0xc2132D05D31c914a87C6611C10748AEb04B58e8F` |
| ⟠ **WETH** (Wrapped Ether) | 18 | `0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619` |
| ₿ **WBTC** (Wrapped BTC) | 8 | `0x1BFD67037B42Cf73acF2047067bd4F2C47D9BfD6` |

### Tokens dos 12 Signos + SING (18 decimais)
| Token | Símbolo | Endereço |
|---|---|---|
| ✦ SignoSwap | `SING` | `0xC127c34e3b974eb58998Ad3E50377b07417d7afD` |
| ♈ Áries | `ARIES` | `0x55129255949DCad1672A02DD3Ed47a3576f77AA4` |
| ♉ Touro | `TAURUS` | `0x1148571D4d9558112FF8C5f34C0e619c25D8C6C3` |
| ♊ Gêmeos | `GEMINI` | `0x182444254F64a566ebb906B349AF5a348023504f` |
| ♋ Câncer | `CANCER` | `0xE76987a5895844CDb35d43dC2BB390250AeBA5BF` |
| ♌ Leão | `LEO` | `0x7a72aBf7802496B014fe75eF06CE8bb7a750A611` |
| ♍ Virgem | `VIRGO` | `0x9b07997544Ba11aE3efd3fDdFdEe39A2E821987f` |
| ♎ Libra | `LIBRA` | `0x9084C2d17aaA9285782DFC0d21F8b46b615200D2` |
| ♏ Escorpião | `SCORPIO` | `0x6D08bf761B5E174F6dED47B6491471d7F7308964` |
| ♐ Sagitário | `SAGI` | `0x3E3dC0383f0503F8A5c88aEb0CA3F23F6e787C77` |
| ♑ Capricórnio | `CAPRI` | `0x945CAE8fDeE48B6112E917De30153243e4Da3F3c` |
| ♒ Aquário | `AQUA` | `0x8A03f5E82fcea763cd7E0D8Aeb781B77dD8C5A01` |
| ♓ Peixes | `PISCES` | `0x26c2c9fE8273D4BadCAC2882Dd8a2B60FF7Bd05d` |

---

## 📡 Endpoints Públicos (Token List, Supply API & NFT Metadata)

* **Token List Oficial (Uniswap Standard):** `https://signoswap.com.br/tokenlist.json`
* **Total Supply (`$SING`):** `https://signoswap.com.br/supply/total.txt`
* **Circulating Supply (`$SING`):** `https://signoswap.com.br/supply/circulating.txt`
* **Breakdown Completo (`JSON`):** `https://signoswap.com.br/supply/sing.json`
* **Metadados da Coleção NFT:** `https://signoswap.com.br/nft/metadata/collection.json`

---

## 📁 Estrutura do Repositório

```text
contracts/
  v2-core/                  # UniswapV2Factory, Pair, ERC20 (solc 0.5.16)
  v2-periphery/             # UniswapV2Router02 + Library com init code hash próprio (solc 0.6.6)
  SignoToken.sol            # ERC-20 com burn nativo (solc 0.8.24)
  SignoFarm.sol             # Staking & LP Farming (14 pools, taxa 0%)
  SignoTreasuryVault.sol    # Cofre 90% SING (vesting 1,5%/mês + burn 3%/6m)
  SignoMultiVault.sol       # Cofre 90% dos 12 Signos (10,8 bi travados)
  SignoZodiacNFT.sol        # Coleção ERC-1155 com 50% SING burn por mint
  SignoLocker.sol           # Timelock auditável para trava de LP tokens / reservas
bot/                        # Bot Guardião 24/7 (Cloudflare Workers + GUARDIAN_KV + Node)
public/
  index.html                # Interface principal da DEX (Swap, Liquidez, Pools, Farm, Portfólio)
  nfts.html                 # Vitrine & Mint oficial dos Guardiões do Zodíaco (ERC-1155)
  sobre.html                # Transparência, Tokenomics, Cofres ao vivo & Contratos
  privacidade.html          # Política de Privacidade & Termos (Play Store)
  app.js / config.js        # Lógica Web3 (ethers v6, EIP-6963, Reown/WC v2, Multicall3)
  supply/                   # Endpoints públicos total.txt, circulating.txt e sing.json
  nft/                      # Imagens e metadados ERC-1155 (0..12 + collection.json)
  .well-known/              # Digital Asset Links (TWA Android tela cheia)
android-app/                # Projeto Android TWA v1.1.0 (SDK 35) para Google Play Store
verify/                     # Standard JSON Inputs de verificação Sourcify
firebase.json               # Hosting, CORS e headers de segurança HTTP
```

---

## 🚀 Rodar Localmente e Publicar

### Local
```powershell
npm run serve
# Acesse http://localhost:8080
```

### Publicar no Firebase Hosting (via Google Cloud Shell)
```bash
cd ~/SignoSwap && git pull origin main && firebase deploy --only hosting --project signoswap-a7020
```

### Gerar APK e AAB Android (`v1.1.0`)
Com **JDK 17** e **Android SDK 35** instalados (e o `keystore.properties` + `.jks` configurados localmente em `android-app/`):
```powershell
cd android-app
gradle assembleRelease bundleRelease --no-daemon
```
Consulte o checklist completo de submissão na Google Play Console em [android-app/PLAYSTORE_LISTING.md](android-app/PLAYSTORE_LISTING.md).

---

## ⚠️ Aviso de Segurança
* A SignoSwap é uma interface **100% não custodial**: admins **nunca** pedem seed phrase ou chave privada.
* Operações DeFi envolvem riscos de volatilidade, slippage e perda impermanente. Confira sempre a rota, o impacto no preço e os endereços oficiais antes de assinar.
