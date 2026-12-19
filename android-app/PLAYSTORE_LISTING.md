# Guia de Publicação na Google Play Console — SignoSwap

Tudo o que você precisa para subir o **`SignoSwap-v1.1.0.aab`** (`com.signoswap.dex` · `versionCode 2` · domínio `https://signoswap.com.br`) na Google Play Store.

---

## 1. Arquivos prontos para upload

| Item na Play Console | Arquivo no seu PC |
|---|---|
| **App Bundle (`.aab`)** | `android-app/release/SignoSwap-v1.1.0.aab` |
| **APK (teste direto no celular)** | `android-app/release/SignoSwap-v1.1.0.apk` |
| **Ícone do app (512×512 PNG)** | `android-app/playstore-assets/app-icon-512x512.png` |
| **Gráfico de recursos (1024×500 PNG)** | `android-app/playstore-assets/feature-graphic-1024x500.png` |
| **URL da Política de Privacidade** | `https://signoswap.com.br/privacidade.html` |

> **Capturas de tela (Screenshots):** abra `https://signoswap.com.br/` no celular (ou no Chrome DevTools em modo celular `1080×1920`) e tire 4–5 prints: aba **Trocar**, aba **Farm**, aba **Pools / Batalha dos Signos**, aba **Portfólio** e a página **NFTs** (`/nfts.html`).

---

## 2. Textos prontos (Português — Brasil)

* **Nome do app (máx. 30 caracteres):**
  `SignoSwap — DEX na Polygon`
* **Descrição curta (máx. 80 caracteres):**
  `Troque os 12 tokens dos signos, SING, USDC, USDT, ETH e BTC na Polygon.`
* **Categoria:** `Finanças` (ou `Ferramentas`)
* **Descrição completa:**

```text
SignoSwap é uma exchange descentralizada (DEX) não custodial na rede Polygon baseada no padrão Uniswap V2.

Principais recursos:
• Trocas rápidas (Swap) dos 12 tokens dos signos + SING, POL, USDC, USDT, WETH e WBTC
• Roteamento inteligente (Best Route) buscando o melhor retorno entre pares diretos e pools hub
• SignoFarm (Staking & Farming): 14 pools com taxa 0% de depósito/saque
• Batalha dos Signos & Elementos ao vivo com preços em dólar (US$) via oráculo on-chain Chainlink
• Transparência total: 19/19 contratos verificados, visualização de rota, taxa LP (0,30%), impacto no preço e estimativa de gas
• Coleção oficial NFT Guardiões do Zodíaco (ERC-1155) com queima automática de 50% em $SING
• Gestão completa de liquidez, portfólio consolidado e suporte bilíngue (PT/EN)

100% não custodial: você mantém controle total das suas chaves privadas. A SignoSwap nunca solicita seed phrase nem armazena dados pessoais.

Aviso: operações DeFi envolvem volatilidade de preços e riscos de mercado.
```

---

## 3. Textos prontos (English — US)

* **App name:** `SignoSwap — Polygon DEX`
* **Short description (max 80 chars):**
  `Swap the 12 zodiac tokens, SING, USDC, USDT, WETH & WBTC on Polygon.`
* **Full description:**

```text
SignoSwap is a non-custodial decentralized exchange (DEX) on the Polygon network built on the Uniswap V2 standard.

Key features:
• Fast token swaps across the 12 zodiac tokens, SING, POL, USDC, USDT, WETH, and WBTC
• Smart Best Route finder across direct pairs and hub pools
• SignoFarm (Staking & LP Farming): 14 live pools with 0% deposit/withdrawal fee
• Live Zodiac & Elements Battle with real-time USD pricing powered by Chainlink on-chain oracle
• Full trade transparency: 19/19 verified contracts, visual route, 0.30% LP fee, price impact alerts, and live gas estimate
• Official Zodiac Guardians NFT collection (ERC-1155) with automatic 50% on-chain $SING burn
• Flexible liquidity management, consolidated Portfolio, and bilingual interface (EN/PT)

100% non-custodial: you keep full control of your wallet and private keys. SignoSwap never asks for seed phrases or personal data.
```

---

## 4. Formulários obrigatórios na Play Console

* **Política de Privacidade:** informe `https://signoswap.com.br/privacidade.html` (já publicado e ativo com HTTPS).
* **Segurança dos dados (Data Safety):**
  * *"O app coleta ou compartilha algum dos tipos de dados de usuário obrigatórios?"* → **Não**.
* **Acesso ao app:** *"Todas as funcionalidades estão disponíveis sem acesso especial"* (não exige login/senha).
* **Anúncios:** *"Não, meu app não contém anúncios."*
* **Recursos financeiros (Declaração):** marque **"Carteira de criptomoedas não custodial / interface DeFi"** (a SignoSwap não faz custódia de fundos nem venda direta fiduciária).

---

## 5. Depois de subir o primeiro AAB (Tela cheia sem barra de URL)

1. Na Play Console, abra **Testar e lançar → Configuração → Integridade do app → Assinatura de apps**.
2. Copie o **Certificado da chave de assinatura do app (SHA-256)**.
3. Adicione esse SHA-256 na lista `sha256_cert_fingerprints` dentro de `public/.well-known/assetlinks.json` (mantendo o SHA-256 da chave de upload que já está lá!) e faça um novo `firebase deploy --only hosting`.
4. Assim, quem instalar o app direto pela Google Play abrirá em **100% tela cheia** sem barra de navegador.
