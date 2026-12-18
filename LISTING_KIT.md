# Kit Oficial de Listagem, Domínio Próprio & Lock — SignoSwap

Guia completo com tudo pronto para copiar e colar no processo de profissionalização da **SignoSwap** (Polygon PoS — Chain ID `137`):

---

## 1) Conectar Domínio Próprio no Firebase Hosting (Altamente Recomendado)

Ter um domínio próprio (ex.: `signoswap.com`, `signoswap.org`, `signoswap.xyz` ou `signoswap.com.br`) resolve **dois gargalos de uma vez**:
- Elimina o alerta automático de subdomínio gratuito (`*.web.app`) na **MetaMask**.
- É praticamente obrigatório para aprovação no **CoinGecko** e **CoinMarketCap**.

### Passo a passo (10 minutos)
1. Registre seu domínio (ex.: **Cloudflare Registrar**, **Registro.br** ou **Namecheap**).
2. Abra o **Firebase Console** → projeto `signoswap-a7020` → **Hosting** → **Adicionar domínio personalizado**.
3. Digite seu domínio (ex.: `signoswap.com` e `www.signoswap.com`).
4. O Firebase vai mostrar os registros DNS (**TXT** de verificação + **A** apontando para o Firebase). Cadastre esses registros no painel DNS do seu domínio.
5. Em até 1–2 horas o Firebase emite o certificado **SSL/HTTPS gratuito** automaticamente!
6. **Ajustes pós-migração** (me avise o domínio aqui no chat que atualizo tudo em 1 minuto):
   - Atualizar `og:url`, `og:image`, `tokenlist.json` e `supply/sing.json` para o novo domínio.
   - Adicionar o novo domínio em **Reown Dashboard → Domain Allowlist** (`https://dashboard.reown.com/`).
   - Atualizar `host_name` e `launch_url` no app Android (`android-app/app/build.gradle`) se for gerar nova versão na Play Store.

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

## 3) Indexadores Imediatos (Grátis — já ativos on-chain)

- **DexScreener (`SING/POL`):**
  `https://dexscreener.com/polygon/0x3a53206978827cec121de45b71e955e77a151eb4`
- **GeckoTerminal (`SING/POL`):**
  `https://www.geckoterminal.com/polygon_pos/pools/0x3a53206978827cec121de45b71e955e77a151eb4`
- **DexScreener (`ARIES/POL`):**
  `https://dexscreener.com/polygon/0x28694ee80ca61481f59320923679f89fc11ece54`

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
- **Website:** `https://signoswap-a7020.web.app/` *(substitua pelo domínio próprio assim que conectar)*
- **Docs / Tokenomics Page:** `https://signoswap-a7020.web.app/sobre.html`
- **Official Token List (Uniswap Standard):** `https://signoswap-a7020.web.app/tokenlist.json`
- **Total Supply API (Plain Text):** `https://signoswap-a7020.web.app/supply/total.txt`
- **Circulating Supply API (Plain Text):** `https://signoswap-a7020.web.app/supply/circulating.txt`
- **Full Supply Breakdown JSON:** `https://signoswap-a7020.web.app/supply/sing.json`
- **GitHub Repository:** `https://github.com/signoswap/SignoSwap`
- **Block Explorer:** `https://polygonscan.com/token/0xC127c34e3b974eb58998Ad3E50377b07417d7afD`
- **Primary DEX Pool (`SING/POL`):** `https://polygonscan.com/address/0x3a53206978827cec121de45b71e955e77a151eb4`
- **Staking / Farm Contract:** `https://polygonscan.com/address/0x041f1dB92359d91eAB5eC028301AEeeFf31e1Ed0`
- **Anti-Inflation Treasury Vault (Lock & Burn):** `https://polygonscan.com/address/0x122276979c0752f37a3731d4f445c1a1effa9037`
- **Zodiac 12-Token MultiVault (Lock & Burn):** `https://polygonscan.com/address/0xBD912F5c66ce70f68790340dA0CA69740371deE2`
- **Zodiac Guardians NFT (ERC-1155, 50% SING Burn):** `https://polygonscan.com/address/0x18cED74dc2D60F47C662889B8dB99E29a424DFfe`
- **Logo (512x512 PNG):** `https://signoswap-a7020.web.app/icon-512.png`
- **Project Description (EN):**
  > SignoSwap is a 100% non-custodial Uniswap V2-based decentralized exchange (DEX) on Polygon PoS featuring all 12 zodiac sign ERC-20 tokens alongside its native utility and farming token SING. The platform includes multi-hop routing, live Chainlink POL/USD pricing, an interactive Zodiac & Elements Battle analytics dashboard, and SignoFarm (a pre-funded, zero-fee staking contract distributing 1,000,000 SING across 14 liquidity pools in Season 1).

### Checklist antes de enviar ao CoinGecko / CoinMarketCap
- [ ] Domínio próprio conectado com HTTPS (fortemente recomendado).
- [ ] Perfis oficiais no **X (Twitter)** e **Telegram** ativos com postagens reais.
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
  Domain: `https://signoswap-a7020.web.app`
  Repository (open-source): `https://github.com/signoswap/SignoSwap`
  About & Verified Contracts: `https://signoswap-a7020.web.app/sobre.html`

  SignoSwap is a legitimate non-custodial Uniswap V2 DEX on Polygon Mainnet (Chain ID 137):
  - Factory (verified on Sourcify): `0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE`
  - Router02 (verified on Sourcify): `0xae47BB3bc94c0Bd166B3a7E2e22d20C0EF3D9351`
  - SignoFarm (Staking): `0x041f1dB92359d91eAB5eC028301AEeeFf31e1Ed0`
  - SING Token: `0xC127c34e3b974eb58998Ad3E50377b07417d7afD`

  The site was likely flagged automatically due to using Firebase Hosting's `.web.app` subdomain. All smart contracts and frontend code are public and non-custodial (exact-amount approvals by default). Please review and allowlist this domain.
  ```
