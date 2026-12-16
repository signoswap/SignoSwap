# Guia de Deploy do SignoFarm (Staking / Farm de SING)

O contrato [SignoFarm.sol](SignoFarm.sol) permite recompensar provedores de liquidez (LP tokens) e detentores de `SING` na Polygon **sem precisar dar permissão `mint()`** ao contrato — você financia exatamente a quantidade de `SING` que deseja distribuir em cada temporada.

---

## 1. Deploy no Remix (Polygon Mainnet)

1. Abra https://remix.ethereum.org e envie `contracts/SignoFarm.sol`.
2. Em **Solidity Compiler**:
   * Versão: **`0.8.24`**
   * **Optimizer:** ativado (`runs: 200`)
   * Clique em **Compile SignoFarm.sol**.
3. Em **Deploy & Run Transactions**:
   * Ambiente: **Injected Provider - MetaMask** (conectado na **Polygon Mainnet** com a carteira administradora).
   * Construtor `_rewardToken`: cole o endereço oficial do **SING**:
     `0xC127c34e3b974eb58998Ad3E50377b07417d7afD`
   * Clique em **Deploy**, confirme na MetaMask e **copie o endereço do SignoFarm deployado**.

---

## 2. Adicionar Pools no Farm

Você pode cadastrar cada pool usando `addPool(_stakeToken, _allocPoint)` ou várias de uma vez com `addPoolsBatch`:

* **Para staking simples de `SING`:** use o endereço do token `SING` (`0xC127c34e3b974eb58998Ad3E50377b07417d7afD`).
* **Para farming de liquidez (LP):** use o **endereço do contrato do Pair (UNI-V2 LP)** obtido no `UniswapV2Factory.getPair(tokenA, WPOL)`.
  * Exemplo: `ARIES/POL LP` = `0x28694EE80Ca61481F59320923679f89Fc11ECE54`
* **Sugestão de pesos (`allocPoint`):**
  * `SING / POL LP` → `400` (4x peso)
  * `USDC / POL LP` ou `USDT / POL LP` → `300` (3x peso)
  * `SING` (single stake) → `100` (1x peso)
  * Pools dos signos (`ARIES/POL LP`, etc.) → `100` cada

---

## 3. Financiar recompensas em SING (`fundRewards`)

1. No contrato do token **`SING`** (`0xC127c34e3b974eb58998Ad3E50377b07417d7afD`), chame `approve(ENDERECO_DO_SIGNOFARM, QUANTIDADE_EM_WEI)`:
   * Ex.: para `1.000.000 SING` → `1000000000000000000000000` (1 milhão + 18 zeros).
2. No **`SignoFarm`**, chame `fundRewards(_amount, _durationSeconds)`:
   * `_amount`: `1000000000000000000000000` (1.000.000 SING)
   * `_durationSeconds`: `7776000` (90 dias = `90 * 86400` segundos) ou `2592000` (30 dias).
3. A emissão começa imediatamente e para automaticamente ao fim do prazo.

---

## 4. Ativar a aba Farm no site (`public/config.js`)

Cole o endereço do `SignoFarm` em `networks.polygon.farm` no arquivo `public/config.js`:

```js
farm: "0xSEU_ENDERECO_DO_SIGNOFARM",
```

Depois faça commit, push e `firebase deploy --only hosting` no Cloud Shell — a aba **Farm** passa a mostrar todas as pools, APR anualizado ao vivo, depósito/saque de LP e botão **Colher SING** automaticamente!
