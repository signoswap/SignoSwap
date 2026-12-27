# Kit Oficial de Listagem, Domínio Próprio & Lock — SignoSwap

Guia completo com tudo pronto para copiar e colar no processo de profissionalização da **SignoSwap** (Polygon PoS — Chain ID `137`):

---

## 1) ✅ Domínio Próprio Conectado no Firebase Hosting (Concluído!)

- **Domínio Oficial Ativo:** `https://signoswap.com.br/` (HTTPS ativo, Reown Allowlisted, Escudo Verde na Trust Wallet, `robots.txt` + `sitemap.xml`, e App Android TWA `v1.1.0` atualizado).

---

## 2) Travar Reserva de SING ou LP Tokens (`contracts/SignoLocker.sol`)

Travar uma parte da reserva de `SING` (ou LP tokens de `SING/POL`) em contrato auditável aumenta drasticamente a confiança no **DexScreener**, **GeckoTerminal** e **CoinGecko**.

### Como usar no Remix
1. Abra [contracts/SignoLocker.sol](contracts/SignoLocker.sol) no Remix, compile com **Solidity `0.8.24`** (`Enable optimization: 200`) e faça o **Deploy** na Polygon Mainnet.
2. Aprove o token desejado (`SING` `0xC127c34e3b974eb58998Ad3E50377b07417d7afD` ou o par LP `0x3a53206978827cec121de45b71e955e77a151eb4`) para o endereço do `SignoLocker`.
3. Chame `lock(_token, _beneficiary, _amount, _unlockTime, _note)`:
   - `_beneficiary`: sua carteira `0x43B7C63e457Aac6f644a14ECdaafAfEe72AEa82B`
   - `_unlockTime`: timestamp Unix futuro (ex.: calcule em https://www.unixtimestamp.com/ para +180 dias ou +365 dias)
   - `_note`: ex. `"SignoSwap Treasury Vesting 2027"` ou `"SING/POL Liquidity Lock"`
4. O contrato é **imutável**: ninguém (nem o criador) consegue sacar antes de `_unlockTime`, apenas estender o prazo (`extendLock`).

---

## 3) Indexadores & Exploradores On-Chain

- **Polygonscan (`SING/POL` Pool — 100% ativo ao vivo):**
  `https://polygonscan.com/address/0x3a53206978827cec121de45b71e955e77a151eb4`
- **Polygonscan (`SING` Token):**
  `https://polygonscan.com/token/0xC127c34e3b974eb58998Ad3E50377b07417d7afD`
- **DexScreener & GeckoTerminal (Importante!):**
  Como a SignoSwap opera com sua própria **Factory Uniswap V2 independente (`0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE`)**, o DexScreener e o GeckoTerminal não indexam a pool automaticamente (mostram *"Token or Pair Not Found"*) até que a DEX seja integrada oficialmente ou exista liquidez em uma DEX já indexada (ex.: QuickSwap).
  - **Opção A (Grátis — integrar a DEX SignoSwap):** solicitar inclusão da Factory `0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE` no formulário oficial da GeckoTerminal/CoinGecko e no suporte do DexScreener assim que houver volume diário recorrente.
  - **Opção B (Opcional — espelho imediato):** criar uma pequena pool secundária `SING/POL` na QuickSwap V2 se quiser gráfico no DexScreener imediatamente.

---

## 4) Formulário Oficial do CoinGecko (Gratuito)

- **Link oficial:** https://www.coingecko.com/en/request-form (escolha **Token / Coin** e também pode solicitar **DEX** depois que tiver volume contínuo).
- ⚠️ **Nunca pague terceiros** prometendo listagem — o processo oficial é 100% gratuito.

### Dados prontos para copiar e colar
- **Token Name:** `SignoSwap`
- **Symbol:** `SING`
- **Blockchain / Network:** `Polygon PoS` (Chain ID `137`)
- **Contract Address:** `0xC127c34e3b974eb58998Ad3E50377b07417d7afD`
- **Decimals:** `18`
- **Website:** `https://signoswap.com.br/`
- **Docs / Tokenomics Page:** `https://signoswap.com.br/sobre.html`
- **NFT Collection Page:** `https://signoswap.com.br/nfts.html`
- **OpenSea Collection:** `https://opensea.io/collection/signoswap-zodiac-guardians`
- **X (Twitter):** `https://x.com/SignoSwap`
- **Telegram:** `https://t.me/SignoSwap`
- **Medium (Official Blog):** `https://medium.com/@signoswap`
- **BitcoinTalk Official `[ANN]`:** `https://bitcointalk.org/index.php?topic=5604341.0`
- **DeFiLlama (Live):** `https://defillama.com/protocol/signoswap`
- **GeckoTerminal Chart:** `https://www.geckoterminal.com/polygon_pos/pools/0xca5b05dbbd957a54597929bd5b7b1e57a132711e`
- **DexScreener Chart:** `https://dexscreener.com/polygon/0xca5b05dbbd957a54597929bd5b7b1e57a132711e`
- **Official Contact Email:** `contato@signoswap.com.br`
- **Official Token List (Uniswap Standard):** `https://signoswap.com.br/tokenlist.json`
- **Total Supply API (Plain Text):** `https://signoswap.com.br/supply/total.txt`
- **Circulating Supply API (Plain Text):** `https://signoswap.com.br/supply/circulating.txt`
- **Full Supply Breakdown JSON:** `https://signoswap.com.br/supply/sing.json`
- **GitHub Repository:** `https://github.com/signoswap/SignoSwap`
- **Block Explorer:** `https://polygonscan.com/token/0xC127c34e3b974eb58998Ad3E50377b07417d7afD`
- **Primary DEX Pool (`SING/POL`):** `https://polygonscan.com/address/0x3a53206978827cec121de45b71e955e77a151eb4`
- **Staking / Farm Contract:** `https://polygonscan.com/address/0x041f1dB92359d91eAB5eC028301AEeeFf31e1Ed0`
- **Anti-Inflation Treasury Vault (Lock & Burn):** `https://polygonscan.com/address/0x122276979c0752f37a3731d4f445c1a1effa9037`
- **Zodiac 12-Token MultiVault (Lock & Burn):** `https://polygonscan.com/address/0xBD912F5c66ce70f68790340dA0CA69740371deE2`
- **Zodiac Guardians NFT (ERC-1155, 50% SING Burn):** `https://polygonscan.com/address/0x18cED74dc2D60F47C662889B8dB99E29a424DFfe`
- **LP & Token Timelock (`SignoLocker`, Sourcify exact_match):** `https://polygonscan.com/address/0x6B47F469F031C5c5F2626CFC5EE24a89B88B3555`
- **Logo (512x512 PNG):** `https://signoswap.com.br/icon-512.png`
- **Project Description (EN):**
  > SignoSwap is a 100% non-custodial Uniswap V2-based decentralized exchange (DEX) on Polygon PoS featuring all 12 zodiac sign ERC-20 tokens alongside its deflationary native utility and farming token SING. All 19/19 smart contracts are verified on Sourcify, 90% of the ecosystem supply (19.8B tokens) is locked in auditable anti-inflation vaults with semi-annual 3% public burns, and the official ERC-1155 Zodiac Guardians NFT collection permanently burns 50% of every SING mint on-chain. The platform also includes multi-hop routing, live Chainlink POL/USD pricing, an interactive Zodiac & Elements Battle analytics dashboard, and SignoFarm (a pre-funded, zero-fee staking contract distributing 1,000,000 SING across 14 liquidity pools in Season 1).

### Checklist antes de enviar ao CoinGecko / CoinMarketCap
- [x] Domínio próprio `https://signoswap.com.br` conectado com HTTPS e Supply API no ar.
- [ ] Perfis oficiais no **X (`@SignoSwap`)** e **Telegram (`https://t.me/SignoSwap`)** ativos com postagens reais.
- [ ] Pool `SING/POL` com liquidez saudável e **volume diário orgânico real** (nunca faça wash trading).
- [ ] Dezenas/centenas de holders reais distribuídos na Polygon.
- [ ] Atualizar `public/supply/circulating.txt` sempre que liberar mais tokens em circulação.

---

## 5) Formulário Oficial do CoinMarketCap (Gratuito)

- **Link oficial:** https://support.coinmarketcap.com/hc/en-us/requests/new → selecione **1 - [New] Add cryptoasset**.
- Use os **mesmos links e dados** da seção 4 (`total.txt`, `circulating.txt`, `sobre.html`, `tokenlist.json`, GitHub e contratos verificados).
- O CMC exige comprovação de propriedade do domínio (e-mail corporativo no mesmo domínio, ex.: `contato@signoswap.com` — mais um motivo para usar domínio próprio!).

---

## 6) Remover Falso Positivo na MetaMask (`eth-phishing-detect`)

Abra um issue em: https://github.com/MetaMask/eth-phishing-detect/issues

- **Title:** `[False Positive] signoswap-a7020.web.app`
- **Body (EN):**
  ```markdown
  Domain: `https://signoswap.com.br`
  Repository (open-source): `https://github.com/signoswap/SignoSwap`
  About & Verified Contracts: `https://signoswap.com.br/sobre.html`

  SignoSwap is a legitimate non-custodial Uniswap V2 DEX on Polygon Mainnet (Chain ID 137):
  - Factory (verified on Sourcify): `0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE`
  - Router02 (verified on Sourcify): `0xae47BB3bc94c0Bd166B3a7E2e22d20C0EF3D9351`
  - SignoFarm (Staking): `0x041f1dB92359d91eAB5eC028301AEeeFf31e1Ed0`
  - SING Token: `0xC127c34e3b974eb58998Ad3E50377b07417d7afD`

  The site was likely flagged automatically due to using Firebase Hosting's `.web.app` subdomain. All smart contracts and frontend code are public and non-custodial (exact-amount approvals by default). Please review and allowlist this domain.
  ```
