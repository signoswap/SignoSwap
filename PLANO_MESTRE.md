# 🗺️ Plano Mestre Pré-Lançamento & Blindagem Anti-Baleia — SignoSwap

> **Filosofia:** Construir com calma, profundidade real e matemática 100% transparente antes de abrir divulgação pesada — para que nenhum robô ou baleia consiga manipular preços ou drenar recompensas do `SignoFarm`.

---

## 📊 Ponto de Partida (Auditado na Polygon — 18/12/2026)

- ✅ **Domínio Oficial:** `https://signoswap.com.br` (HTTPS ativo, Reown Allowlisted, Escudo Verde na Trust Wallet)
- ✅ **Segurança On-Chain:** **19/19 contratos verificados** no Sourcify + **90% de todo o ecossistema travado** (`9 bi SING` + `10,8 bi` dos 12 Signos = `19,8 bilhões` travados nos Cofres com teto de `1,5%/mês` + queima pública de `3%` a cada 6 meses)
- ✅ **Deflação Real Comprovada:** `25.000 SING` já queimados para sempre via `SignoZodiacNFT` (`50% burn` por mint)
- ✅ **Bot Guardião 24/7:** `@SignoSwapGuardiaoBot` rodando grátis na Cloudflare (Canal + Grupo `SignoSwap Comunidade`)
- ✅ **Pool Principal (`SING/POL`):** **`1.003 POL`** de reserva (`TVL 2.006 POL`) — **100% em stake no `SignoFarm`** (`TVL Farm: 4.083 POL`)
- 💰 **Caixa Livre na Carteira:** **`273,95 POL`**

---

## 🧭 FASE 1 — Marco 1: Base Equilibrada nos 12 Signos *(Com seus `273,95 POL` atuais)*

**Objetivo:** Tirar os 12 signos de `2 POL` (onde qualquer baleia conseguiria fazer *Farm-and-Dump*) colocando **`15 POL` IGUAIS** em cada um (`180 POL` no total → sobram **`~93 POL`** livres na carteira!).

Faça sem pressa, em **4 blocos de 3 signos** (na aba **Liquidez** de `https://signoswap.com.br`, sempre `POL` em cima e o signo embaixo — o valor do token preenche sozinho):

### 🔥 Bloco 1 — Elemento Fogo (`45 POL`)
- [ ] ♈ **Áries (`ARIES`):** `15 POL`
- [ ] ♌ **Leão (`LEO`):** `15 POL`
- [ ] ♐ **Sagitário (`SAGI`):** `15 POL`

### 🌍 Bloco 2 — Elemento Terra (`45 POL`)
- [ ] ♉ **Touro (`TAURUS`):** `15 POL`
- [ ] ♍ **Virgem (`VIRGO`):** `15 POL`
- [ ] ♑ **Capricórnio (`CAPRI`):** `15 POL`

### 💨 Bloco 3 — Elemento Ar (`45 POL`)
- [ ] ♊ **Gêmeos (`GEMINI`):** `15 POL`
- [ ] ♎ **Libra (`LIBRA`):** `15 POL`
- [ ] ♒ **Aquário (`AQUA`):** `15 POL`

### 💧 Bloco 4 — Elemento Água (`45 POL`)
- [ ] ♋ **Câncer (`CANCER`):** `15 POL`
- [ ] ♏ **Escorpião (`SCORPIO`):** `15 POL`
- [ ] ♓ **Peixes (`PISCES`):** `15 POL`

### 🌾 Fechamento da Fase 1 (1 passada rápida)
- [ ] Abrir aba **Farm** → clicar em **Atualizar** → em cada um dos 12 signos com `LP na carteira`, clicar em **`MAX` → `Depositar`**.
- **Resultado ao fim da Fase 1:** TVL da DEX salta para **`~2.443 POL`**, TVL do Farm passa de **`4.443 POL`**, todas as 12 pools ficam 8,5x+ mais profundas e você ainda mantém **`~93 POL`** de reserva!

---

## ⚙️ FASE 2 — Polimento Técnico & Ecossistema (`v27` + App Android `v1.1.0`)

- [ ] **Atualizar Supply API (`v27`):**
  - `public/supply/total.txt` → `9999975000` *(reflete os `25.000 SING` queimados nos NFTs!)*
  - `public/supply/circulating.txt` e `public/supply/sing.json` → atualizados com os `50.150 SING` na pool `SING/POL`
