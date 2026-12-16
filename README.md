# SignoSwap

DEX dos 12 signos na rede Polygon — fork do Uniswap V2 + frontend próprio com MetaMask.

- **Contratos**: `contracts/` (Uniswap V2 core + periphery oficiais, sem modificações de lógica; apenas os imports foram apontados para caminhos locais)
- **Site**: `public/` (`index.html`, `app.js`, `config.js`)
- **Hospedagem**: Firebase Hosting

---

## 1. Visão geral

| Componente | O que faz | Onde está |
|---|---|---|
| `UniswapV2Factory` | Cria e registra pares de liquidez | `contracts/v2-core/` |
| `UniswapV2Router02` | Executa swaps e gestão de liquidez | `contracts/v2-periphery/` |
| `SignoTokenFactory` | Cria os 12 tokens dos signos (1 bilhão de cada) | `contracts/SignoTokenFactory.sol` |
| Frontend | Troca, cotação ao vivo, preço/impacto e adicionar/remover liquidez | `public/` |

Rede de teste (Amoy): chainId `80002`, explorer `https://amoy.polygonscan.com`, WMATIC `0x360ad4f9a9A8EFe9A8DCB5f461c4Cc1047E1Dcf9`.

Rede principal (Polygon): chainId `137`, explorer `https://polygonscan.com`, WMATIC/WPOL `0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270`.

---

## 2. Antes de começar

1. MetaMask instalada no navegador, com POL para gas (na Amoy dá para pegar de graça no faucet).
2. Os 12 tokens dos signos já existem na sua carteira na Polygon mainnet — você só vai precisar **copiar os endereços** deles (MetaMask → token → "Ver no Polygonscan" → endereço do contrato).

### Faucet (só para a Amoy)

- https://faucet.polygon.technology/ (escolha "Polygon Amoy" e cole seu endereço)
- Alternativa: https://www.alchemy.com/faucets/polygon-amoy

---

## 3. Deploy dos contratos no Remix

Abra https://remix.ethereum.org.

### 3.1 Enviar os contratos para o Remix

No **File Explorer** (canto esquerdo), use **Upload folder** e envie a pasta `contracts/` deste projeto (arraste a pasta inteira, mantendo a estrutura `v2-core/` e `v2-periphery/`).

No painel **Solidity Compiler**, **desative** o "Auto compile" e ative o **Optimizer** (runs `200`).

No painel **Deploy & Run Transactions**, escolha o ambiente **Injected Provider - MetaMask** e confirme que a MetaMask está na rede certa (Amoy para testar).

### 3.2 Deploy do Factory (compilador 0.5.16)

1. Selecione o compilador **0.5.16**.
2. Abra `v2-core/contracts/UniswapV2Factory.sol` e clique em **Compile**.
3. Em **Deploy**, selecione `UniswapV2Factory` e informe no construtor:
   - `_feeToSetter`: o seu endereço (carteira MetaMask).
4. Clique em **Deploy** → confirme na MetaMask → **copie o endereço do Factory**.

### 3.3 Deploy do Router (compilador 0.6.6)

1. Selecione o compilador **0.6.6**.
2. Abra `v2-periphery/contracts/UniswapV2Router02.sol` e clique em **Compile**.
3. Em **Deploy**, selecione `UniswapV2Router02` e informe:
   - `_factory`: o endereço do Factory que você copiou;
   - `_WETH`: o WMATIC da rede:
     - Amoy: `0x360ad4f9a9A8EFe9A8DCB5f461c4Cc1047E1Dcf9`
     - Polygon: `0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270`
4. **Deploy** → copie o endereço do **Router**.

### 3.4 Tokens (somente na Amoy)

Na mainnet você já tem os 12 tokens — pule esta etapa lá.

1. Selecione o compilador **0.8.24**.
2. Abra `contracts/SignoTokenFactory.sol`, compile e faça **Deploy** (sem argumentos).
3. Abra o contrato deployado no painel **Deployed Contracts**, clique em **deployAll** e confirme na MetaMask.
4. Copie o resultado (12 endereços, na ordem: Áries, Touro, Gêmeos, Câncer, Leão, Virgem, Libra, Escorpião, Sagitário, Capricórnio, Aquário, Peixes).

