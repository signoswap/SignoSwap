# 🦙 Guia Oficial — Listar SignoSwap na DeFiLlama (100% Gratuito)

A DeFiLlama lista protocolos DeFi gratuitamente via **Pull Request (PR)** no repositório oficial:
👉 https://github.com/DefiLlama/DefiLlama-Adapters

---

## 1️⃣ Arquivo pronto do adaptador (`projects/signoswap/index.js`)

O arquivo já está pronto em [`defillama/projects/signoswap/index.js`](./projects/signoswap/index.js):

```js
const { getUniTVL } = require('../helper/unknownTokens');

module.exports = {
  misrepresentedTokens: true,
  methodology:
    'Counts the liquidity locked across all Uniswap V2 pairs created by the SignoSwap Factory on Polygon PoS.',
  polygon: {
    tvl: getUniTVL({
      factory: '0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE',
      useDefaultCoreAssets: true,
    }),
  },
};
```

> **Por que funciona mesmo antes do CoinGecko?**
> O `getUniTVL` com `useDefaultCoreAssets: true` lê automaticamente todos os pares criados pela nossa Factory (`0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE`) na Polygon e calcula o TVL real usando o lado em **WPOL** (que já tem preço oficial na DeFiLlama)!

---

## 2️⃣ Como enviar o Pull Request em 3 minutos (pelo navegador, sem terminal!)

1. Logado na sua conta GitHub (`signoswap`), abra:
   👉 https://github.com/DefiLlama/DefiLlama-Adapters
2. Clique em **Fork** (canto superior direito) → **Create fork**.
3. No seu fork (`github.com/signoswap/DefiLlama-Adapters`), clique em **Add file** → **Create new file**.
4. No nome do arquivo, digite exatamente:
   ```text
   projects/signoswap/index.js
   ```
5. Cole o código acima e clique em **Commit changes…** → **Commit changes**.
6. Vai aparecer a barra amarela **Contribute** → clique em **Open pull request**.
7. **Título do PR:**
   ```text
   Add SignoSwap DEX (Polygon)
   ```
8. **Descrição do PR (copie e cole):**

```markdown
**NOTE**

#### Please enable "Allow edits by maintainers" while putting up the PR.

---

##### Name (to be shown on DefiLlama):
SignoSwap

##### Twitter Link:
https://x.com/SignoSwap

##### List of audit links if any:
All 20/20 smart contracts verified on Sourcify & open-source on GitHub: https://github.com/signoswap/SignoSwap

##### Website Link:
https://signoswap.com.br

##### Logo (High resolution, will be shown with rounded borders):
https://signoswap.com.br/icon-512.png

##### Current TVL:
~$204 USD (3,619+ POL across 13 active Uniswap V2 pairs on Polygon PoS; growing continuously toward Dec 25, 2026 official launch)

##### Treasury Addresses (if the protocol has treasury):
- SignoTreasuryVault (9B SING / 90% locked): `0x122276979c0752f37a3731d4f445c1a1effa9037`
- SignoMultiVault (10.8B 12 Zodiac tokens / 90% locked): `0xBD912F5c66ce70f68790340dA0CA69740371deE2`

##### Chain:
Polygon

##### Coingecko ID (so your TVL can appear on Coingecko, leave empty if not listed):
(not listed yet)

##### Coinmarketcap ID (so your TVL can appear on Coinmarketcap, leave empty if not listed):
(not listed yet)

##### Short Description (to be shown on DefiLlama):
100% non-custodial Uniswap V2 DEX on Polygon PoS featuring all 12 zodiac tokens, deflationary native SING token, zero-fee LP farming, 90% vault-locked reserves, and 50% SING-burning ERC-1155 NFTs.

##### Token address and ticker if any:
polygon:0xC127c34e3b974eb58998Ad3E50377b07417d7afD (SING)

##### Category (full list at https://defillama.com/categories):
Dexs

##### Oracle Provider(s):
Chainlink (POL/USD price feed in frontend)

##### Implementation Details:
Uniswap V2 Factory (`0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE`) and Router02 (`0xae47BB3bc94c0Bd166B3a7E2e22d20C0EF3D9351`) on Polygon PoS, plus SignoFarm (`0x041f1dB92359d91eAB5eC028301AEeeFf31e1Ed0`), SignoZodiacNFT (`0x18cED74dc2D60F47C662889B8dB99E29a424DFfe`), and SignoLocker (`0x6B47F469F031C5c5F2626CFC5EE24a89B88B3555`).

##### ForkedFrom (Does your project originate from another project):
Uniswap V2

##### Methodology (what is being counted as tvl, how is tvl being calculated):
Counts the liquidity locked across all Uniswap V2 pairs created by the SignoSwap Factory on Polygon PoS using `getUniTVL` with default Polygon core assets.
```

> 💡 **Dica de timing:** A DeFiLlama costuma priorizar/aprovar protocolos com pelo menos **~US$ 1.000+ de TVL** (às vezes aprova abaixo disso se tudo estiver limpo e verificado, mas quanto maior o TVL após o lançamento de 25/12, mais rápida a aprovação!). Você pode deixar esse PR pronto ou abrir agora mesmo e ir crescendo o TVL!
