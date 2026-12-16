<p align="center">
  <img src="public/og-image.jpg" alt="SignoSwap — DEX dos Signos na Polygon" width="100%" />
</p>

<h1 align="center">✦ SignoSwap — DEX na Polygon</h1>

<p align="center">
  Exchange descentralizada (DEX) não custodial na rede <strong>Polygon Mainnet</strong> baseada no padrão <strong>Uniswap V2</strong>, com os 12 tokens dos signos + <strong>SING</strong> e moedas principais (<code>POL</code>, <code>USDC</code>, <code>USDT</code>, <code>WETH</code>, <code>WBTC</code>).
</p>

<p align="center">
  <a href="https://signoswap-a7020.web.app/"><strong>🚀 Acessar DEX ao vivo</strong></a> ·
  <a href="https://signoswap-a7020.web.app/privacidade.html"><strong>📄 Privacidade</strong></a> ·
  <a href="https://polygonscan.com/address/0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE"><strong>🔍 Factory no Polygonscan</strong></a> ·
  <a href="https://polygonscan.com/address/0xae47BB3bc94c0Bd166B3a7E2e22d20C0EF3D9351"><strong>🔍 Router02 no Polygonscan</strong></a>
</p>

---

## ✨ Recursos da SignoSwap

* **🔄 Swap Inteligente (*Best Route*):** testa automaticamente par direto e rotas multi-hop via `POL`, `USDC` e `USDT`, suportando entrada exata (`exactIn`) e saída exata (`exactOut` via `getAmountsIn`), decimais dinâmicos (`6 / 8 / 18`), *Price Impact*, rota visual, estimativa de gas ao vivo, slippage customizado e aprovação exata por padrão.
* **💧 Liquidez Flexível (Token A + Token B):** crie, reforce ou remova liquidez em pares com `POL` (`addLiquidityETH` / `removeLiquidityETH`) ou entre quaisquer dois tokens `ERC-20` (`addLiquidity` / `removeLiquidity`) com cálculo automático de proporção.
* **📊 Painel de Pools em Tempo Real (Multicall3 + Chainlink):** consulta todas as pools em lote com TVL e preços em **POL e US\$** via oráculo Chainlink `POL/USD`, botão **+ MetaMask** em 1 clique (`wallet_watchAsset`) e links diretos para Polygonscan e DexScreener.
* **💼 Portfólio Consolidado:** soma patrimônio total em carteira + posições LP com atalhos rápidos.
* **📈 Atividade On-Chain ao Vivo:** lê eventos reais `Swap`, `Mint` e `Burn` da Polygon via RPC + gráfico sparkline SVG.
* **🔌 Conexão Moderna & Alcance:** suporte multi-carteira **EIP-6963** (MetaMask, Rabby, Trust, Coinbase, Phantom, Brave), reconexão automática, idioma **PT / EN**, **PWA instalável** e **App Android TWA (SDK 35)** pronto para a Google Play Store.

---

## 🛡️ Contratos Oficiais na Polygon Mainnet (Chain ID `137`)

Todos os 15 contratos da SignoSwap (Factory, Router02 e os 13 tokens) estão **verificados no Sourcify** (`exact_match` / `match`).

### Core & Infraestrutura
| Contrato | Endereço |
|---|---|
| **UniswapV2Factory** | `0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE` |
| **UniswapV2Router02** | `0xae47BB3bc94c0Bd166B3a7E2e22d20C0EF3D9351` |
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
| ✦ SignoSwap | `SING` | `0xC127c34e3b974eb58998Ad3E50377b07417d7afD` |

---

## 📁 Estrutura do Repositório

```text
contracts/
  v2-core/          # UniswapV2Factory, Pair, ERC20 (solc 0.5.16)
  v2-periphery/     # UniswapV2Router02 + Library com init code hash próprio (solc 0.6.6)
  SignoToken.sol    # ERC-20 simples (solc 0.8.24)
  SignoTokenFactory.sol
verify/             # Standard JSON Inputs de verificação do Factory e Router02
public/
  index.html        # Interface principal da DEX (tema cósmico, PT/EN, PWA)
  app.js            # Lógica Web3 (ethers v6, EIP-6963, Multicall3, Best Route, Swap/Liquidez)
  config.js         # Endereços de rede e tokens
  privacidade.html  # Política de Privacidade & Termos (Play Store)
  404.html          # Página 404 personalizada
  manifest.json     # Manifesto PWA
  .well-known/      # Digital Asset Links (TWA Android tela cheia)
android-app/        # Projeto Android TWA (SDK 35) para gerar APK/AAB da Play Store
firebase.json       # Configuração do Firebase Hosting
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

### Gerar APK e AAB Android (Play Store)
Com **JDK 17** e **Android SDK 35** instalados (e o `keystore.properties` + `.jks` configurados localmente em `android-app/`):
```powershell
cd android-app
gradle assembleRelease bundleRelease --no-daemon
```
Consulte o checklist completo de submissão na Google Play Console em [android-app/PLAYSTORE_LISTING.md](android-app/PLAYSTORE_LISTING.md).

---

## ⚠️ Aviso de Segurança
* A SignoSwap é uma interface **100% não custodial**: nunca compartilhe sua frase-semente ou chave privada.
* Operações DeFi envolvem riscos de volatilidade, slippage e perda impermanente. Confira sempre a rota, o impacto no preço e os endereços oficiais antes de assinar.
