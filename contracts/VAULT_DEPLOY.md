# Guia de Deploy — SignoTreasuryVault (Cofre Anti-Inflação + Queima Semestral)

Este guia explica como travar **90% do supply de `SING` (`9.000.000.000 SING`)** no contrato auditável [SignoTreasuryVault.sol](SignoTreasuryVault.sol) na **Polygon Mainnet**.

---

## Modelo Anti-Inflação Recomendado (já calculado)

| Parâmetro | Valor recomendado | O que faz na prática |
|---|---|---|
| **Reserva travada (90%)** | `9.000.000.000 SING` | 90% trancados em contrato imutável (sobram ~10% livres na carteira para Farm, liquidez e airdrops) |
| **`_releaseBps`** | `150` (**1,50% / mês**) | Liberação **decrescente** (calculada sobre o saldo restante): emissão cai naturalmente todo ano! |
| **`_burnBps`** | `300` (**3,00% / 6 meses**) | Queima automática via `SING.burn()` (reduz `totalSupply()` real na Polygon!) |
| **`_releaseInterval`** | `2592000` (**30 dias**) | Cliff inicial de 30 dias + bloqueio rígido entre liberações |
| **`_burnInterval`** | `15552000` (**180 dias**) | Qualquer pessoa da comunidade pode acionar a queima a cada 6 meses |

### Por que esse modelo evita inflação e protege contra prejuízos?
- **Sem obrigação de despejar:** em `releaseMonthly(_requestedAmount)`, você pode sacar **apenas o que precisar** naquele mês (ex.: `5.000.000 SING` para uma nova temporada do Farm) — o resto continua travado no cofre!
- **Sem acúmulo perigoso:** se você pular um mês sem sacar, o contrato **não acumula meses atrasados**; o próximo saque continua limitado a no máximo `1,5%` do saldo do cofre.
- **Curva decrescente + deflação:** como o saldo diminui com o tempo e com as queimas de `3%` a cada 6 meses, a oferta fica cada vez mais escassa.
- **Imutável:** nem o owner pode aumentar o `%` mensal nem antecipar o prazo (só é possível reduzir ainda mais via `lowerReleaseBps` ou queimar extras via `burnExtra`).

---

## Passo 1 — Compilar e fazer Deploy no Remix
1. Abra https://remix.ethereum.org/, crie `SignoTreasuryVault.sol` e cole o código de [contracts/SignoTreasuryVault.sol](SignoTreasuryVault.sol).
2. Em **Solidity Compiler**: versão **`0.8.24`**, marque **Enable optimization (`200`)** e compile.
3. Em **Deploy & Run** (Polygon Mainnet, carteira `0x43B7…a82B`), selecione o contrato **`SignoTreasuryVault`** e preencha os 6 campos do construtor:
   - **`_token`**: `0xC127c34e3b974eb58998Ad3E50377b07417d7afD`
   - **`_beneficiary`**: `0x43B7C63e457Aac6f644a14ECdaafAfEe72AEa82B`
   - **`_releaseBps`**: `150` *(1,5%/mês — ou `100` para 1%/mês, `200` para 2%/mês)*
   - **`_burnBps`**: `300` *(3% a cada 6 meses — ou `500` para 5%)*
   - **`_releaseInterval`**: `2592000` *(30 dias)*
   - **`_burnInterval`**: `15552000` *(180 dias = 6 meses)*
4. Clique em **Deploy** (deixe **Verify Contract on Explorers** ligado!) e confirme na carteira.
5. **Copie o endereço do `SignoTreasuryVault` deployado.**

---

## Passo 2 — Aprovar e Trancar os 90% de SING (`9.000.000.000 SING`)
1. No token `SING` (`0xC127c34e3b974eb58998Ad3E50377b07417d7afD`, via `SingApprove.sol` no Remix ou Polygonscan), chame **`approve`**:
   - `spender`: *(endereço do `SignoTreasuryVault` deployado no Passo 1)*
   - `value` *(9.000.000.000 SING com 18 decimais)*:
     ```text
     9000000000000000000000000000
     ```
2. De volta no contrato **`SignoTreasuryVault`** no Remix, chame **`fundVault`**:
   - `_amount`:
     ```text
     9000000000000000000000000000
     ```
3. Confirme na carteira — pronto! **9 bilhões de SING travados on-chain com verificação pública!**

---

## Passo 3 — Exibir o Cofre ao Vivo na SignoSwap
Cole o endereço do `SignoTreasuryVault` em `public/config.js` → `networks.polygon.vault` (ou me mande no chat) para acender automaticamente o painel **"🔒 Cofre Anti-Inflação & Queimas ao Vivo"** em `https://signoswap-a7020.web.app/sobre.html` e no modal **Contratos Oficiais**!