---

## 4. Configurar o site (`public/config.js`)

```js
active: "amoy",          // troque para "polygon" quando for a vez da mainnet
...
amoy: {
  router: "0x...",       // endereço do Router deployado
  factory: "0x...",      // endereço do Factory deployado
  tokens: { aries: "0x...", touro: "0x...", /* ... */ }
},
polygon: {
  router: "0x...",
  factory: "0x...",
  tokens: { aries: "0x...", /* seus tokens reais aqui */ }
}
```

Os nomes/símbolos exibidos vêm do array `signos` — ajuste o `symbol` se os seus tokens tiverem símbolos diferentes (ex.: `SARI`).

---

## 5. Semear liquidez (obrigatório para trocar)

Preço lá fora, liquidez aqui: sem par com POL, o swap não existe.

1. Rode o site local: `npm run serve` e abra `http://localhost:8080` (ou publique direto pelo Firebase).
2. Conecte a carteira (ela pede para mudar/adicionar a rede, se preciso).
3. Aba **Liquidez** → escolha o signo → informe as duas quantidades.
4. O **primeiro** depósito define o preço: ex. `10.000 SARI + 10 POL` ⇒ 1 POL = 1.000 SARI.
5. Confirme a aprovação e depois o depósito na MetaMask.

Repita para cada signo que quiser negociável. O ideal depois é uma pessoa/time cuidar da liquidez — quando qualquer um adiciona, o preço se move conforme a fórmula x·y=k.

## 6. Testar uma troca

Aba **Trocar** → De: POL / Para: Áries → valor pequeno (ex.: 0,1) → **Trocar**. A primeira troca pede aprovação do token só quando você troca token → POL; POL → token vai direto.

---

## 7. Publicar no Firebase Hosting

```powershell
npm i -g firebase-tools
firebase login
cd C:\Users\Armeiro\Documents\signoswap
firebase use signoswap-a7020
firebase deploy --only hosting
```

> O `.firebaserc` aponta para o projeto `signoswap-a7020` (`https://signoswap-a7020.web.app/`). Rode `firebase projects:list` se precisar trocar de projeto (`firebase use <projeto>`).

---

## 8. Ir para a mainnet

1. Repita o deploy do **Factory** e do **Router** na Polygon (compiladores 0.5.16 e 0.6.6, WMATIC da mainnet). Não precisa recriar os tokens.
2. Cole os endereços no bloco `polygon` do `config.js` e coloque os endereços reais dos seus 12 tokens.
3. Mude `active: "polygon"`, publique de novo (`firebase deploy --only hosting`).
4. Seja a primeira liquidez, com valores pequenos, e teste uma troca de 0,1 POL antes de qualquer coisa maior.

Custo estimado de gas na Polygon para o deploy da DEX (Factory + Router): **~0,3 POL** com gas a ~30 gwei, mais o POL que você colocar de liquidez. (Confira o custo no próprio Remix/MetaMask antes de confirmar.)

---

## 9. Segurança e avisos

- **Nunca** compartilhe frase-semente/chave privada — nem comigo, nem com "suporte", nem em arquivo no Desktop. Se uma seed vazou, crie carteira nova e mova os fundos.
- Os contratos do Uniswap V2 são usados há anos e foram auditados, mas **o seu deploy não tem auditoria** e o frontend é caseiro: trate como experimento e comece com valores pequenos.
- `feeToSetter` controla a taxa de protocolo: mantenha na sua carteira (ou renuncie depois, se quiser).
- Slippage padrão do site: 1%. Em pools com pouca liquidez, use 2% e valores pequenos.
- O botão MAX reserva 0,05 POL para gas quando a moeda de origem é POL.

---

## Estrutura do repositório

```
contracts/
  v2-core/         # Factory, Pair, ERC20 (Uniswap V2, solc 0.5.16)
  v2-periphery/    # Router02 (Uniswap V2, solc 0.6.6)
  SignoToken.sol   # ERC-20 de oferta fixa (solc 0.8.24)
  SignoTokenFactory.sol
public/
  index.html       # interface (tema cósmico)
  app.js           # carteira, cotação, swap, liquidez
  config.js        # ← endereços deployados (edite aqui)
firebase.json      # hosting
```
