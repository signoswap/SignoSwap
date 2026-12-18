# Guia de Deploy — SignoZodiacNFT (Coleção Oficial ERC-1155 com Queima de 50% em SING)

Coleção oficial de **13 NFTs na Polygon** (`ID 0 = Guardião SING Lendário (50 un.)` + `IDs 1..12 = os 12 Signos do Zodíaco (100 un. cada)`), compatível com **OpenSea**, **Magic Eden**, **MetaMask** e **Trust Wallet** (ERC-1155 + EIP-2981 Royalties 5%).

## Como funciona o Mint Deflacionário
- **ID 0 (`✦ Guardião SING` — Lendário, máx. 50):** `50.000 SING`
- **IDs 1..12 (`12 Signos` — Épicos, máx. 100 cada):** `10.000 SING`
- **A cada mint público:**
  - **50% dos `$SING`** são **QUEIMADOS na hora** via `SING.burn()` (reduz `totalSupply()` real na Polygon!).
  - **50% dos `$SING`** vão para o Tesouro (`0x43B7…a82B`) para financiar futuras temporadas do Farm e liquidez.
- *(Preços, limite de unidades e % de queima podem ser ajustados pelo owner via `setTokenConfig` e `setGlobalConfig`!)*

---

## Passo 1 — Deploy no Remix (~0,8 POL)
1. Abra https://remix.ethereum.org/, crie `SignoZodiacNFT.sol` e cole o código de [contracts/SignoZodiacNFT.sol](SignoZodiacNFT.sol).
2. Compile em **Solidity `0.8.24`** (ou `0.8.30`, `EVM = shanghai`, `optimize = 200`).
3. Em **Deploy** (Polygon Mainnet, carteira `0x43B7…a82B`), preencha os **3 campos**:
   - **`_singToken`**:
     ```text
     0xC127c34e3b974eb58998Ad3E50377b07417d7afD
     ```
   - **`_treasury`**:
     ```text
     0x43B7C63e457Aac6f644a14ECdaafAfEe72AEa82B
     ```
   - **`_baseURI`** *(com a barra `/` no final! Depois quando `signoswap.com.br` ficar ativo, você pode atualizar em 1 clique via `setBaseURI`)*:
     ```text
     https://signoswap-a7020.web.app/nft/metadata/
     ```
4. Clique em **Deploy** *(deixe Verify ligado; se abrir popup de gas na Trust Extension, clique em **`Send Transaction`**)* e confirme na carteira!

---

## Passo 2 — Ativar Mint ao Vivo na Galeria `/nfts.html`
Envie o endereço do contrato `SignoZodiacNFT` aqui no chat (ou cole em `public/config.js` → `networks.polygon.nft`) — na mesma hora a galeria em `/nfts.html` acende os contadores reais de mintados, total de `$SING` queimados 🔥 e o botão **"✦ Cunhar NFT com SING"**!
