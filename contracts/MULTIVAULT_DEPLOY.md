# Guia de Deploy — SignoMultiVault (Cofre Anti-Inflação para TODOS os 12 Signos)

Um único contrato na **Polygon Mainnet** para trancar **90% (`900.000.000`) de cada um dos 12 tokens dos signos** (`10.800.000.000` tokens no total) com:
- **Liberação mensal máxima decrescente:** `1,5%/mês` (`150` bps) sobre o saldo restante de cada signo (cliff inicial de 30 dias, sem acúmulo).
- **Queima pública semestral:** `3%` (`300` bps) a cada 180 dias via `burn()` nativo — com função `executeAllSemiAnnualBurns()` que queima todos os 12 signos de uma só vez!
- **Sem interface no topo:** `SignoMultiVault` é o único contrato do arquivo, evitando erro de seleção no Remix.

---

## Passo 1 — Deploy no Remix (1 única transação, ~0,8 POL)
1. Abra https://remix.ethereum.org/, crie `SignoMultiVault.sol` e cole o código de [contracts/SignoMultiVault.sol](SignoMultiVault.sol).
2. Compile em **Solidity `0.8.24`** (ou `0.8.30`, `EVM = shanghai`, `optimize = 200`).
3. Na aba **Deploy** (Polygon Mainnet, carteira `0x43B7…a82B`), preencha os **5 campos**:
   - **`_beneficiary`**: `0x43B7C63e457Aac6f644a14ECdaafAfEe72AEa82B`
   - **`_releaseBps`**: `150` *(1,5%/mês decrescente)*
   - **`_burnBps`**: `300` *(3% queimados a cada 6 meses)*
   - **`_releaseInterval`**: `2592000` *(30 dias)*
   - **`_burnInterval`**: `15552000` *(180 dias)*
4. Clique em **Deploy** *(se abrir popup de gas na Trust Extension, clique em **`Send Transaction`**)* e confirme na carteira.
5. **Envie o endereço do `SignoMultiVault` no chat** para ligarmos no `config.js`!

---

## Passo 2 — Trancar 90% (`900.000.000`) de cada um dos 12 signos

### Forma Super Fácil (Recomendada — 1 botão no site!)
Assim que ativarmos o endereço do `SignoMultiVault` em `public/config.js`, abra `https://signoswap-a7020.web.app/sobre.html` conectado com a sua carteira admin e clique em **"🔒 Aprovar & Trancar 90% dos 12 Signos"** — ele chama automaticamente as aprovações dos 12 signos e dispara `fundVaultsBatch` numa única sequência guiada (você só clica em Confirmar na Trust Wallet!).

### Forma Manual no Remix (`fundVaultsBatch`)
Após aprovar `900000000000000000000000000` em cada um dos 12 tokens para o `SignoMultiVault`:
- **`_tokens`**:
  ```json
  ["0x55129255949DCad1672A02DD3Ed47a3576f77AA4","0x1148571D4d9558112FF8C5f34C0e619c25D8C6C3","0x182444254F64a566ebb906B349AF5a348023504f","0xE76987a5895844CDb35d43dC2BB390250AeBA5BF","0x7a72aBf7802496B014fe75eF06CE8bb7a750A611","0x9b07997544Ba11aE3efd3fDdFdEe39A2E821987f","0x9084C2d17aaA9285782DFC0d21F8b46b615200D2","0x6D08bf761B5E174F6dED47B6491471d7F7308964","0x3E3dC0383f0503F8A5c88aEb0CA3F23F6e787C77","0x945CAE8fDeE48B6112E917De30153243e4Da3F3c","0x8A03f5E82fcea763cd7E0D8Aeb781B77dD8C5A01","0x26c2c9fE8273D4BadCAC2882Dd8a2B60FF7Bd05d"]
  ```
- **`_amounts`** *(900.000.000 de cada signo com 18 decimais)*:
  ```json
  ["900000000000000000000000000","900000000000000000000000000","900000000000000000000000000","900000000000000000000000000","900000000000000000000000000","900000000000000000000000000","900000000000000000000000000","900000000000000000000000000","900000000000000000000000000","900000000000000000000000000","900000000000000000000000000","900000000000000000000000000"]
  ```