- [ ] **Link oficial do Telegram** no rodapé de `signoswap.com.br` (ao lado de `𝕏 @SignoSwap`)
- [ ] **App Android `v1.1.0`:** gerar novo APK + AAB assinado apontando direto para `https://signoswap.com.br`
- [ ] **Higiene de Segurança do Bot:** opcionalmente rotacionar o token via `/revoke` no `@BotFather` e atualizar `TELEGRAM_BOT_TOKEN` na Cloudflare

---

## 🛡️ FASE 3 — Acumulação Calma Pré-Lançamento (Marco 2: Blindagem Anti-Baleia)

Toda vez que você acrescentar novos POL antes do lançamento oficial, aplique sempre a **Regra 65 / 30 / 5** (e deposite os LPs novos no `SignoFarm`):

| Novo aporte de POL | ✦ `SING/POL` (65%) | ♈–♓ Cada um dos 12 Signos (30% ÷ 12) | 🛡️ Reserva Gas (5%) |
|---:|---:|---:|---:|
| **`+200 POL`** | `130 POL` | `5,0 POL` cada (`60` total) | `10 POL` |
| **`+500 POL`** | `325 POL` | `12,5 POL` cada (`150` total) | `25 POL` |
| **`+1.000 POL`** | `650 POL` | `25,0 POL` cada (`300` total) | `50 POL` |

### 🎯 Meta do Marco 2 (Ponto Ideal de Blindagem)
- **`SING/POL`:** `3.000 a 5.000 POL` de reserva (`TVL 6.000 a 10.000 POL`)
- **Cada um dos 12 Signos:** `50 a 100 POL` de reserva (`TVL 100 a 200 POL` cada)
- **Por que esse ponto é mágico?**
  - Compras normais têm **< 1% de slippage**;
  - Baleias precisariam arriscar centenas de dólares só para mexer 10% no preço;
  - Como você está no `SignoFarm` com a maior parte do LP, nenhum oportunista consegue drenar recompensas facilmente!

---

## 🔒 FASE 4 — Selo de Confiança Máxima (Antes da Divulgação Pesada)

- [ ] **Travar parte dos LPs de `SING/POL` (`contracts/SignoLocker.sol`):** travar ex. `50%` dos LP tokens de `SING/POL` por 6 ou 12 meses em contrato imutável verificado → gera o selo de **Liquidez Travada** no DexScreener / GeckoTerminal e elimina qualquer desconfiança de investidores grandes!
- [ ] **Vitrine NFT no OpenSea:** opcionalmente cunhar mais alguns Guardiões dos Signos para mostrar a coleção variada no OpenSea e aumentar ainda mais o contador público de `$SING` queimados!

---

## 🚀 FASE 5 — Lançamento Oficial, Comunidade & Listagens

1. **Estreia da Thread Oficial** no **`@SignoSwap`** (X) + **Mensagem Fixada** atualizada para `https://signoswap.com.br` no Canal e no Grupo `SignoSwap Comunidade` (tudo pronto em `MARKETING_KIT.md`).
2. **Campanha de 13 Dias — "O Despertar do Zodíaco"** (1 card por dia da pasta `imagem/`, do Dia 0 ao Dia 12, gerando volume orgânico e cunhagem de NFTs com queima real de 50%!).
3. **Embaixadores no Telegram (`/convidar` + `/topconvites`):** premiar os Top 3 que mais trouxerem membros reais com `$SING` ou 1 NFT Guardião.
4. **Listagem Gratuita no CoinGecko & CoinMarketCap:** assim que houver volume diário orgânico contínuo e dezenas/centenas de holders reais, enviar os formulários oficiais usando o dossiê completo em `LISTING_KIT.md`!

---

### ⚠️ Regras de Ouro que NUNCA Devem Ser Quebradas
1. **Nunca forçar o preço artificialmente** (ex.: US$ 1,00 com pouca liquidez) enquanto o Farm distribui `11.111 SING/dia` — isso permite que farmers externos drenem o POL da pool. Deixe o preço subir organicamente com **demanda real + 50% burn dos NFTs + queimas semestrais dos Cofres**.
2. **Nunca pagar "agentes de listagem" no privado** — CoinGecko e CoinMarketCap são 100% gratuitos pelos links oficiais em `LISTING_KIT.md`.
3. **Respeite sempre seu próprio bolso e ritmo** — aporte apenas valores confortáveis para médio/longo prazo.
