/* global ethers */
(function () {
  "use strict";

  const CFG = window.SIGNOSWAP_CONFIG;
  const NET = CFG.networks[CFG.active];

  const ERC20_ABI = [
    "function name() view returns (string)",
    "function symbol() view returns (string)",
    "function decimals() view returns (uint8)",
    "function totalSupply() view returns (uint256)",
    "function balanceOf(address) view returns (uint256)",
    "function allowance(address,address) view returns (uint256)",
    "function approve(address,uint256) returns (bool)"
  ];

  const FACTORY_ABI = [
    "function getPair(address,address) view returns (address)"
  ];

  const PAIR_ABI = [
    "function token0() view returns (address)",
    "function token1() view returns (address)",
    "function getReserves() view returns (uint112,uint112,uint32)",
    "function totalSupply() view returns (uint256)",
    "function balanceOf(address) view returns (uint256)",
    "function allowance(address,address) view returns (uint256)",
    "function approve(address,uint256) returns (bool)",
    "event Swap(address indexed sender, uint amount0In, uint amount1In, uint amount0Out, uint amount1Out, address indexed to)",
    "event Mint(address indexed sender, uint amount0, uint amount1)",
    "event Burn(address indexed sender, uint amount0, uint amount1, address indexed to)"
  ];

  const ROUTER_ABI = [
    "function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)",
    "function getAmountsIn(uint256 amountOut, address[] path) view returns (uint256[] amounts)",
    "function swapExactETHForTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable returns (uint256[] amounts)",
    "function swapExactETHForTokensSupportingFeeOnTransferTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable",
    "function swapETHForExactTokens(uint256 amountOut, address[] path, address to, uint256 deadline) payable returns (uint256[] amounts)",
    "function swapExactTokensForETH(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
    "function swapExactTokensForETHSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline)",
    "function swapTokensForExactETH(uint256 amountOut, uint256 amountInMax, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
    "function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
    "function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline)",
    "function swapTokensForExactTokens(uint256 amountOut, uint256 amountInMax, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
    "function addLiquidity(address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, address to, uint256 deadline) returns (uint256 amountA, uint256 amountB, uint256 liquidity)",
    "function addLiquidityETH(address token, uint256 amountTokenDesired, uint256 amountTokenMin, uint256 amountETHMin, address to, uint256 deadline) payable returns (uint256 amountToken, uint256 amountETH, uint256 liquidity)",
    "function removeLiquidity(address tokenA, address tokenB, uint256 liquidity, uint256 amountAMin, uint256 amountBMin, address to, uint256 deadline) returns (uint256 amountA, uint256 amountB)",
    "function removeLiquidityETH(address token, uint256 liquidity, uint256 amountTokenMin, uint256 amountETHMin, address to, uint256 deadline) returns (uint256 amountToken, uint256 amountETH)",
    "function removeLiquidityETHSupportingFeeOnTransferTokens(address token, uint256 liquidity, uint256 amountTokenMin, uint256 amountETHMin, address to, uint256 deadline) returns (uint256 amountETH)"
  ];

  const AGGREGATOR_ABI = [
    "function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)",
    "function decimals() view returns (uint8)"
  ];

  const MULTICALL3_ABI = [
    "function aggregate3(tuple(address target, bool allowFailure, bytes callData)[] calls) view returns (tuple(bool success, bytes returnData)[])"
  ];

  const FARM_ABI = [
    "function rewardToken() view returns (address)",
    "function rewardPerSecond() view returns (uint256)",
    "function rewardEndTime() view returns (uint256)",
    "function totalAllocPoint() view returns (uint256)",
    "function rewardReserve() view returns (uint256)",
    "function poolLength() view returns (uint256)",
    "function poolInfo(uint256) view returns (address stakeToken, uint256 allocPoint, uint256 lastRewardTime, uint256 accRewardPerShare, uint256 totalStaked)",
    "function userInfo(uint256, address) view returns (uint256 amount, uint256 rewardDebt)",
    "function pendingReward(uint256, address) view returns (uint256)",
    "function deposit(uint256, uint256)",
    "function withdraw(uint256, uint256)",
    "function harvest(uint256)",
    "function emergencyWithdraw(uint256)",
    "function fundRewards(uint256, uint256)",
    "function setPoolAllocPoint(uint256, uint256)"
  ];

  const LOCKER_ABI = [
    "function lock(address _token, address _beneficiary, uint256 _amount, uint64 _unlockTime, string _note) returns (uint256)"
  ];

  const SWAP_TOPIC = ethers.id("Swap(address,uint256,uint256,uint256,uint256,address)");
  const MINT_TOPIC = ethers.id("Mint(address,uint256,uint256)");
  const BURN_TOPIC = ethers.id("Burn(address,uint256,uint256,address)");
  const LOG_SPAN = 10000;

  const NATIVE = { key: "pol", nome: "POL", symbol: "POL", emoji: "◈", native: true };
  const HISTORY_KEY = "signoswap_history_v1";
  const WALLET_PREF_KEY = "signoswap_wallet_rdns_v1";
  const LANG_KEY = "signoswap_lang_v1";
  const CUSTOM_TOKENS_KEY = `signoswap_custom_tokens_v1_${CFG.active}`;

  const ZODIAC_ELEMENTS = {
    aries: "fire", leao: "fire", sagitario: "fire",
    touro: "earth", virgem: "earth", capricornio: "earth",
    gemeos: "air", libra: "air", aquario: "air",
    cancer: "water", escorpiao: "water", peixes: "water"
  };

  const ELEMENT_META = {
    fire: { emoji: "🔥", key: "elemFire" },
    earth: { emoji: "🌍", key: "elemEarth" },
    air: { emoji: "💨", key: "elemAir" },
    water: { emoji: "💧", key: "elemWater" }
  };

  const SIGNOS_EN = {
    usdc: { nome: "USD Coin", desc: "USDC is Circle's official native digital dollar on Polygon (1:1 USD backed)." },
    usdt: { nome: "Tether USD", desc: "USDT is Tether's official USD stablecoin on Polygon (1:1 USD backed)." },
    weth: { nome: "Ethereum", desc: "WETH is official Wrapped Ether (Ethereum) on the Polygon network." },
    wbtc: { nome: "Bitcoin", desc: "WBTC is official Wrapped Bitcoin on the Polygon network." },
    aries: { nome: "Aries", desc: "Aries is bold, energetic, and fearless — a natural pioneer ready for every challenge." },
    touro: { nome: "Taurus", desc: "Taurus is steady, loyal, and determined, valuing security and lasting foundations." },
    gemeos: { nome: "Gemini", desc: "Gemini is curious, expressive, and agile, always adapting with a sharp mind." },
    cancer: { nome: "Cancer", desc: "Cancer is intuitive, protective, and deeply connected to trust and community." },
    leao: { nome: "Leo", desc: "Leo is confident, creative, and charismatic, born to shine at the center." },
    virgem: { nome: "Virgo", desc: "Virgo is analytical, precise, and detail-driven, constantly refining perfection." },
    libra: { nome: "Libra", desc: "Libra is diplomatic, balanced, and harmonious, seeking equilibrium in every trade." },
    escorpiao: { nome: "Scorpio", desc: "Scorpio is intense, strategic, and relentless, powered by deep inner strength." },
    sagitario: { nome: "Sagittarius", desc: "Sagittarius is adventurous, optimistic, and visionary, always exploring new horizons." },
    capricornio: { nome: "Capricorn", desc: "Capricorn is disciplined, ambitious, and resilient, focused on long-term mastery." },
    aquario: { nome: "Aquarius", desc: "Aquarius is innovative, independent, and forward-thinking, building the future." },
    peixes: { nome: "Pisces", desc: "Pisces is imaginative, empathetic, and fluid, flowing effortlessly with the cosmos." },
    sing: { nome: "SignoSwap", desc: "SING is the native token of SignoSwap — powering this zodiac DEX on Polygon." }
  };

  const I18N = {
    pt: {
      connectWallet: "Conectar carteira",
      wrongNet: "rede errada",
      tabSwap: "Trocar",
      tabLiq: "Liquidez",
      tabPools: "Pools",
      tabFarm: "Farm",
      tabPortfolio: "Portfólio",
      descFarm: "Deposite seus LP tokens ou SING no SignoFarm para ganhar recompensas em SING além das taxas de 0,30% da pool.",
      farmTitle: "Farm de SING",
      farmSubDefault: "Deposite LP tokens ou SING para ganhar recompensas.",
      farmNotDeployedTitle: "Farm de SING — Pronto para ativação",
      farmNotDeployedBody: "O contrato auditável SignoFarm.sol já está pronto no repositório (pré-financiado em SING, taxa 0% e emissão automática por segundo).\n\nComo funciona:\n1. Adicione liquidez em qualquer par (ex.: SING/POL, ARIES/POL, USDC/POL) para receber LP tokens.\n2. Deposite seus LP tokens no Farm para ganhar recompensas em SING + 0,30% das taxas de swap.\n\nAdministrador: faça o deploy de contracts/SignoFarm.sol no Remix (guia em contracts/FARM_DEPLOY.md) e cole o endereço em config.js → farm.",
      farmEligibleHead: "Pools elegíveis para liquidez (LP)",
      farmGetLp: "Obter LP",
      farmDeposit: "Depositar",
      farmWithdraw: "Sacar",
      farmHarvest: "Colher SING",
      farmStaked: "Em stake",
      farmWalletLp: "LP na carteira",
      farmPending: "Recompensa pendente",
      farmEndsIn: "Temporada: {days}d restantes",
      farmEnded: "Temporada encerrada",
      farmPerDay: "{val} SING/dia",
      farmNoPools: "Nenhuma pool cadastrada no contrato SignoFarm ainda.",
      lblFrom: "De:",
      lblTo: "Para:",
      phAmountIn: "Valor a enviar...",
      phAmountOut: "Valor a receber (opcional)...",
      balance: "Saldo",
      lblSlippage: "Slippage:",
      phCustomSlip: "Outro %",
      lblExactApprove: "Aprovar apenas o valor exato da operação (mais seguro)",
      quoteDefault: "Informe um valor acima ou abaixo para ver a cotação ao vivo.",
      quoteLoading: "Buscando cotação na Polygon…",
      quoteInvalid: "Valor inválido.",
      quoteGtZero: "Informe um valor maior que zero.",
      quoteNoLiq: "Sem liquidez para este par. Adicione liquidez primeiro.",
      quoteTooBig: "Valor maior do que a liquidez disponível na pool.",
      lblLpFee: "Taxa LP:",
      lblGasEst: "Gas est.:",
      btnSwap: "Trocar",
      btnSwapExactOut: "Trocar (saída exata)",
      btnNoLiq: "Sem liquidez suficiente",
      btnInsufficient: "Saldo insuficiente de {sym}",
      btnNoCfg: "Contratos não configurados",
      modeExactIn: "envio exato",
      modeExactOut: "saída exata",
      modeEst: "≈ estimado",
      hops: "{n} saltos",
      directPair: " (par direto)",
      viaToken: " (rota via {sym})",
      grpMajors: "Moedas Principais",
      grpSignos: "Tokens dos Signos",
      grpCustom: "Tokens Importados",
      btnImportShort: "+ Importar token",
      btnImportFooter: "➕ Importar token",
      lblFeeOnTransfer: "Suporte a tokens com taxa na transferência (Fee-on-Transfer)",
      importModalTitle: "➕ Importar Token ERC-20",
      importWarnNote: "⚠ Qualquer pessoa pode criar um token na rede Polygon. Verifique sempre o endereço no Polygonscan antes de importar ou negociar.",
      phImportAddr: "0x... endereço do contrato na Polygon",
      btnLookup: "Buscar",
      btnImportConfirm: "Importar token",
      customTokensHead: "Tokens importados ({n})",
      importInvalidAddr: "Endereço inválido. Cole um contrato 0x... válido da Polygon.",
      importAlreadyListed: "Este token já está listado na SignoSwap ({sym}).",
      importLookingUp: "Consultando contrato ERC-20 na Polygon…",
      importNotErc20: "Não foi possível ler este endereço como token ERC-20 na Polygon.",
      importSuccess: "Token {sym} importado com sucesso!",
      importRemoved: "Token {sym} removido da lista.",
      contractsMajorsHead: "Moedas Principais ({n})",
      qtyOf: "Quantidade de {sym}:",
      lblLiqTokenA: "Token A:",
      lblLiqTokenB: "Token B:",
      liqAddHint: "Cria (ou reforça) qualquer par (com POL ou ERC-20/ERC-20). Dica: semeie pools hub (USDC/POL, USDT/POL, WETH/POL, WBTC/POL) para conectar todos os signos via multi-hop!",
      poolLoadingPair: "Carregando reservas de {a}/{b}…",
      poolNoLiqPair: "Par {a}/{b} ainda sem liquidez.\nO primeiro depósito definirá o preço inicial.",
      poolAutoPropPair: "Proporção calculada automaticamente pelas reservas atuais da pool {a}/{b}.",
      poolInitPricePair: "Preço inicial: 1 {b} = {price} {a}",
      poolCurPricePair: "Preço atual: 1 {b} = {price} {a}",
      poolMyPosPair: "Sua posição: {pct}% (≈ {amtA} {a} + {amtB} {b})",
      remEstPair: "Você receberá ≈ {amtA} {a} + {amtB} {b}{usd}",
      remMinPair: "Mínimo ({slip}% slippage): {amtA} {a} + {amtB} {b}",
      minRecv: "mínimo {val} ({slip}% slippage)",
      maxSent: "máx. enviado {val} ({slip}% slippage)",
      costApprox: "Custo ≈ {val} {sym}{usd}{via}",
      impactOk: "Impacto no preço: {pi}",
      impactWarn: "⚠ Impacto no preço elevado: {pi}",
      impactDanger: "⚠ Impacto no preço muito alto: {pi}",
      slipHigh: "⚠ Slippage alto ({pct}%): sua troca pode sofrer front-running.",
      subAdd: "Adicionar",
      subRemove: "Remover",
      lblLiqToken: "Token (par com POL):",
      lblLiqTokAmt: "Quantidade de tokens:",
      lblLiqPolAmt: "Quantidade de POL:",
      btnAddLiq: "Adicionar liquidez",
      lblRemovePct: "Porcentagem a remover:",
      btnRemoveLiq: "Remover liquidez",
      liqRemoveHint: "Queima seus LP tokens e devolve os tokens + POL direto para sua carteira.",
      btnRefresh: "↻ Atualizar",
      phPoolSearch: "Filtrar signo (ex.: Áries, SING)...",
      lblOnlyMyPools: "Só minhas",
      actLocalTab: "Minhas trocas",
      actLiveTab: "Ao vivo na DEX",
      historyEmpty: "Histórico de swaps aparecerá aqui...",
      allPairs: "Todos os pares",
      olderBlocks: "+10k blocos",
      liveScanning: "Buscando eventos na Polygon…",
      liveRange: "Blocos #{from}–#{to} ({count} eventos)",
      liveEmpty: "Nenhuma troca ou liquidez nos blocos #{from}–#{to}. Clique em \"+10k blocos\" para buscar mais atrás.",
      liveError: "Não foi possível ler os logs on-chain agora. Tente novamente.",
      viewTx: "ver",
      footer1: "SignoSwap é uma DEX na rede Polygon baseada no Uniswap V2.",
      footer2: "Use por sua conta e risco — confira sempre valores, slippage e impacto no preço.",
      btnContracts: "🛡️ Contratos oficiais",
      btnNfts: "🎴 NFTs",
      btnAbout: "📖 Sobre & Tokenomics",
      btnTokenList: "📋 Token List",
      btnPrivacy: "📄 Privacidade",
      btnInstall: "📲 Instalar SignoSwap como App",
      walletModalTitle: "Escolha sua carteira",
      contractsModalTitle: "🛡️ Contratos Oficiais & Transparência",
      contractsNote: "Todos os contratos da SignoSwap seguem o padrão imutável Uniswap V2 na rede {net} (Chain ID {cid}), taxa LP fixa de 0,30% e aprovação exata por padrão.",
      contractsCoreHead: "Contratos Core & Infraestrutura",
      contractsTokensHead: "Tokens Oficiais ({n})",
      descPol: "POL é o combustível da rede Polygon — usado aqui como moeda de troca.",
      descPools: "Acompanhe preços em POL/USD, liquidez total e importe os tokens dos signos na sua carteira em 1 clique.",
      descPortfolio: "Veja seu patrimônio consolidado em POL, tokens dos signos e posições de liquidez LP.",
      poolLoading: "Carregando reservas de {sym}/POL…",
      poolNoLiq: "Par {sym}/POL ainda sem liquidez.\nO primeiro depósito definirá o preço inicial.",
      poolAutoProp: "Proporção calculada automaticamente pelas reservas atuais da pool {sym}/POL.",
      poolFirstHint: "O primeiro depósito define o preço inicial do par.",
      poolInitPrice: "Preço inicial: 1 POL = {price} {sym}",
      poolCurPrice: "Preço atual: 1 POL = {price} {sym}",
      poolMyPos: "Sua posição: {pct}% (≈ {tok} {sym} + {pol} POL)",
      poolNoLp: "Sua posição: 0 LP neste par.",
      remConnect: "Conecte a carteira para ver e remover sua liquidez.",
      remWrongNet: "Troque para a rede {net} para gerenciar sua liquidez.",
      remNoLp: "Você não possui LP tokens neste par.",
      remEst: "Você receberá ≈ {tok} {sym} + {pol} POL{usd}",
      remMin: "Mínimo ({slip}% slippage): {tok} {sym} + {pol} POL",
      tvlTotal: "TVL Total: {pol} POL{usd}",
      poolsActive: "{a}/{n} pools ativas",
      noPoolsMatch: "Nenhuma pool encontrada com esse filtro.",
      connectToFilter: "Conecte sua carteira para filtrar suas pools e saldos.",
      noLiqShort: "Sem liquidez",
      reserves: "Reservas",
      inWallet: "Na carteira",
      yourLp: "Sua LP",
      btnTrade: "Trocar",
      btnLiq: "Liquidez",
      btnSellPol: "Vender p/ POL",
      btnAddLiqShort: "+ Adicionar",
      btnTradePol: "Trocar POL",
      portTitle: "Patrimônio na SignoSwap",
      portConnectSub: "Conecte sua carteira para ver todos os seus signos e posições LP.",
      portNoneConnected: "Nenhuma carteira conectada no momento.",
      portWrongNetTitle: "Rede incorreta",
      portWrongNetSub: "Troque para a rede {net} para consultar seus saldos.",
      portSwitchBtn: "Trocar para {net}",
      portTotal: "Total: {pol} POL{usd}",
      portBreakdown: "Carteira: {w} POL · Liquidez LP: {l} POL",
      portEmpty: "Você ainda não possui saldos de POL, signos ou posições de liquidez nesta carteira.",
      portWalletHead: "Saldos na carteira ({n})",
      portLpHead: "Minhas posições LP ({n})",
      portUnderlying: "Subjacente",
      nativeCoin: "Moeda nativa",
      walletDisconnected: "Carteira desconectada.",
      noWalletMsg: "Nenhuma carteira Web3 detectada neste navegador. Abra no Chrome/Brave com MetaMask/Rabby instalada ou no celular use:",
      openInMm: "abrir no app MetaMask",
      copiedAddr: "Endereço de {sym} copiado: {short}",
      tokenAdded: "{sym} adicionado à sua carteira!",
      sparkLabel: "Preço recente ({sym}/POL · {n} swaps)",
      subPoolList: "💧 Pools",
      subPoolRanking: "🏆 Batalha dos Signos",
      tickerCta: "Ranking ↗",
      tickerLeader: "🏆 #1 {emoji} {name} · TVL DEX {tvl} POL{usd}",
      elemBattleTitle: "⚡ Batalha dos Elementos",
      elemBattleSub: "TVL dos 12 Signos",
      elemBattleFilter: "Filtro: {elem} (clique p/ limpar)",
      elemFire: "Fogo",
      elemEarth: "Terra",
      elemAir: "Ar",
      elemWater: "Água",
      scopeZodiac: "♈ 12 Signos",
      scopeAll: "🌐 Todos",
      sortTvl: "TVL",
      sortPrice: "Preço",
      sortVol: "Volume",
      scanVolBtn: "📊 Vol. ao vivo",
      scanningVol: "⏳ Lendo...",
      volScanned: "✓ Vol. 10k bl.",
      dominance: "dom.",
      btnChart: "📈 Gráfico",
      analyticsPrice: "Preço Atual",
      analyticsTvl: "TVL da Pool",
      analyticsVol: "Volume ({span})",
      analyticsFees: "Taxas LP (0,30%)",
      analyticsChartTitle: "Gráfico de preço ({sym}/POL)",
      analyticsLoadingChart: "Buscando histórico de swaps na Polygon…",
      analyticsNoSwaps: "Sem swaps nos últimos {span} blocos — mostrando preço atual da pool. Tente 30k ou 50k blocos.",
      analyticsMin: "Mín",
      analyticsMax: "Máx",
      analyticsSwaps: "{n} swaps",
      analyticsEstApr: "APR taxas ≈ {apr}%",
      simLpTitle: "🧮 Simulador de Liquidez (LP)",
      simLpText: "Com {pol} POL (+ equivalente em {sym}), você teria ≈ {share}% da pool (total depositado ≈ {total} POL{usd}).{feeNote}",
      simLpFeeNote: " Taxa estimada no período analisado: ≈ {fee} POL.",
      simLpNoLiq: "Pool sem liquidez ainda — seu depósito definirá 100% da pool inicial.",
      volShort: "Vol: {val} POL ({n} swaps)"
    },
    en: {
      connectWallet: "Connect wallet",
      wrongNet: "wrong network",
      tabSwap: "Swap",
      tabLiq: "Liquidity",
      tabPools: "Pools",
      tabFarm: "Farm",
      tabPortfolio: "Portfolio",
      descFarm: "Stake your LP tokens or SING in SignoFarm to earn SING rewards on top of the 0.30% LP trading fees.",
      farmTitle: "SING Farm",
      farmSubDefault: "Stake LP tokens or SING to earn rewards.",
      farmNotDeployedTitle: "SING Farm — Ready to launch",
      farmNotDeployedBody: "The auditable SignoFarm.sol contract is ready in the repository (pre-funded SING rewards, 0% deposit fee, automatic per-second emission).\n\nHow it works:\n1. Provide liquidity to any pair (e.g. SING/POL, ARIES/POL, USDC/POL) to receive LP tokens.\n2. Stake your LP tokens in the Farm to earn SING rewards + 0.30% swap fees.\n\nAdmin: deploy contracts/SignoFarm.sol in Remix (see contracts/FARM_DEPLOY.md) and paste the address in config.js → farm.",
      farmEligibleHead: "Eligible liquidity pools (LP)",
      farmGetLp: "Get LP",
      farmDeposit: "Stake",
      farmWithdraw: "Unstake",
      farmHarvest: "Harvest SING",
      farmStaked: "Staked",
      farmWalletLp: "LP in wallet",
      farmPending: "Pending reward",
      farmEndsIn: "Season: {days}d left",
      farmEnded: "Season ended",
      farmPerDay: "{val} SING/day",
      farmNoPools: "No pools registered in SignoFarm contract yet.",
      lblFrom: "From:",
      lblTo: "To:",
      phAmountIn: "Amount to send...",
      phAmountOut: "Amount to receive (optional)...",
      balance: "Balance",
      lblSlippage: "Slippage:",
      phCustomSlip: "Custom %",
      lblExactApprove: "Approve exact amount only (safer)",
      quoteDefault: "Enter an amount above or below to see a live quote.",
      quoteLoading: "Fetching live quote on Polygon…",
      quoteInvalid: "Invalid amount.",
      quoteGtZero: "Enter an amount greater than zero.",
      quoteNoLiq: "No liquidity for this pair. Add liquidity first.",
      quoteTooBig: "Amount exceeds available pool liquidity.",
      lblLpFee: "LP Fee:",
      lblGasEst: "Est. Gas:",
      btnSwap: "Swap",
      btnSwapExactOut: "Swap (exact output)",
      btnNoLiq: "Insufficient liquidity",
      btnInsufficient: "Insufficient {sym} balance",
      btnNoCfg: "Contracts not configured",
      modeExactIn: "exact input",
      modeExactOut: "exact output",
      modeEst: "≈ estimated",
      hops: "{n} hops",
      directPair: " (direct pair)",
      viaToken: " (via {sym})",
      grpMajors: "Major Coins",
      grpSignos: "Zodiac Tokens",
      grpCustom: "Imported Tokens",
      btnImportShort: "+ Import token",
      btnImportFooter: "➕ Import token",
      lblFeeOnTransfer: "Support fee-on-transfer tokens",
      importModalTitle: "➕ Import ERC-20 Token",
      importWarnNote: "⚠ Anyone can deploy a token on Polygon. Always verify the contract address on Polygonscan before importing or trading.",
      phImportAddr: "0x... Polygon token contract address",
      btnLookup: "Lookup",
      btnImportConfirm: "Import token",
      customTokensHead: "Imported tokens ({n})",
      importInvalidAddr: "Invalid address. Paste a valid 0x... Polygon contract.",
      importAlreadyListed: "This token is already listed on SignoSwap ({sym}).",
      importLookingUp: "Querying ERC-20 contract on Polygon…",
      importNotErc20: "Could not read this address as an ERC-20 token on Polygon.",
      importSuccess: "Token {sym} imported successfully!",
      importRemoved: "Token {sym} removed from list.",
      contractsMajorsHead: "Major Coins ({n})",
      qtyOf: "{sym} amount:",
      lblLiqTokenA: "Token A:",
      lblLiqTokenB: "Token B:",
      liqAddHint: "Creates (or adds to) any pair (POL or ERC-20/ERC-20). Tip: seed hub pools (USDC/POL, USDT/POL, WETH/POL, WBTC/POL) to connect all zodiac tokens via multi-hop!",
      poolLoadingPair: "Loading {a}/{b} reserves…",
      poolNoLiqPair: "{a}/{b} pair has no liquidity yet.\nThe first deposit sets the initial price.",
      poolAutoPropPair: "Ratio calculated automatically from current {a}/{b} pool reserves.",
      poolInitPricePair: "Initial price: 1 {b} = {price} {a}",
      poolCurPricePair: "Current price: 1 {b} = {price} {a}",
      poolMyPosPair: "Your position: {pct}% (≈ {amtA} {a} + {amtB} {b})",
      remEstPair: "You will receive ≈ {amtA} {a} + {amtB} {b}{usd}",
      remMinPair: "Minimum ({slip}% slippage): {amtA} {a} + {amtB} {b}",
      minRecv: "min. received {val} ({slip}% slippage)",
      maxSent: "max. sent {val} ({slip}% slippage)",
      costApprox: "Cost ≈ {val} {sym}{usd}{via}",
      impactOk: "Price impact: {pi}",
      impactWarn: "⚠ Elevated price impact: {pi}",
      impactDanger: "⚠ Very high price impact: {pi}",
      slipHigh: "⚠ High slippage ({pct}%): your swap may be front-run.",
      subAdd: "Add",
      subRemove: "Remove",
      lblLiqToken: "Token (paired with POL):",
      lblLiqTokAmt: "Token amount:",
      lblLiqPolAmt: "POL amount:",
      btnAddLiq: "Add liquidity",
      lblRemovePct: "Percentage to remove:",
      btnRemoveLiq: "Remove liquidity",
      liqRemoveHint: "Burns your LP tokens and returns tokens + POL directly to your wallet.",
      btnRefresh: "↻ Refresh",
      phPoolSearch: "Filter sign (e.g. Aries, SING)...",
      lblOnlyMyPools: "Mine only",
      actLocalTab: "My trades",
      actLiveTab: "Live DEX",
      historyEmpty: "Your swap history will appear here...",
      allPairs: "All pairs",
      olderBlocks: "+10k blocks",
      liveScanning: "Scanning Polygon events…",
      liveRange: "Blocks #{from}–#{to} ({count} events)",
      liveEmpty: "No swaps or liquidity events in blocks #{from}–#{to}. Click \"+10k blocks\" to scan older blocks.",
      liveError: "Unable to read on-chain logs right now. Please try again.",
      viewTx: "view",
      footer1: "SignoSwap is a Polygon DEX based on Uniswap V2.",
      footer2: "Use at your own risk — always verify amounts, slippage, and price impact.",
      btnContracts: "🛡️ Official contracts",
      btnNfts: "🎴 NFTs",
      btnAbout: "📖 About & Tokenomics",
      btnTokenList: "📋 Token List",
      btnPrivacy: "📄 Privacy",
      btnInstall: "📲 Install SignoSwap App",
      walletModalTitle: "Choose your wallet",
      contractsModalTitle: "🛡️ Official Contracts & Transparency",
      contractsNote: "All SignoSwap contracts follow the immutable Uniswap V2 standard on {net} (Chain ID {cid}), with a fixed 0.30% LP fee and exact-amount approval by default.",
      contractsCoreHead: "Core & Infrastructure Contracts",
      contractsTokensHead: "Official Tokens ({n})",
      descPol: "POL is the native gas token of the Polygon network — used here as the base trading pair.",
      descPools: "Track live prices in POL/USD, total TVL, and import zodiac tokens to your wallet in 1 click.",
      descPortfolio: "View your consolidated net worth in POL, zodiac tokens, and LP liquidity positions.",
      poolLoading: "Loading {sym}/POL reserves…",
      poolNoLiq: "{sym}/POL pair has no liquidity yet.\nThe first deposit sets the initial price.",
      poolAutoProp: "Ratio calculated automatically from current {sym}/POL pool reserves.",
      poolFirstHint: "The first deposit sets the initial pair price.",
      poolInitPrice: "Initial price: 1 POL = {price} {sym}",
      poolCurPrice: "Current price: 1 POL = {price} {sym}",
      poolMyPos: "Your position: {pct}% (≈ {tok} {sym} + {pol} POL)",
      poolNoLp: "Your position: 0 LP in this pair.",
      remConnect: "Connect your wallet to view and remove your liquidity.",
      remWrongNet: "Switch to {net} to manage your liquidity.",
      remNoLp: "You have no LP tokens in this pair.",
      remEst: "You will receive ≈ {tok} {sym} + {pol} POL{usd}",
      remMin: "Minimum ({slip}% slippage): {tok} {sym} + {pol} POL",
      tvlTotal: "Total TVL: {pol} POL{usd}",
      poolsActive: "{a}/{n} active pools",
      noPoolsMatch: "No pools match this filter.",
      connectToFilter: "Connect your wallet to filter your pools and balances.",
      noLiqShort: "No liquidity",
      reserves: "Reserves",
      inWallet: "In wallet",
      yourLp: "Your LP",
      btnTrade: "Swap",
      btnLiq: "Liquidity",
      btnSellPol: "Sell for POL",
      btnAddLiqShort: "+ Add",
      btnTradePol: "Swap POL",
      portTitle: "SignoSwap Portfolio",
      portConnectSub: "Connect your wallet to view all your zodiac tokens and LP positions.",
      portNoneConnected: "No wallet connected right now.",
      portWrongNetTitle: "Wrong network",
      portWrongNetSub: "Switch to {net} to view your balances.",
      portSwitchBtn: "Switch to {net}",
      portTotal: "Total: {pol} POL{usd}",
      portBreakdown: "Wallet: {w} POL · LP Liquidity: {l} POL",
      portEmpty: "You don't hold any POL, zodiac tokens, or LP positions in this wallet yet.",
      portWalletHead: "Wallet balances ({n})",
      portLpHead: "My LP positions ({n})",
      portUnderlying: "Underlying",
      nativeCoin: "Native coin",
      walletDisconnected: "Wallet disconnected.",
      noWalletMsg: "No Web3 wallet detected in this browser. Open in Chrome/Brave with MetaMask/Rabby installed, or on mobile:",
      openInMm: "open in MetaMask app",
      copiedAddr: "{sym} address copied: {short}",
      tokenAdded: "{sym} added to your wallet!",
      sparkLabel: "Recent price ({sym}/POL · {n} swaps)",
      subPoolList: "💧 Pools",
      subPoolRanking: "🏆 Zodiac Battle",
      tickerCta: "Ranking ↗",
      tickerLeader: "🏆 #1 {emoji} {name} · DEX TVL {tvl} POL{usd}",
      elemBattleTitle: "⚡ Battle of Elements",
      elemBattleSub: "12 Zodiacs TVL",
      elemBattleFilter: "Filter: {elem} (click to clear)",
      elemFire: "Fire",
      elemEarth: "Earth",
      elemAir: "Air",
      elemWater: "Water",
      scopeZodiac: "♈ 12 Signs",
      scopeAll: "🌐 All",
      sortTvl: "TVL",
      sortPrice: "Price",
      sortVol: "Volume",
      scanVolBtn: "📊 Live Vol.",
      scanningVol: "⏳ Scanning...",
      volScanned: "✓ 10k bl. Vol.",
      dominance: "share",
      btnChart: "📈 Chart",
      analyticsPrice: "Current Price",
      analyticsTvl: "Pool TVL",
      analyticsVol: "Volume ({span})",
      analyticsFees: "LP Fees (0.30%)",
      analyticsChartTitle: "Price chart ({sym}/POL)",
      analyticsLoadingChart: "Scanning Polygon swap history…",
      analyticsNoSwaps: "No swaps in the last {span} blocks — showing current spot price. Try 30k or 50k blocks.",
      analyticsMin: "Low",
      analyticsMax: "High",
      analyticsSwaps: "{n} swaps",
      analyticsEstApr: "Fee APR ≈ {apr}%",
      simLpTitle: "🧮 Liquidity (LP) Simulator",
      simLpText: "With {pol} POL (+ matching {sym}), you would own ≈ {share}% of the pool (total deposit ≈ {total} POL{usd}).{feeNote}",
      simLpFeeNote: " Est. fees in scanned window: ≈ {fee} POL.",
      simLpNoLiq: "Pool has no liquidity yet — your deposit sets 100% of the initial pool.",
      volShort: "Vol: {val} POL ({n} swaps)"
    }
  };

  const readProvider = NET.rpc
    ? new ethers.JsonRpcProvider(NET.rpc, NET.chainId, { staticNetwork: true })
    : null;

  const erc20Iface = new ethers.Interface(ERC20_ABI);
  const factoryIface = new ethers.Interface(FACTORY_ABI);
  const pairIface = new ethers.Interface(PAIR_ABI);
  const aggIface = new ethers.Interface(AGGREGATOR_ABI);

  const decimalsCache = new Map([["pol", 18]]);
  const pairAddrCache = new Map();
  const discoveredWallets = [];

  let initialLang = "pt";
  try {
    const savedLang = localStorage.getItem(LANG_KEY);
    if (savedLang === "en" || savedLang === "pt") initialLang = savedLang;
  } catch (_) {
    // default pt
  }

  const state = {
    lang: initialLang,
    rawProvider: null,
    walletName: null,
    provider: null,
    signer: null,
    account: null,
    chainOk: false,
    busy: false,
    activeTab: "swap",
    activeLiqTab: "add",
    activePoolTab: "list",
    activeActTab: "local",
    rankScope: "zodiac",
    rankSort: "tvl",
    rankElement: null,
    volumeMap: new Map(),
    volumeScanned: false,
    volumeScanning: false,
    analyticsRow: null,
    analyticsSpan: 10000,
    analyticsSwaps: [],
    analyticsSeq: 0,
    prevFrom: "pol",
    prevTo: CFG.signos[0].key,
    prevLiqA: CFG.signos[0].key,
    prevLiqB: "pol",
    swapMode: "exactIn",
    slippageBps: 100n,
    fromBalance: null,
    toBalance: null,
    nativeBalance: null,
    polUsd: null,
    polUsdTs: 0,
    gasPriceWei: null,
    gasPriceTs: 0,
    pool: null,
    poolsData: [],
    poolsMap: new Map(),
    farmData: null,
    liveEvents: [],
    liveFromBlock: null,
    liveToBlock: null,
    liveLoading: false,
    pendingImport: null,
    lastQuote: null,
    deferredInstallPrompt: null,
    quoteSeq: 0,
    poolSeq: 0,
    poolsSeq: 0,
    farmSeq: 0,
    liveSeq: 0
  };

  const $ = (id) => document.getElementById(id);

  function locale() {
    return state.lang === "en" ? "en-US" : "pt-BR";
  }

  function t(key, vars = {}) {
    const dict = I18N[state.lang] || I18N.pt;
    let str = dict[key] !== undefined ? dict[key] : (I18N.pt[key] || key);
    for (const [k, v] of Object.entries(vars)) {
      str = str.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
    }
    return str;
  }

  function getSignoName(signo) {
    if (!signo) return "";
    if (state.lang === "en" && SIGNOS_EN[signo.key]) return SIGNOS_EN[signo.key].nome;
    return signo.nome;
  }

  function getSignoDesc(signo) {
    if (!signo) return "";
    if (state.lang === "en" && SIGNOS_EN[signo.key]) return SIGNOS_EN[signo.key].desc;
    return signo.desc;
  }

  function getReadProvider() {
    if (state.provider && state.chainOk) return state.provider;
    return readProvider;
  }

  function debounce(fn, ms) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), ms);
    };
  }

  function fmt(value, maxFrac = 4, decimals = 18) {
    try {
      const n = Number(ethers.formatUnits(value, decimals));
      if (!Number.isFinite(n)) return "0";
      return n.toLocaleString(locale(), { maximumFractionDigits: maxFrac });
    } catch (_) {
      return "0";
    }
  }

  function fmtNum(n, maxFrac = 4) {
    if (!Number.isFinite(n)) return "0";
    return n.toLocaleString(locale(), { maximumFractionDigits: maxFrac });
  }

  function fmtUsd(usd) {
    if (usd === null || usd === undefined || !Number.isFinite(usd)) return "";
    const prefix = state.lang === "en" ? "$" : "US$ ";
    if (usd === 0) return prefix + (0).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (usd < 0.01) {
      return prefix + usd.toLocaleString(locale(), { minimumFractionDigits: 4, maximumFractionDigits: 6 });
    }
    return prefix + usd.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatInputAmount(value, decimals = 18, maxDec = 6) {
    try {
      const full = ethers.formatUnits(value, decimals);
      const parts = full.split(".");
      if (parts.length === 1) return parts[0];
      const frac = parts[1].slice(0, maxDec).replace(/0+$/, "");
      return frac ? `${parts[0]}.${frac}` : parts[0];
    } catch (_) {
      return "";
    }
  }

  function parseAmount(raw, decimals = 18) {
    const clean = String(raw || "").trim().replace(",", ".");
    if (!clean) throw new Error("empty");
    return ethers.parseUnits(clean, decimals);
  }

  function shortAddr(a) {
    return a.slice(0, 6) + "…" + a.slice(-4);
  }

  function loadCustomTokensRaw() {
    try {
      const arr = JSON.parse(localStorage.getItem(CUSTOM_TOKENS_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveCustomTokensRaw(list) {
    try {
      localStorage.setItem(CUSTOM_TOKENS_KEY, JSON.stringify(list));
    } catch (_) {
      // ignore storage errors
    }
  }

  function configuredCustomTokens() {
    const raw = loadCustomTokensRaw();
    const list = [];
    for (const c of raw) {
      if (!c || !c.address || !c.symbol) continue;
      const addr = c.address;
      const dec = Number.isInteger(c.decimals) ? c.decimals : 18;
      decimalsCache.set(addr.toLowerCase(), dec);
      list.push({
        key: `custom_${addr.toLowerCase()}`,
        nome: c.name || c.symbol,
        symbol: c.symbol,
        emoji: "💎",
        desc: state.lang === "en"
          ? `${c.name || c.symbol} (${c.symbol}) — custom ERC-20 token imported on Polygon (${shortAddr(addr)}).`
          : `${c.name || c.symbol} (${c.symbol}) — token ERC-20 personalizado importado na Polygon (${shortAddr(addr)}).`,
        decimals: dec,
        major: false,
        stable: false,
        custom: true,
        address: addr
      });
    }
    return list;
  }

  function signoByKey(key) {
    return (CFG.majors || []).find((m) => m.key === key)
      || CFG.signos.find((s) => s.key === key)
      || configuredCustomTokens().find((c) => c.key === key);
  }

  function configuredMajorTokens() {
    const list = [];
    for (const m of (CFG.majors || [])) {
      if (NET.tokens[m.key]) {
        const addr = NET.tokens[m.key];
        if (m.decimals !== undefined) decimalsCache.set(addr.toLowerCase(), m.decimals);
        list.push({
          key: m.key,
          nome: getSignoName(m),
          symbol: m.symbol,
          emoji: m.emoji,
          desc: getSignoDesc(m),
          decimals: m.decimals || 18,
          major: true,
          stable: Boolean(m.stable),
          address: addr
        });
      }
    }
    return list;
  }

  function configuredSignoTokens() {
    const list = [];
    for (const s of CFG.signos) {
      if (NET.tokens[s.key]) {
        const addr = NET.tokens[s.key];
        if (s.decimals !== undefined) decimalsCache.set(addr.toLowerCase(), s.decimals);
        list.push({
          key: s.key,
          nome: getSignoName(s),
          symbol: s.symbol,
          emoji: s.emoji,
          desc: getSignoDesc(s),
          decimals: s.decimals || 18,
          major: false,
          stable: false,
          address: addr
        });
      }
    }
    return list;
  }

  function configuredErc20Tokens() {
    return [...configuredMajorTokens(), ...configuredSignoTokens(), ...configuredCustomTokens()];
  }

  function configuredTokens() {
    return [NATIVE, ...configuredErc20Tokens()];
  }

  function tokenByKey(key) {
    return configuredTokens().find((tk) => tk.key === key);
  }

  function tokenAddress(tok) {
    if (!tok) return null;
    return tok.native ? NET.wmatic : tok.address;
  }

  function swapReady() {
    return Boolean(NET.router) && configuredErc20Tokens().length > 0;
  }

  function setStatus(msg, kind, link, linkText) {
    const el = $("status");
    el.className = "status" + (kind ? " " + kind : "");
    el.textContent = "";
    if (!msg) return;
    el.appendChild(document.createTextNode(msg));
    if (link) {
      el.appendChild(document.createTextNode(" "));
      const a = document.createElement("a");
      a.href = link;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = linkText || (state.lang === "en" ? "view on explorer" : "ver na explorer");
      el.appendChild(a);
    }
  }

  function friendlyError(err) {
    if (!err) return state.lang === "en" ? "Unknown error." : "Erro desconhecido.";
    if (err.code === 4001 || err.code === "ACTION_REJECTED") {
      return state.lang === "en" ? "Transaction cancelled in wallet." : "Transação cancelada na carteira.";
    }
    const msg = String(err.shortMessage || err.message || err);
    if (/INSUFFICIENT_OUTPUT_AMOUNT/i.test(msg)) {
      return state.lang === "en"
        ? "Price moved beyond slippage. Try again or increase slippage."
        : "Preço mudou além do slippage. Tente de novo ou aumente o slippage.";
    }
    if (/EXCESSIVE_INPUT_AMOUNT/i.test(msg)) {
      return state.lang === "en"
        ? "Input cost exceeded max slippage. Try again or increase slippage."
        : "Custo subiu além do slippage máximo. Tente de novo ou aumente o slippage.";
    }
    if (/INSUFFICIENT_A_AMOUNT|INSUFFICIENT_B_AMOUNT/i.test(msg)) {
      return state.lang === "en"
        ? "Pool ratio shifted beyond slippage. Refresh amounts and try again."
        : "Proporção da liquidez mudou além do slippage. Atualize os valores e tente novamente.";
    }
    if (/INSUFFICIENT_LIQUIDITY/i.test(msg)) {
      return state.lang === "en"
        ? "Insufficient liquidity for this pair or amount."
        : "Sem liquidez suficiente para este par ou quantia.";
    }
    if (/insufficient funds/i.test(msg)) {
      return state.lang === "en"
        ? "Insufficient POL balance for value + gas fee."
        : "Saldo de POL insuficiente para o valor + taxa de gas.";
    }
    if (/TRANSFER_FAILED|UniswapV2: K/i.test(msg)) {
      return state.lang === "en"
        ? "Token transfer/K check failed. If this token charges a transfer tax, enable 'Support fee-on-transfer tokens' and increase slippage."
        : "Falha na transferência/invariante K. Se esse token cobra taxa na transferência, marque 'Suporte a tokens com taxa (Fee-on-Transfer)' e aumente o slippage.";
    }
    if (/reverted/i.test(msg)) {
      return state.lang === "en"
        ? "Transaction reverted by contract. Check balance, liquidity, and slippage."
        : "Transação revertida pelo contrato. Verifique saldo, liquidez e slippage.";
    }
    return msg.length > 160 ? msg.slice(0, 160) + "…" : msg;
  }

  async function getDecimals(tok) {
    if (!tok || tok.native) return 18;
    const key = tok.address.toLowerCase();
    if (decimalsCache.has(key)) return decimalsCache.get(key);
    if (Number.isInteger(tok.decimals)) {
      decimalsCache.set(key, tok.decimals);
      return tok.decimals;
    }
    const prov = getReadProvider();
    if (!prov) return 18;
    try {
      const c = new ethers.Contract(tok.address, ERC20_ABI, prov);
      const d = Number(await c.decimals());
      if (Number.isInteger(d) && d >= 0 && d <= 36) {
        decimalsCache.set(key, d);
        return d;
      }
    } catch (_) {
      // fallback 18
    }
    return 18;
  }

  // ---------- Oráculo Chainlink POL/USD + Gas ----------

  async function fetchPolUsd(force = false) {
    if (!NET.polUsdFeed) return null;
    if (!force && state.polUsd !== null && Date.now() - state.polUsdTs < 60000) {
      return state.polUsd;
    }
    const prov = getReadProvider();
    if (!prov) return state.polUsd;
    try {
      const feed = new ethers.Contract(NET.polUsdFeed, AGGREGATOR_ABI, prov);
      const round = await feed.latestRoundData();
      const answer = Number(round[1]);
      if (Number.isFinite(answer) && answer > 0) {
        state.polUsd = answer / 1e8;
        state.polUsdTs = Date.now();
      }
    } catch (_) {
      // keep previous value
    }
    return state.polUsd;
  }

  function estimateTokenPolValue(tok, amountBigInt, decimals = 18) {
    if (!tok || !amountBigInt || amountBigInt <= 0n) return null;
    const qty = Number(ethers.formatUnits(amountBigInt, decimals));
    if (!Number.isFinite(qty) || qty <= 0) return null;
    if (tok.native) return qty;
    const p = state.poolsMap.get(tok.key);
    if (p && p.reserveToken > 0n && p.reservePol > 0n) {
      const tokRes = Number(ethers.formatUnits(p.reserveToken, p.decimals));
      const polRes = Number(ethers.formatUnits(p.reservePol, 18));
      if (tokRes > 0 && polRes > 0) return qty * (polRes / tokRes);
    }
    if (tok.stable && state.polUsd !== null && state.polUsd > 0) {
      return qty / state.polUsd;
    }
    return null;
  }

  function estimateTokenUsd(tok, amountBigInt, decimals = 18) {
    if (!tok || !amountBigInt || amountBigInt <= 0n) return null;
    if (tok.stable) {
      const qty = Number(ethers.formatUnits(amountBigInt, decimals));
      return Number.isFinite(qty) && qty > 0 ? qty : null;
    }
    if (state.polUsd === null) return null;
    const polVal = estimateTokenPolValue(tok, amountBigInt, decimals);
    return polVal !== null ? polVal * state.polUsd : null;
  }

  async function fetchGasPriceWei() {
    if (state.gasPriceWei !== null && Date.now() - state.gasPriceTs < 20000) {
      return state.gasPriceWei;
    }
    const prov = getReadProvider();
    if (!prov) return state.gasPriceWei;
    try {
      const feeData = await prov.getFeeData();
      const gp = feeData.gasPrice || feeData.maxFeePerGas;
      if (gp && gp > 0n) {
        state.gasPriceWei = gp;
        state.gasPriceTs = Date.now();
      }
    } catch (_) {
      // keep previous gas price
    }
    return state.gasPriceWei;
  }

  function tokenMetaByAddress(addr) {
    if (!addr) return { emoji: "•", symbol: "TOKEN" };
    const lower = addr.toLowerCase();
    if (NET.wmatic && lower === NET.wmatic.toLowerCase()) {
      return { emoji: NATIVE.emoji, symbol: NATIVE.symbol };
    }
    const found = configuredErc20Tokens().find((tk) => tk.address.toLowerCase() === lower);
    return found ? { emoji: found.emoji, symbol: found.symbol } : { emoji: "•", symbol: shortAddr(addr) };
  }

  async function renderRouteAndGas(quote) {
    const card = $("routeCard");
    if (!quote || !quote.path || quote.path.length < 2) {
      card.hidden = true;
      return;
    }

    const pathEl = $("routePath");
    pathEl.textContent = "";
    quote.path.forEach((addr, idx) => {
      if (idx > 0) {
        const arrow = document.createElement("span");
        arrow.className = "route-arrow";
        arrow.textContent = "→";
        pathEl.appendChild(arrow);
      }
      const meta = tokenMetaByAddress(addr);
      const pill = document.createElement("span");
      pill.className = "route-node";
      pill.textContent = `${meta.emoji} ${meta.symbol}`;
      pathEl.appendChild(pill);
    });

    const hops = quote.path.length - 1;
    $("lpFeeText").textContent = hops === 1
      ? (state.lang === "en" ? "0.30%" : "0,30%")
      : `${fmtNum(hops * 0.3, 2)}% (${t("hops", { n: hops })})`;
    card.hidden = false;

    const gasPrice = await fetchGasPriceWei();
    if (gasPrice && gasPrice > 0n) {
      const estUnits = hops === 1 ? 135000n : 205000n;
      const costWei = gasPrice * estUnits;
      const costPol = Number(ethers.formatUnits(costWei, 18));
      const usdPart = state.polUsd !== null ? ` (${fmtUsd(costPol * state.polUsd)})` : "";
      $("gasEstText").textContent = `≈ ${fmtNum(costPol, 5)} POL${usdPart}`;
    } else {
      $("gasEstText").textContent = state.lang === "en" ? "≈ 0.005 POL" : "≈ 0,005 POL";
    }
  }

  // ---------- Carteira (EIP-6963 + Fallback) ----------

  function initWalletDiscovery() {
    window.addEventListener("eip6963:announceProvider", (event) => {
      const detail = event && event.detail;
      if (!detail || !detail.provider || !detail.info) return;
      const id = detail.info.rdns || detail.info.uuid || detail.info.name;
      if (discoveredWallets.some((w) => w.id === id)) return;
      discoveredWallets.push({
        id,
        name: detail.info.name || "Web3 Wallet",
        icon: detail.info.icon || "",
        provider: detail.provider
      });
    });
    window.dispatchEvent(new Event("eip6963:requestProvider"));
  }

  function legacyProviderName(p, idx) {
    if (p.isRabby) return "Rabby Wallet";
    if (p.isCoinbaseWallet) return "Coinbase Wallet";
    if (p.isTrust || p.isTrustWallet) return "Trust Wallet";
    if (p.isBraveWallet) return "Brave Wallet";
    if (p.isPhantom) return "Phantom";
    if (p.isOKExWallet || p.isOkxWallet) return "OKX Wallet";
    if (p.isMetaMask) return "MetaMask";
    return idx === 0 ? "Web3 Wallet" : `Web3 Wallet #${idx + 1}`;
  }

  function getAvailableWallets() {
    if (discoveredWallets.length > 0) return discoveredWallets.slice();
    if (!window.ethereum) return [];
    if (Array.isArray(window.ethereum.providers) && window.ethereum.providers.length > 0) {
      return window.ethereum.providers.map((p, idx) => ({
        id: `legacy:${legacyProviderName(p, idx)}:${idx}`,
        name: legacyProviderName(p, idx),
        icon: "",
        provider: p
      }));
    }
    return [{
      id: "legacy:default",
      name: legacyProviderName(window.ethereum, 0),
      icon: "",
      provider: window.ethereum
    }];
  }

  let wcModulePromise = null;
  let activeWcProvider = null;

  function isAndroid() {
    return /Android/i.test(navigator.userAgent || "");
  }

  function isMobileDevice() {
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  }

  function loadWcModule() {
    if (!wcModulePromise) {
      wcModulePromise = import("https://esm.sh/@walletconnect/ethereum-provider@2.17.3");
    }
    return wcModulePromise;
  }

  function hasSavedWcSession() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("wc@2:client:") && k.includes("session")) {
          const val = localStorage.getItem(k);
          if (val && val.length > 10 && val !== "[]") return true;
        }
      }
    } catch (_) {
      // ignore
    }
    return false;
  }

  function extractProviderAccounts(raw) {
    if (!raw) return [];
    if (Array.isArray(raw.accounts) && raw.accounts.length) return raw.accounts;
    const ns = raw.session && raw.session.namespaces && raw.session.namespaces.eip155;
    if (ns && Array.isArray(ns.accounts) && ns.accounts.length) {
      return ns.accounts
        .map((s) => String(s).split(":").pop())
        .filter((a) => /^0x[0-9a-fA-F]{40}$/.test(a));
    }
    return [];
  }

  async function wakeWcRelayer(wc) {
    try {
      const relayer = wc && wc.signer && wc.signer.client && wc.signer.client.core && wc.signer.client.core.relayer;
      if (relayer && typeof relayer.transportOpen === "function") {
        await relayer.transportOpen();
      }
    } catch (_) {
      // ignore if already open
    }
  }

  async function initWcProvider(showQrModal) {
    const projectId = String(CFG.walletConnectProjectId || "").trim();
    if (!projectId) return null;
    const mod = await loadWcModule();
    const EthereumProvider = mod.EthereumProvider || (mod.default && mod.default.EthereumProvider) || mod.default;
    const isLocal = /^(localhost|127\.0\.0\.1)/i.test(window.location.host || "");
    const universalUrl = isLocal ? "https://signoswap.com.br" : window.location.origin;
    return EthereumProvider.init({
      projectId,
      optionalChains: [NET.chainId, 1],
      showQrModal,
      qrModalOptions: { themeMode: "dark" },
      rpcMap: { [NET.chainId]: NET.rpc },
      metadata: {
        name: "SignoSwap",
        description: "DEX dos Signos na Polygon",
        url: window.location.origin,
        icons: [`${universalUrl}/icon-512.png`],
        redirect: {
          universal: universalUrl
        }
      }
    });
  }

  function wcWalletDeepLinks(uri) {
    const enc = encodeURIComponent(uri);
    const android = isAndroid();
    const mmFallback = encodeURIComponent(`https://metamask.app.link/wc?uri=${enc}`);
    const trustFallback = encodeURIComponent(`https://link.trustwallet.com/wc?uri=${enc}`);
    const phantomFallback = encodeURIComponent(`https://phantom.app/ul/wc?uri=${enc}`);

    const list = [];
    if (android) {
      // Dispara o seletor nativo do Android com todas as carteiras Web3 instaladas
      list.push({
        emoji: "📱",
        name: state.lang === "en" ? "Choose installed wallet (Android)" : "Escolher carteira instalada (Android)",
        href: uri,
        primary: true
      });
    }
    list.push(
      {
        emoji: "🦊",
        name: state.lang === "en" ? "Connect with MetaMask" : "Conectar com MetaMask",
        href: android
          ? `intent://wc?uri=${enc}#Intent;scheme=metamask;package=io.metamask;S.browser_fallback_url=${mmFallback};end`
          : `metamask://wc?uri=${enc}`
      },
      {
        emoji: "🛡️",
        name: state.lang === "en" ? "Connect with Trust Wallet" : "Conectar com Trust Wallet",
        href: android
          ? `intent://wc?uri=${enc}#Intent;scheme=trust;package=com.wallet.crypto.trustapp;S.browser_fallback_url=${trustFallback};end`
          : `trust://wc?uri=${enc}`
      },
      {
        emoji: "👻",
        name: state.lang === "en" ? "Connect with Phantom" : "Conectar com Phantom",
        href: android
          ? `intent://wc?uri=${enc}#Intent;scheme=phantom;package=app.phantom;S.browser_fallback_url=${phantomFallback};end`
          : `phantom://wc?uri=${enc}`
      }
    );
    return list;
  }

  function renderMobileWcPicker(uri) {
    const list = $("walletList");
    list.textContent = "";

    const note = document.createElement("div");
    note.className = "contracts-note";
    note.textContent = state.lang === "en"
      ? "Tap your wallet app below to approve the connection on Polygon, then return to SignoSwap:"
      : "Toque no aplicativo da sua carteira abaixo para aprovar a conexão na Polygon e depois volte para a SignoSwap:";
    list.appendChild(note);

    for (const item of wcWalletDeepLinks(uri)) {
      const a = document.createElement("a");
      a.className = "wallet-opt";
      a.style.textDecoration = "none";
      if (item.primary) {
        a.style.background = "linear-gradient(90deg, rgba(174,82,255,0.35), rgba(255,142,219,0.3))";
        a.style.borderColor = "rgba(255,142,219,0.6)";
      }
      a.href = item.href;
      a.textContent = `${item.emoji} ${item.name}`;
      list.appendChild(a);
    }

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "wallet-opt";
    copyBtn.textContent = state.lang === "en" ? "📋 Copy WalletConnect URI" : "📋 Copiar código WalletConnect";
    copyBtn.addEventListener("click", () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(uri).then(() => {
          copyBtn.textContent = state.lang === "en" ? "✓ Copied! Paste in wallet" : "✓ Copiado! Cole na carteira";
        }).catch(() => {});
      }
    });
    list.appendChild(copyBtn);

    const syncBtn = document.createElement("button");
    syncBtn.type = "button";
    syncBtn.className = "wallet-opt";
    syncBtn.textContent = state.lang === "en" ? "🔄 Already approved? Sync now" : "🔄 Já aprovei na carteira — sincronizar";
    syncBtn.addEventListener("click", () => {
      syncBtn.textContent = state.lang === "en" ? "⏳ Checking wallet session…" : "⏳ Verificando sessão da carteira…";
      resumeWalletConnectSession(true).finally(() => {
        if (!state.account) {
          syncBtn.textContent = state.lang === "en" ? "🔄 Already approved? Sync now" : "🔄 Já aprovei na carteira — sincronizar";
        }
      });
    });
    list.appendChild(syncBtn);

    $("walletModal").hidden = false;
  }

  async function connectWalletConnect() {
    const projectId = String(CFG.walletConnectProjectId || "").trim();
    if (!projectId) return;
    const mobile = isMobileDevice();
    try {
      setStatus(state.lang === "en" ? "Loading WalletConnect…" : "Carregando WalletConnect…");
      if (mobile) {
        const list = $("walletList");
        list.textContent = "";
        const loading = document.createElement("div");
        loading.className = "contracts-note";
        loading.textContent = state.lang === "en"
          ? "⏳ Starting WalletConnect session on Polygon…"
          : "⏳ Iniciando sessão WalletConnect na Polygon…";
        list.appendChild(loading);
        $("walletModal").hidden = false;
      }

      const wcProvider = await initWcProvider(!mobile);
      if (!wcProvider) return;
      activeWcProvider = wcProvider;

      // Se já existe sessão ativa em cache, conecta imediatamente sem novo pareamento
      if (extractProviderAccounts(wcProvider).length) {
        closeWalletModal();
        await connectWithProvider({ id: "walletconnect", name: "WalletConnect", icon: "", provider: wcProvider }, true);
        return;
      }

      if (mobile) {
        wcProvider.on("display_uri", (uri) => {
          try {
            localStorage.setItem(WALLET_PREF_KEY, "walletconnect");
          } catch (_) {
            // ignore
          }
          renderMobileWcPicker(uri);
        });
      }

      const finalizeIfReady = () => {
        if (!state.account && extractProviderAccounts(wcProvider).length) {
          closeWalletModal();
          connectWithProvider({ id: "walletconnect", name: "WalletConnect", icon: "", provider: wcProvider }, true);
        }
      };
      wcProvider.on("connect", finalizeIfReady);
      wcProvider.on("accountsChanged", finalizeIfReady);

      await wcProvider.connect();
      closeWalletModal();
      await connectWithProvider({ id: "walletconnect", name: "WalletConnect", icon: "", provider: wcProvider }, false);
    } catch (err) {
      closeWalletModal();
      setStatus(friendlyError(err), "err");
    }
  }

  function mobileWalletLinks() {
    const host = window.location.host && !/^(localhost|127\.0\.0\.1)/i.test(window.location.host)
      ? window.location.host
      : "signoswap.com.br";
    const fullUrl = `https://${host}/`;
    const enc = encodeURIComponent(fullUrl);
    const android = isAndroid();

    const mmUrl = `https://metamask.app.link/dapp/${host}`;
    const trustUrl = `https://link.trustwallet.com/open_url?coin_id=966&url=${enc}`;
    const cbUrl = `https://go.cb-w.com/dapp?cb_url=${enc}`;
    const phantomUrl = `https://phantom.app/ul/browse/${enc}`;

    return [
      {
        emoji: "🦊",
        name: "MetaMask",
        href: android
          ? `intent://dapp/${host}#Intent;scheme=metamask;package=io.metamask;S.browser_fallback_url=${encodeURIComponent(mmUrl)};end`
          : mmUrl
      },
      {
        emoji: "🛡️",
        name: "Trust Wallet",
        href: android
          ? `intent://open_url?coin_id=966&url=${enc}#Intent;scheme=trust;package=com.wallet.crypto.trustapp;S.browser_fallback_url=${encodeURIComponent(trustUrl)};end`
          : trustUrl
      },
      {
        emoji: "🔵",
        name: "Coinbase Wallet",
        href: android
          ? `intent://dapp?cb_url=${enc}#Intent;scheme=cbwallet;package=org.toshi;S.browser_fallback_url=${encodeURIComponent(cbUrl)};end`
          : cbUrl
      },
      {
        emoji: "👻",
        name: "Phantom",
        href: android
          ? `intent://ul/browse/${enc}#Intent;scheme=phantom;package=app.phantom;S.browser_fallback_url=${encodeURIComponent(phantomUrl)};end`
          : phantomUrl
      }
    ];
  }

  function openWalletModal(wallets) {
    const list = $("walletList");
    list.textContent = "";

    for (const w of wallets) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wallet-opt";
      if (w.icon) {
        const img = document.createElement("img");
        img.src = w.icon;
        img.alt = "";
        btn.appendChild(img);
      }
      const span = document.createElement("span");
      span.textContent = w.name;
      btn.appendChild(span);
      btn.addEventListener("click", () => {
        closeWalletModal();
        connectWithProvider(w, false);
      });
      list.appendChild(btn);
    }

    const hasWc = Boolean(String(CFG.walletConnectProjectId || "").trim());
    if (hasWc) {
      // Pré-carrega o SDK em segundo plano para abrir instantaneamente ao tocar
      loadWcModule().catch(() => {});
      const wcBtn = document.createElement("button");
      wcBtn.type = "button";
      wcBtn.className = "wallet-opt";
      wcBtn.style.background = "linear-gradient(90deg, rgba(174,82,255,0.32), rgba(255,142,219,0.26))";
      wcBtn.style.borderColor = "rgba(255,142,219,0.55)";
      wcBtn.textContent = "🔗 WalletConnect (MetaMask, Trust, 300+)";
      wcBtn.addEventListener("click", () => {
        if (!isMobileDevice()) closeWalletModal();
        connectWalletConnect();
      });
      list.appendChild(wcBtn);
    }

    if (!wallets.length) {
      const note = document.createElement("div");
      note.className = "contracts-note";
      note.textContent = state.lang === "en"
        ? "Or open SignoSwap directly inside your mobile wallet browser:"
        : "Ou abra a SignoSwap diretamente dentro do navegador da sua carteira:";
      list.appendChild(note);

      for (const m of mobileWalletLinks()) {
        const a = document.createElement("a");
        a.className = "wallet-opt";
        a.style.textDecoration = "none";
        a.href = m.href;
        if (!isMobileDevice()) {
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        a.textContent = `${m.emoji} ${state.lang === "en" ? "Open in" : "Abrir no"} ${m.name}`;
        a.addEventListener("click", () => {
          setTimeout(closeWalletModal, 400);
        });
        list.appendChild(a);
      }
    }

    $("walletModal").hidden = false;
  }

  function closeWalletModal() {
    $("walletModal").hidden = true;
  }

  function onProviderAccountsChanged(accounts) {
    if (!accounts || !accounts.length) {
      disconnectWallet(false);
      return;
    }
    state.account = accounts[0];
    if (state.rawProvider) {
      state.provider = new ethers.BrowserProvider(state.rawProvider);
      state.provider.getSigner().then((s) => {
        state.signer = s;
        updateConnectBtn();
        refreshAll();
      }).catch(() => {});
    }
  }

  function onProviderChainChanged() {
    if (!state.rawProvider) return;
    state.provider = new ethers.BrowserProvider(state.rawProvider);
    checkNetwork().then(async () => {
      if (state.account) {
        state.signer = await state.provider.getSigner();
      }
      await refreshAll();
    }).catch(() => {});
  }

  function onProviderDisconnect() {
    if (state.rawProvider && state.walletName === "WalletConnect") {
      disconnectWallet(true);
    }
  }

  function bindProviderListeners(raw) {
    if (!raw || typeof raw.on !== "function") return;
    raw.on("accountsChanged", onProviderAccountsChanged);
    raw.on("chainChanged", onProviderChainChanged);
    raw.on("disconnect", onProviderDisconnect);
  }

  function unbindProviderListeners(raw) {
    if (!raw || typeof raw.removeListener !== "function") return;
    raw.removeListener("accountsChanged", onProviderAccountsChanged);
    raw.removeListener("chainChanged", onProviderChainChanged);
    raw.removeListener("disconnect", onProviderDisconnect);
  }

  function updateConnectBtn() {
    const btn = $("connectBtn");
    if (state.account) {
      btn.textContent = shortAddr(state.account);
      btn.classList.add("connected");
      btn.title = state.lang === "en"
        ? `Connected (${state.walletName || "Wallet"}) — click to disconnect`
        : `Conectado (${state.walletName || "Carteira"}) — clique para desconectar`;
    } else {
      btn.textContent = t("connectWallet");
      btn.classList.remove("connected");
      btn.title = t("connectWallet");
    }
    refreshGuardianAndBurn();
  }

  function disconnectWallet(showMsg = true) {
    if (state.rawProvider && typeof state.rawProvider.disconnect === "function") {
      try {
        state.rawProvider.disconnect();
      } catch (_) {
        // ignore
      }
    }
    unbindProviderListeners(state.rawProvider);
    activeWcProvider = null;
    state.rawProvider = null;
    state.walletName = null;
    state.provider = null;
    state.signer = null;
    state.account = null;
    state.chainOk = false;
    state.fromBalance = null;
    state.toBalance = null;
    state.nativeBalance = null;
    try {
      localStorage.removeItem(WALLET_PREF_KEY);
    } catch (_) {
      // ignore
    }
    updateConnectBtn();
    const badge = $("networkBadge");
    badge.textContent = NET.name;
    badge.classList.remove("warn");
    badge.title = "";
    refreshAll();
    if (showMsg) setStatus(t("walletDisconnected"));
  }

  async function connectWithProvider(walletEntry, silent = false) {
    try {
      const raw = walletEntry.provider;
      let accounts = extractProviderAccounts(raw);
      if (!accounts.length) {
        const method = (silent || walletEntry.id === "walletconnect") ? "eth_accounts" : "eth_requestAccounts";
        accounts = await raw.request({ method });
      }
      if (!accounts || !accounts.length) return;

      unbindProviderListeners(state.rawProvider);
      state.rawProvider = raw;
      state.walletName = walletEntry.name;
      state.account = accounts[0];
      state.provider = new ethers.BrowserProvider(raw);
      bindProviderListeners(raw);

      try {
        localStorage.setItem(WALLET_PREF_KEY, walletEntry.id);
      } catch (_) {
        // ignore
      }

      // Atualiza o botão com o endereço conectado IMEDIATAMENTE (não espera troca de rede)
      updateConnectBtn();

      await checkNetwork();
      if (!silent && !state.chainOk) {
        try {
          await ensureNetwork();
        } catch (_) {
          // mantém conectado e exibe badge "rede errada"
        }
      }
      state.provider = new ethers.BrowserProvider(raw);
      try {
        state.signer = await state.provider.getSigner(state.account);
      } catch (_) {
        state.signer = await state.provider.getSigner().catch(() => null);
      }

      updateConnectBtn();
      await refreshAll();
      if (!silent) {
        setStatus(
          state.chainOk
            ? ""
            : (state.lang === "en"
              ? `Connected, but wallet is not on ${NET.name}. Click "wrong network" above to switch.`
              : `Conectado, mas a carteira não está na rede ${NET.name}. Clique em "rede errada" no topo para trocar.`),
          state.chainOk ? "" : "err"
        );
      }
    } catch (err) {
      if (!silent) setStatus(friendlyError(err), "err");
    }
  }

  async function connectWallet() {
    if (state.account) {
      disconnectWallet(true);
      return;
    }

    const wallets = getAvailableWallets();
    const hasWc = Boolean(String(CFG.walletConnectProjectId || "").trim());

    // Se já está dentro do navegador da MetaMask/Trust no celular, conecta em 1 toque
    if ((isMobileDevice() && wallets.length >= 1) || (wallets.length === 1 && !hasWc)) {
      await connectWithProvider(wallets[0], false);
    } else {
      openWalletModal(wallets);
    }
  }

  async function resumeWalletConnectSession(verbose = false) {
    if (state.account) return;
    if (!String(CFG.walletConnectProjectId || "").trim()) return;
    try {
      const wc = activeWcProvider || await initWcProvider(false);
      if (!wc) return;
      activeWcProvider = wc;
      await wakeWcRelayer(wc);

      const delays = verbose ? [0, 700, 1800] : [0, 500, 1500, 3000];
      for (const ms of delays) {
        if (state.account) return;
        if (ms > 0) await new Promise((r) => setTimeout(r, ms));
        const accs = extractProviderAccounts(wc);
        if (accs.length) {
          closeWalletModal();
          await connectWithProvider({ id: "walletconnect", name: "WalletConnect", icon: "", provider: wc }, true);
          return;
        }
      }
      if (verbose && !state.account) {
        setStatus(
          state.lang === "en"
            ? "Session not approved yet. Approve in MetaMask/Trust or open SignoSwap inside your wallet browser."
            : "Sessão ainda não recebida. Aprove na MetaMask/Trust ou use \"Abrir no MetaMask/Trust\" abaixo.",
          "err"
        );
      }
    } catch (_) {
      // ignore
    }
  }

  function tryAutoReconnect() {
    let savedId = null;
    try {
      savedId = localStorage.getItem(WALLET_PREF_KEY);
    } catch (_) {
      // ignore
    }
    const shouldTryWc = savedId === "walletconnect" || hasSavedWcSession();
    if (!savedId && !shouldTryWc) return;

    setTimeout(() => {
      if (state.account) return;
      if (shouldTryWc) {
        resumeWalletConnectSession();
        return;
      }
      const wallets = getAvailableWallets();
      if (!wallets.length) return;
      const match = wallets.find((w) => w.id === savedId) || wallets[0];
      connectWithProvider(match, true);
    }, 250);
  }

  async function checkNetwork() {
    if (!state.provider) return;
    let cid = null;
    try {
      const net = await state.provider.getNetwork();
      cid = Number(net.chainId);
    } catch (_) {
      if (state.rawProvider && state.rawProvider.chainId) {
        cid = Number(state.rawProvider.chainId);
      }
    }
    state.chainOk = cid === NET.chainId;
    const badge = $("networkBadge");
    badge.textContent = state.chainOk ? NET.name : t("wrongNet");
    badge.classList.toggle("warn", !state.chainOk);
    badge.title = state.chainOk ? "" : t("portSwitchBtn", { net: NET.name });
  }

  async function switchNetwork() {
    const raw = state.rawProvider || window.ethereum;
    if (!raw) throw new Error(state.lang === "en" ? "Wallet not connected." : "Carteira não conectada.");
    try {
      await raw.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: NET.chainIdHex }]
      });
    } catch (err) {
      if (err.code === 4902 || /Unrecognized chain/i.test(err.message || "")) {
        await raw.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: NET.chainIdHex,
            chainName: NET.name,
            nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
            rpcUrls: [NET.rpc],
            blockExplorerUrls: [NET.explorer]
          }]
        });
      } else {
        throw err;
      }
    }
  }

  async function ensureNetwork() {
    if (state.chainOk) return true;
    const raw = state.rawProvider || window.ethereum;
    if (!raw) return false;
    try {
      setStatus(state.lang === "en"
        ? `Requesting switch to ${NET.name} in wallet…`
        : `Pedindo para trocar para a rede ${NET.name} na carteira…`);
      await switchNetwork();
      state.provider = new ethers.BrowserProvider(raw);
      await checkNetwork();
      state.signer = await state.provider.getSigner();
      if (!state.chainOk) throw new Error(state.lang === "en" ? "Network unchanged." : "Rede não alterada.");
      setStatus("");
      return true;
    } catch (err) {
      setStatus(friendlyError(err), "err");
      return false;
    }
  }

  async function watchTokenInWallet(tok) {
    const raw = state.rawProvider || (getAvailableWallets()[0] && getAvailableWallets()[0].provider);
    if (!raw) {
      setStatus(state.lang === "en"
        ? "Open in a browser with MetaMask/Rabby to import this token."
        : "Abra no navegador com MetaMask/Rabby para adicionar o token à carteira.", "err");
      return;
    }
    try {
      const decimals = await getDecimals(tok);
      const added = await raw.request({
        method: "wallet_watchAsset",
        params: {
          type: "ERC20",
          options: {
            address: tok.address,
            symbol: tok.symbol.slice(0, 11),
            decimals
          }
        }
      });
      if (added) {
        setStatus(t("tokenAdded", { sym: tok.symbol }), "ok");
      }
    } catch (err) {
      setStatus(friendlyError(err), "err");
    }
  }

  async function copyAddress(label, addr) {
    try {
      await navigator.clipboard.writeText(addr);
      setStatus(t("copiedAddr", { sym: label, short: shortAddr(addr) }), "ok");
    } catch (_) {
      setStatus(`${label}: ${addr}`);
    }
  }

  // ---------- Leituras On-Chain ----------

  async function balanceOf(tok) {
    if (!state.provider || !state.account || !state.chainOk) return null;
    try {
      if (tok.native) return await state.provider.getBalance(state.account);
      const c = new ethers.Contract(tok.address, ERC20_ABI, state.provider);
      return await c.balanceOf(state.account);
    } catch (_) {
      return null;
    }
  }

  function pairKey(addrA, addrB) {
    const a = addrA.toLowerCase();
    const b = addrB.toLowerCase();
    return a < b ? `${a}_${b}` : `${b}_${a}`;
  }

  async function getPairAddress(addrA, addrB) {
    if (!NET.factory) return ethers.ZeroAddress;
    const k = pairKey(addrA, addrB);
    if (pairAddrCache.has(k)) return pairAddrCache.get(k);
    const prov = getReadProvider();
    if (!prov) return ethers.ZeroAddress;
    try {
      const factory = new ethers.Contract(NET.factory, FACTORY_ABI, prov);
      const addr = await factory.getPair(addrA, addrB);
      if (addr && addr !== ethers.ZeroAddress) {
        pairAddrCache.set(k, addr);
      }
      return addr || ethers.ZeroAddress;
    } catch (_) {
      return ethers.ZeroAddress;
    }
  }

  async function getPairReserves(addrA, addrB, includeUserLp = false) {
    const prov = getReadProvider();
    if (!prov || !NET.factory) return null;
    const pairAddr = await getPairAddress(addrA, addrB);
    if (!pairAddr || pairAddr === ethers.ZeroAddress) {
      return {
        pairAddr: ethers.ZeroAddress,
        reserveA: 0n,
        reserveB: 0n,
        totalSupply: 0n,
        lpBalance: 0n,
        isA0: false
      };
    }
    try {
      const pair = new ethers.Contract(pairAddr, PAIR_ABI, prov);
      const calls = [pair.token0(), pair.getReserves()];
      if (includeUserLp) {
        calls.push(pair.totalSupply());
        if (state.account && state.chainOk) {
          calls.push(pair.balanceOf(state.account));
        }
      }
      const res = await Promise.all(calls);
      const token0 = res[0];
      const [r0, r1] = res[1];
      const isA0 = token0.toLowerCase() === addrA.toLowerCase();
      return {
        pairAddr,
        reserveA: isA0 ? r0 : r1,
        reserveB: isA0 ? r1 : r0,
        totalSupply: includeUserLp ? res[2] : 0n,
        lpBalance: includeUserLp && res[3] !== undefined ? res[3] : 0n,
        isA0
      };
    } catch (_) {
      return null;
    }
  }

  function candidatePaths(fromTok, toTok) {
    const a = tokenAddress(fromTok);
    const b = tokenAddress(toTok);
    if (!a || !b || a.toLowerCase() === b.toLowerCase()) return [];

    const paths = [[a, b]];
    const hubs = [NET.wmatic, NET.tokens.usdc, NET.tokens.usdt].filter(Boolean);
    const seen = new Set([`${a.toLowerCase()}_${b.toLowerCase()}`]);

    for (const h of hubs) {
      const hl = h.toLowerCase();
      if (hl === a.toLowerCase() || hl === b.toLowerCase()) continue;
      const key = `${a.toLowerCase()}_${hl}_${b.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      paths.push([a, h, b]);
    }
    return paths;
  }

  async function getQuoteDetails(fromTok, toTok, amount, mode = "exactIn") {
    const prov = getReadProvider();
    if (!swapReady() || !prov) return null;
    try {
      const candidates = candidatePaths(fromTok, toTok);
      if (!candidates.length) return null;
      const router = new ethers.Contract(NET.router, ROUTER_ABI, prov);

      const settled = await Promise.allSettled(candidates.map(async (path) => {
        const amounts = mode === "exactOut"
          ? await router.getAmountsIn(amount, path)
          : await router.getAmountsOut(amount, path);
        return { path, amountIn: amounts[0], amountOut: amounts[amounts.length - 1] };
      }));

      let best = null;
      for (const r of settled) {
        if (r.status !== "fulfilled") continue;
        const v = r.value;
        if (!v || v.amountIn <= 0n || v.amountOut <= 0n) continue;
        if (!best) {
          best = v;
        } else if (mode === "exactOut" ? v.amountIn < best.amountIn : v.amountOut > best.amountOut) {
          best = v;
        }
      }
      if (!best) return null;

      const hopPromises = [];
      for (let i = 0; i < best.path.length - 1; i++) {
        hopPromises.push(getPairReserves(best.path[i], best.path[i + 1], false));
      }
      const hops = await Promise.all(hopPromises);

      let priceImpactPct = null;
      if (hops.every((h) => h && h.reserveA > 0n && h.reserveB > 0n)) {
        let expectedAfterFee = Number(best.amountIn);
        for (const h of hops) {
          expectedAfterFee = expectedAfterFee * 0.997 * (Number(h.reserveB) / Number(h.reserveA));
        }
        if (expectedAfterFee > 0) {
          priceImpactPct = Math.max(0, (1 - Number(best.amountOut) / expectedAfterFee) * 100);
        }
      }
      const direct = best.path.length === 2;
      const viaSymbol = direct ? "" : tokenMetaByAddress(best.path[1]).symbol;
      return { amountIn: best.amountIn, amountOut: best.amountOut, path: best.path, direct, viaSymbol, priceImpactPct, mode };
    } catch (_) {
      return null;
    }
  }

  async function refreshBalances() {
    const fromTok = tokenByKey($("fromToken").value);
    const toTok = tokenByKey($("toToken").value);
    const liqA = tokenByKey($("liqTokenA").value);
    const liqB = tokenByKey($("liqTokenB").value);
    const balLbl = t("balance");

    if (!state.account || !state.chainOk) {
      state.fromBalance = null;
      state.toBalance = null;
      state.nativeBalance = null;
      $("balFrom").textContent = `${balLbl}: —`;
      $("balTo").textContent = `${balLbl}: —`;
      $("liqBalA").textContent = `${balLbl}: —`;
      $("liqBalB").textContent = `${balLbl}: —`;
      updateSwapButtonState();
      renderPortfolio();
      return;
    }

    const [fromDec, toDec, decA, decB, fromBal, toBal, polBal, balA, balB] = await Promise.all([
      fromTok ? getDecimals(fromTok) : 18,
      toTok ? getDecimals(toTok) : 18,
      liqA ? getDecimals(liqA) : 18,
      liqB ? getDecimals(liqB) : 18,
      fromTok ? balanceOf(fromTok) : null,
      toTok ? balanceOf(toTok) : null,
      balanceOf(NATIVE),
      liqA ? balanceOf(liqA) : null,
      liqB ? balanceOf(liqB) : null
    ]);

    state.fromBalance = fromBal;
    state.toBalance = toBal;
    state.nativeBalance = polBal;

    $("balFrom").textContent = fromBal !== null ? `${balLbl}: ${fmt(fromBal, 4, fromDec)}` : `${balLbl}: —`;
    $("balTo").textContent = toBal !== null ? `${balLbl}: ${fmt(toBal, 4, toDec)}` : `${balLbl}: —`;
    $("liqBalA").textContent = liqA && balA !== null ? `${balLbl}: ${fmt(balA, 4, decA)} ${liqA.symbol}` : `${balLbl}: —`;
    $("liqBalB").textContent = liqB && balB !== null ? `${balLbl}: ${fmt(balB, 4, decB)} ${liqB.symbol}` : `${balLbl}: —`;

    updateSwapButtonState();
    renderPortfolio();
  }

  function updateSwapModeTags() {
    const hasIn = Boolean(String($("amount").value || "").trim());
    const hasOut = Boolean(String($("amountOut").value || "").trim());
    if (!hasIn && !hasOut) {
      $("inModeTag").textContent = "";
      $("outModeTag").textContent = "";
      return;
    }
    if (state.swapMode === "exactOut") {
      $("inModeTag").textContent = t("modeEst");
      $("outModeTag").textContent = t("modeExactOut");
    } else {
      $("inModeTag").textContent = t("modeExactIn");
      $("outModeTag").textContent = t("modeEst");
    }
  }

  function updateSwapButtonState() {
    const btn = $("swapBtn");
    if (state.busy) return;

    const fromTok = tokenByKey($("fromToken").value);
    const q = state.lastQuote;
    const rawIn = String($("amount").value || "").trim();
    const rawOut = String($("amountOut").value || "").trim();

    if (!swapReady()) {
      btn.disabled = true;
      btn.textContent = t("btnNoCfg");
      return;
    }

    if ((rawIn || rawOut) && !q && $("quoteBox").classList.contains("warn") && /liquidez|liquidity/i.test($("quoteBox").textContent)) {
      btn.disabled = true;
      btn.textContent = t("btnNoLiq");
      return;
    }

    if (state.account && state.chainOk && q && fromTok && state.fromBalance !== null) {
      const bps = state.slippageBps;
      const requiredIn = q.mode === "exactOut"
        ? (q.amountIn * (10000n + bps)) / 10000n
        : q.amountIn;
      if (requiredIn > state.fromBalance) {
        btn.disabled = true;
        btn.textContent = t("btnInsufficient", { sym: fromTok.symbol });
        return;
      }
    }

    btn.disabled = false;
    btn.textContent = state.swapMode === "exactOut" && q ? t("btnSwapExactOut") : t("btnSwap");
  }

  async function refreshQuote(silent = false) {
    const seq = ++state.quoteSeq;
    const box = $("quoteBox");
    const fromTok = tokenByKey($("fromToken").value);
    const toTok = tokenByKey($("toToken").value);
    const mode = state.swapMode;
    const raw = mode === "exactOut" ? $("amountOut").value : $("amount").value;

    updateSwapModeTags();

    if (!silent) {
      state.lastQuote = null;
      box.classList.remove("warn", "danger");
      $("inUsd").textContent = "";
      $("outUsd").textContent = "";
    }

    if (!swapReady()) {
      box.textContent = t("btnNoCfg");
      box.classList.add("warn");
      renderRouteAndGas(null);
      updateSwapButtonState();
      return;
    }
    if (!fromTok || !toTok || fromTok.key === toTok.key || !String(raw).trim()) {
      if (mode === "exactIn") $("amountOut").value = "";
      else $("amount").value = "";
      state.lastQuote = null;
      box.textContent = t("quoteDefault");
      box.classList.remove("warn", "danger");
      $("inUsd").textContent = "";
      $("outUsd").textContent = "";
      renderRouteAndGas(null);
      updateSwapModeTags();
      updateSwapButtonState();
      return;
    }

    const [fromDec, toDec] = await Promise.all([getDecimals(fromTok), getDecimals(toTok), fetchPolUsd(false)]);
    if (seq !== state.quoteSeq) return;

    let parsedAmt;
    try {
      parsedAmt = parseAmount(raw, mode === "exactOut" ? toDec : fromDec);
    } catch (_) {
      box.textContent = t("quoteInvalid");
      box.classList.add("warn");
      state.lastQuote = null;
      renderRouteAndGas(null);
      updateSwapButtonState();
      return;
    }
    if (parsedAmt <= 0n) {
      box.textContent = t("quoteGtZero");
      state.lastQuote = null;
      renderRouteAndGas(null);
      updateSwapButtonState();
      return;
    }

    if (!silent) {
      box.textContent = t("quoteLoading");
    }

    const quote = await getQuoteDetails(fromTok, toTok, parsedAmt, mode);
    if (seq !== state.quoteSeq) return;

    if (!quote || quote.amountIn === 0n || quote.amountOut === 0n) {
      if (mode === "exactIn") $("amountOut").value = "";
      else $("amount").value = "";
      state.lastQuote = null;
      box.textContent = mode === "exactOut" ? t("quoteTooBig") : t("quoteNoLiq");
      box.classList.add("warn");
      box.classList.remove("danger");
      renderRouteAndGas(null);
      updateSwapButtonState();
      return;
    }

    state.lastQuote = { ...quote, fromTok, toTok, fromDec, toDec };

    if (mode === "exactIn") {
      $("amountOut").value = formatInputAmount(quote.amountOut, toDec, 6);
    } else {
      $("amount").value = formatInputAmount(quote.amountIn, fromDec, 6);
    }
    updateSwapModeTags();

    const inUsd = estimateTokenUsd(fromTok, quote.amountIn, fromDec);
    const outUsd = estimateTokenUsd(toTok, quote.amountOut, toDec);
    $("inUsd").textContent = inUsd !== null ? `≈ ${fmtUsd(inUsd)}` : "";
    $("outUsd").textContent = outUsd !== null ? `≈ ${fmtUsd(outUsd)}` : "";

    const bps = state.slippageBps;
    const slipPctStr = fmtNum(Number(bps) / 100, 2);
    const inNum = Number(ethers.formatUnits(quote.amountIn, fromDec));
    const outNum = Number(ethers.formatUnits(quote.amountOut, toDec));
    const rate = inNum > 0 ? outNum / inNum : 0;

    const via = quote.direct
      ? (fromTok.native || toTok.native ? "" : t("directPair"))
      : t("viaToken", { sym: quote.viaSymbol || "POL" });

    let line1, line2;
    if (mode === "exactOut") {
      const maxIn = (quote.amountIn * (10000n + bps)) / 10000n;
      const usdPart = inUsd !== null ? ` (${fmtUsd(inUsd)})` : "";
      line1 = t("costApprox", { val: fmt(quote.amountIn, 6, fromDec), sym: fromTok.symbol, usd: usdPart, via });
      line2 = `1 ${fromTok.symbol} = ${fmtNum(rate, 6)} ${toTok.symbol} · ${t("maxSent", { val: fmt(maxIn, 4, fromDec), slip: slipPctStr })}`;
    } else {
      const minOut = (quote.amountOut * (10000n - bps)) / 10000n;
      const usdPart = outUsd !== null ? ` (${fmtUsd(outUsd)})` : "";
      line1 = `≈ ${fmt(quote.amountOut, 6, toDec)} ${toTok.symbol}${usdPart}${via}`;
      line2 = `1 ${fromTok.symbol} = ${fmtNum(rate, 6)} ${toTok.symbol} · ${t("minRecv", { val: fmt(minOut, 4, toDec), slip: slipPctStr })}`;
    }

    const lines = [line1, line2];
    box.classList.remove("warn", "danger");

    if (quote.priceImpactPct !== null) {
      const piStr = quote.priceImpactPct < 0.01
        ? (state.lang === "en" ? "<0.01%" : "<0,01%")
        : fmtNum(quote.priceImpactPct, 2) + "%";
      if (quote.priceImpactPct >= 15) {
        lines.push(t("impactDanger", { pi: piStr }));
        box.classList.add("danger");
      } else if (quote.priceImpactPct >= 5) {
        lines.push(t("impactWarn", { pi: piStr }));
        box.classList.add("warn");
      } else {
        lines.push(t("impactOk", { pi: piStr }));
      }
    }

    box.textContent = lines.join("\n");
    renderRouteAndGas(quote);
    updateSwapButtonState();
  }

  const debouncedRefreshQuote = debounce(() => refreshQuote(false), 250);

  async function refreshAll() {
    await Promise.all([refreshBalances(), refreshPoolInfo(), loadAllPools(), loadFarm()]);
    await refreshQuote(true);
  }

  // ---------- Troca ----------

  async function approveForSpender(tokenAddress, spender, symbol, requiredAmount) {
    const token = new ethers.Contract(tokenAddress, ERC20_ABI, state.signer);
    const allowance = await token.allowance(state.account, spender);
    if (allowance < requiredAmount) {
      const exact = $("exactApprove").checked;
      const approveVal = exact ? requiredAmount : ethers.MaxUint256;
      setStatus(state.lang === "en"
        ? `Approving ${symbol} in wallet${exact ? " (exact amount)" : ""}…`
        : `Aprovando ${symbol} na carteira${exact ? " (valor exato)" : ""}…`);
      const approveTx = await token.approve(spender, approveVal);
      await approveTx.wait();
    }
  }

  async function approveIfNeeded(tokenAddress, symbol, requiredAmount) {
    return approveForSpender(tokenAddress, NET.router, symbol, requiredAmount);
  }

  async function doSwap() {
    if (state.busy) return;
    if (!swapReady()) {
      setStatus(t("btnNoCfg"), "err");
      return;
    }
    if (!state.account) {
      setStatus(state.lang === "en" ? "Connect your wallet first." : "Conecte a carteira primeiro.", "err");
      return;
    }
    if (!(await ensureNetwork())) return;

    const fromTok = tokenByKey($("fromToken").value);
    const toTok = tokenByKey($("toToken").value);
    if (!fromTok || !toTok || fromTok.key === toTok.key) {
      setStatus(state.lang === "en" ? "Select different tokens." : "Selecione moedas diferentes para trocar.", "err");
      return;
    }

    const mode = state.swapMode;
    const [fromDec, toDec] = await Promise.all([getDecimals(fromTok), getDecimals(toTok)]);
    let parsedAmt;
    try {
      parsedAmt = parseAmount(mode === "exactOut" ? $("amountOut").value : $("amount").value, mode === "exactOut" ? toDec : fromDec);
    } catch (_) {
      setStatus(t("quoteInvalid"), "err");
      return;
    }
    if (parsedAmt <= 0n) {
      setStatus(t("quoteGtZero"), "err");
      return;
    }

    const quote = await getQuoteDetails(fromTok, toTok, parsedAmt, mode);
    if (!quote || quote.amountIn === 0n || quote.amountOut === 0n) {
      setStatus(t("btnNoLiq"), "err");
      return;
    }

    const bps = state.slippageBps;
    const requiredIn = mode === "exactOut"
      ? (quote.amountIn * (10000n + bps)) / 10000n
      : quote.amountIn;

    const currentBal = await balanceOf(fromTok);
    if (currentBal !== null && requiredIn > currentBal) {
      setStatus(t("btnInsufficient", { sym: fromTok.symbol }), "err");
      return;
    }

    if (quote.priceImpactPct !== null && quote.priceImpactPct >= 15) {
      const pi = fmtNum(quote.priceImpactPct, 2);
      const confirmMsg = state.lang === "en"
        ? `Warning: this swap has a ${pi}% price impact. You will receive significantly less than market price. Continue anyway?`
        : `Atenção: esta troca tem impacto no preço de ${pi}%. Você receberá bem menos do que o preço de mercado. Deseja continuar mesmo assim?`;
      if (!window.confirm(confirmMsg)) return;
    }

    const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);

    state.busy = true;
    const btn = $("swapBtn");
    btn.disabled = true;

    try {
      const router = new ethers.Contract(NET.router, ROUTER_ABI, state.signer);
      const useFot = $("feeOnTransfer") && $("feeOnTransfer").checked;
      let tx;

      if (mode === "exactOut" && !useFot) {
        const amountOut = quote.amountOut;
        const amountInMax = requiredIn;
        if (fromTok.native) {
          setStatus(state.lang === "en" ? "Confirm swap (exact output) in wallet…" : "Confirme a troca (saída exata) na carteira…");
          tx = await router.swapETHForExactTokens(amountOut, quote.path, state.account, deadline, { value: amountInMax });
        } else {
          await approveIfNeeded(fromTok.address, fromTok.symbol, amountInMax);
          setStatus(state.lang === "en" ? "Confirm swap (exact output) in wallet…" : "Confirme a troca (saída exata) na carteira…");
          tx = toTok.native
            ? await router.swapTokensForExactETH(amountOut, amountInMax, quote.path, state.account, deadline)
            : await router.swapTokensForExactTokens(amountOut, amountInMax, quote.path, state.account, deadline);
        }
      } else {
        const amountIn = quote.amountIn;
        const minOut = (quote.amountOut * (10000n - bps)) / 10000n;
        if (fromTok.native) {
          setStatus(state.lang === "en" ? "Confirm swap in wallet…" : "Confirme a troca na carteira…");
          tx = useFot
            ? await router.swapExactETHForTokensSupportingFeeOnTransferTokens(minOut, quote.path, state.account, deadline, { value: amountIn })
            : await router.swapExactETHForTokens(minOut, quote.path, state.account, deadline, { value: amountIn });
        } else {
          await approveIfNeeded(fromTok.address, fromTok.symbol, amountIn);
          setStatus(state.lang === "en" ? "Confirm swap in wallet…" : "Confirme a troca na carteira…");
          if (toTok.native) {
            tx = useFot
              ? await router.swapExactTokensForETHSupportingFeeOnTransferTokens(amountIn, minOut, quote.path, state.account, deadline)
              : await router.swapExactTokensForETH(amountIn, minOut, quote.path, state.account, deadline);
          } else {
            tx = useFot
              ? await router.swapExactTokensForTokensSupportingFeeOnTransferTokens(amountIn, minOut, quote.path, state.account, deadline)
              : await router.swapExactTokensForTokens(amountIn, minOut, quote.path, state.account, deadline);
          }
        }
      }

      setStatus(state.lang === "en" ? "Transaction sent, waiting for confirmation…" : "Transação enviada, aguardando confirmação…");
      const receipt = await tx.wait();

      addHistory(
        `${fromTok.emoji} ${fmt(quote.amountIn, 6, fromDec)} ${fromTok.symbol} → ${toTok.emoji} ${fmt(quote.amountOut, 6, toDec)} ${toTok.symbol}`,
        receipt.hash
      );
      setStatus(state.lang === "en" ? "Swap confirmed!" : "Troca concluída!", "ok", NET.explorer + "/tx/" + receipt.hash);
      $("amount").value = "";
      $("amountOut").value = "";
      state.lastQuote = null;
      await refreshAll();
    } catch (err) {
      setStatus(friendlyError(err), "err");
    } finally {
      state.busy = false;
      updateSwapButtonState();
    }
  }

  // ---------- Liquidez Flexível A/B (POL ou ERC-20/ERC-20) ----------

  function updateLiqLabels() {
    const tokA = tokenByKey($("liqTokenA").value);
    const tokB = tokenByKey($("liqTokenB").value);
    $("lblLiqAmtA").textContent = tokA ? t("qtyOf", { sym: tokA.symbol }) : "Token A:";
    $("lblLiqAmtB").textContent = tokB ? t("qtyOf", { sym: tokB.symbol }) : "Token B:";
  }

  function setLiqPair(keyA, keyB, subtab) {
    if (keyA && keyB && keyA === keyB) keyB = keyA === "pol" ? CFG.signos[0].key : "pol";
    $("liqTokenA").value = keyA;
    $("liqTokenB").value = keyB;
    state.prevLiqA = $("liqTokenA").value;
    state.prevLiqB = $("liqTokenB").value;
    $("liqAmountA").value = "";
    $("liqAmountB").value = "";
    updateLiqLabels();
    if (subtab) switchLiqSubtab(subtab);
    switchTab("liq");
  }

  async function refreshPoolInfo() {
    const seq = ++state.poolSeq;
    const box = $("poolInfo");
    const tokA = tokenByKey($("liqTokenA").value);
    const tokB = tokenByKey($("liqTokenB").value);
    const addrA = tokenAddress(tokA);
    const addrB = tokenAddress(tokB);

    updateLiqLabels();
    box.classList.remove("warn");
    state.pool = null;

    if (!tokA || !tokB || tokA.key === tokB.key || !addrA || !addrB || !NET.factory) {
      box.textContent = t("btnNoCfg");
      box.classList.add("warn");
      updateRemovePreview();
      return;
    }

    box.textContent = t("poolLoadingPair", { a: tokA.symbol, b: tokB.symbol });

    const [decA, decB, info] = await Promise.all([
      getDecimals(tokA),
      getDecimals(tokB),
      getPairReserves(addrA, addrB, true),
      fetchPolUsd(false)
    ]);
    if (seq !== state.poolSeq) return;

    if (!info) {
      box.textContent = state.lang === "en" ? "Could not load pool reserves right now." : "Não foi possível ler as reservas da pool agora.";
      box.classList.add("warn");
      updateRemovePreview();
      return;
    }

    state.pool = {
      tokA,
      tokB,
      addrA,
      addrB,
      decA,
      decB,
      pairAddr: info.pairAddr,
      reserveA: info.reserveA,
      reserveB: info.reserveB,
      totalSupply: info.totalSupply,
      lpBalance: info.lpBalance
    };

    if (info.reserveA > 0n && info.reserveB > 0n) {
      const numA = Number(ethers.formatUnits(info.reserveA, decA));
      const numB = Number(ethers.formatUnits(info.reserveB, decB));
      const priceAperB = numB > 0 ? numA / numB : 0;

      const usdA = estimateTokenUsd(tokA, info.reserveA, decA);
      const usdB = estimateTokenUsd(tokB, info.reserveB, decB);
      let tvlUsd = "";
      if (usdA !== null && usdB !== null) tvlUsd = ` · TVL ≈ ${fmtUsd(usdA + usdB)}`;
      else if (usdB !== null) tvlUsd = ` · TVL ≈ ${fmtUsd(usdB * 2)}`;
      else if (usdA !== null) tvlUsd = ` · TVL ≈ ${fmtUsd(usdA * 2)}`;

      const lines = [
        `Pool ${tokA.symbol}/${tokB.symbol}: ${fmt(info.reserveA, 4, decA)} ${tokA.symbol} + ${fmt(info.reserveB, 4, decB)} ${tokB.symbol}${tvlUsd}`,
        t("poolCurPricePair", { price: fmtNum(priceAperB, 4), a: tokA.symbol, b: tokB.symbol })
      ];

      if (state.account && state.chainOk) {
        if (info.lpBalance > 0n && info.totalSupply > 0n) {
          const sharePct = (Number(info.lpBalance) / Number(info.totalSupply)) * 100;
          const myA = (info.lpBalance * info.reserveA) / info.totalSupply;
          const myB = (info.lpBalance * info.reserveB) / info.totalSupply;
          lines.push(t("poolMyPosPair", {
            pct: fmtNum(sharePct, 2),
            amtA: fmt(myA, 4, decA),
            a: tokA.symbol,
            amtB: fmt(myB, 4, decB),
            b: tokB.symbol
          }));
        } else {
          lines.push(t("poolNoLp"));
        }
      }
      box.textContent = lines.join("\n");
    } else {
      box.textContent = t("poolNoLiqPair", { a: tokA.symbol, b: tokB.symbol });
      box.classList.add("warn");
    }

    updateLiqPrice();
    updateRemovePreview();
  }

  function hasActiveReserves() {
    return Boolean(state.pool && state.pool.reserveA > 0n && state.pool.reserveB > 0n);
  }

  function syncLiqFromA() {
    if (hasActiveReserves()) {
      const raw = $("liqAmountA").value;
      if (!String(raw).trim()) {
        $("liqAmountB").value = "";
      } else {
        try {
          const amtA = parseAmount(raw, state.pool.decA);
          if (amtA > 0n) {
            const amtB = (amtA * state.pool.reserveB) / state.pool.reserveA;
            $("liqAmountB").value = formatInputAmount(amtB, state.pool.decB, Math.min(6, state.pool.decB));
          }
        } catch (_) {
          // ignore
        }
      }
    }
    updateLiqPrice();
  }

  function syncLiqFromB() {
    if (hasActiveReserves()) {
      const raw = $("liqAmountB").value;
      if (!String(raw).trim()) {
        $("liqAmountA").value = "";
      } else {
        try {
          const amtB = parseAmount(raw, state.pool.decB);
          if (amtB > 0n) {
            const amtA = (amtB * state.pool.reserveA) / state.pool.reserveB;
            $("liqAmountA").value = formatInputAmount(amtA, state.pool.decA, Math.min(6, state.pool.decA));
          }
        } catch (_) {
          // ignore
        }
      }
    }
    updateLiqPrice();
  }

  function updateLiqPrice() {
    const hint = $("liqPriceHint");
    const tokA = tokenByKey($("liqTokenA").value);
    const tokB = tokenByKey($("liqTokenB").value);
    if (!tokA || !tokB) {
      hint.textContent = "";
      return;
    }

    if (hasActiveReserves()) {
      hint.textContent = t("poolAutoPropPair", { a: tokA.symbol, b: tokB.symbol });
      return;
    }

    const amtA = Number($("liqAmountA").value);
    const amtB = Number($("liqAmountB").value);
    if (amtA > 0 && amtB > 0) {
      hint.textContent = t("poolInitPricePair", { price: fmtNum(amtA / amtB, 4), a: tokA.symbol, b: tokB.symbol });
    } else {
      hint.textContent = t("poolFirstHint");
    }
  }

  async function addLiquidity() {
    if (state.busy) return;
    if (!state.account) {
      setStatus(state.lang === "en" ? "Connect your wallet first." : "Conecte a carteira primeiro.", "err");
      return;
    }
    if (!(await ensureNetwork())) return;

    const tokA = tokenByKey($("liqTokenA").value);
    const tokB = tokenByKey($("liqTokenB").value);
    if (!NET.router || !tokA || !tokB || tokA.key === tokB.key) {
      setStatus(t("btnNoCfg"), "err");
      return;
    }

    const [decA, decB] = await Promise.all([getDecimals(tokA), getDecimals(tokB)]);
    let amtA, amtB;
    try {
      amtA = parseAmount($("liqAmountA").value, decA);
      amtB = parseAmount($("liqAmountB").value, decB);
    } catch (_) {
      setStatus(state.lang === "en" ? "Enter both amounts." : "Informe os dois valores.", "err");
      return;
    }
    if (amtA <= 0n || amtB <= 0n) {
      setStatus(t("quoteGtZero"), "err");
      return;
    }

    const bps = state.slippageBps;
    const minA = (amtA * (10000n - bps)) / 10000n;
    const minB = (amtB * (10000n - bps)) / 10000n;
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);

    state.busy = true;
    $("addLiqBtn").disabled = true;
    try {
      const router = new ethers.Contract(NET.router, ROUTER_ABI, state.signer);
      let tx;

      if (tokA.native || tokB.native) {
        const ercTok = tokA.native ? tokB : tokA;
        const ercAmt = tokA.native ? amtB : amtA;
        const ercMin = tokA.native ? minB : minA;
        const polAmt = tokA.native ? amtA : amtB;
        const polMin = tokA.native ? minA : minB;

        await approveIfNeeded(ercTok.address, ercTok.symbol, ercAmt);
        setStatus(state.lang === "en" ? "Confirm liquidity in wallet…" : "Confirme a liquidez na carteira…");
        tx = await router.addLiquidityETH(
          ercTok.address, ercAmt, ercMin, polMin, state.account, deadline, { value: polAmt }
        );
      } else {
        await approveIfNeeded(tokA.address, tokA.symbol, amtA);
        await approveIfNeeded(tokB.address, tokB.symbol, amtB);
        setStatus(state.lang === "en" ? "Confirm liquidity in wallet…" : "Confirme a liquidez na carteira…");
        tx = await router.addLiquidity(
          tokA.address, tokB.address, amtA, amtB, minA, minB, state.account, deadline
        );
      }

      setStatus(state.lang === "en" ? "Transaction sent, waiting for confirmation…" : "Transação enviada, aguardando confirmação…");
      const receipt = await tx.wait();

      addHistory(`💧 ${t("tabLiq")}: ${fmt(amtA, 4, decA)} ${tokA.symbol} + ${fmt(amtB, 4, decB)} ${tokB.symbol}`, receipt.hash);
      setStatus(state.lang === "en" ? "Liquidity added!" : "Liquidez adicionada!", "ok", NET.explorer + "/tx/" + receipt.hash);
      $("liqAmountA").value = "";
      $("liqAmountB").value = "";
      await refreshAll();
    } catch (err) {
      setStatus(friendlyError(err), "err");
    } finally {
      state.busy = false;
      $("addLiqBtn").disabled = false;
      updateLiqPrice();
    }
  }

  function updateRemovePreview() {
    const pct = Number($("removePctRange").value);
    $("removePctLabel").textContent = `${pct}%`;
    document.querySelectorAll(".pct-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.pct) === pct);
    });

    const preview = $("removePreview");
    const btn = $("removeLiqBtn");
    preview.classList.remove("warn", "danger");

    if (!state.account) {
      preview.textContent = t("remConnect");
      btn.disabled = false;
      return;
    }
    if (!state.chainOk) {
      preview.textContent = t("remWrongNet", { net: NET.name });
      preview.classList.add("warn");
      btn.disabled = false;
      return;
    }

    const p = state.pool;
    if (!p || p.pairAddr === ethers.ZeroAddress || p.lpBalance <= 0n || p.totalSupply <= 0n) {
      preview.textContent = t("remNoLp");
      preview.classList.add("warn");
      btn.disabled = true;
      return;
    }

    const lpToBurn = pct === 100 ? p.lpBalance : (p.lpBalance * BigInt(pct)) / 100n;
    const estA = (lpToBurn * p.reserveA) / p.totalSupply;
    const estB = (lpToBurn * p.reserveB) / p.totalSupply;
    const bps = state.slippageBps;
    const minA = (estA * (10000n - bps)) / 10000n;
    const minB = (estB * (10000n - bps)) / 10000n;

    const usdA = estimateTokenUsd(p.tokA, estA, p.decA);
    const usdB = estimateTokenUsd(p.tokB, estB, p.decB);
    let estUsd = "";
    if (usdA !== null && usdB !== null) estUsd = ` (${fmtUsd(usdA + usdB)})`;
    else if (usdB !== null) estUsd = ` (${fmtUsd(usdB * 2)})`;
    else if (usdA !== null) estUsd = ` (${fmtUsd(usdA * 2)})`;

    preview.textContent = [
      t("remEstPair", { amtA: fmt(estA, 4, p.decA), a: p.tokA.symbol, amtB: fmt(estB, 4, p.decB), b: p.tokB.symbol, usd: estUsd }),
      t("remMinPair", { slip: fmtNum(Number(bps) / 100, 2), amtA: fmt(minA, 4, p.decA), a: p.tokA.symbol, amtB: fmt(minB, 4, p.decB), b: p.tokB.symbol })
    ].join("\n");
    btn.disabled = lpToBurn <= 0n;
  }

  async function removeLiquidity() {
    if (state.busy) return;
    if (!state.account) {
      setStatus(state.lang === "en" ? "Connect your wallet first." : "Conecte a carteira primeiro.", "err");
      return;
    }
    if (!(await ensureNetwork())) return;

    await refreshPoolInfo();
    const p = state.pool;
    if (!p || p.pairAddr === ethers.ZeroAddress || p.lpBalance <= 0n || p.totalSupply <= 0n) {
      setStatus(t("remNoLp"), "err");
      return;
    }

    const pct = Number($("removePctRange").value);
    const lpToBurn = pct === 100 ? p.lpBalance : (p.lpBalance * BigInt(pct)) / 100n;
    if (lpToBurn <= 0n) {
      setStatus(t("quoteGtZero"), "err");
      return;
    }

    const estA = (lpToBurn * p.reserveA) / p.totalSupply;
    const estB = (lpToBurn * p.reserveB) / p.totalSupply;
    const bps = state.slippageBps;
    const minA = (estA * (10000n - bps)) / 10000n;
    const minB = (estB * (10000n - bps)) / 10000n;
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);

    state.busy = true;
    $("removeLiqBtn").disabled = true;
    try {
      await approveIfNeeded(p.pairAddr, `LP ${p.tokA.symbol}/${p.tokB.symbol}`, lpToBurn);

      setStatus(state.lang === "en" ? "Confirm liquidity removal in wallet…" : "Confirme a remoção de liquidez na carteira…");
      const router = new ethers.Contract(NET.router, ROUTER_ABI, state.signer);
      const useFot = $("feeOnTransfer") && $("feeOnTransfer").checked;
      let tx;
      if (p.tokA.native || p.tokB.native) {
        const ercTok = p.tokA.native ? p.tokB : p.tokA;
        const ercMin = p.tokA.native ? minB : minA;
        const polMin = p.tokA.native ? minA : minB;
        tx = useFot
          ? await router.removeLiquidityETHSupportingFeeOnTransferTokens(ercTok.address, lpToBurn, ercMin, polMin, state.account, deadline)
          : await router.removeLiquidityETH(ercTok.address, lpToBurn, ercMin, polMin, state.account, deadline);
      } else {
        tx = await router.removeLiquidity(p.tokA.address, p.tokB.address, lpToBurn, minA, minB, state.account, deadline);
      }

      setStatus(state.lang === "en" ? "Transaction sent, waiting for confirmation…" : "Transação enviada, aguardando confirmação…");
      const receipt = await tx.wait();

      addHistory(
        `🔥 ${t("subRemove")} (${pct}%): ≈ ${fmt(estA, 4, p.decA)} ${p.tokA.symbol} + ${fmt(estB, 4, p.decB)} ${p.tokB.symbol}`,
        receipt.hash
      );
      setStatus(state.lang === "en" ? "Liquidity removed!" : "Liquidez removida!", "ok", NET.explorer + "/tx/" + receipt.hash);
      await refreshAll();
    } catch (err) {
      setStatus(friendlyError(err), "err");
    } finally {
      state.busy = false;
      updateRemovePreview();
    }
  }

  // ---------- Painel Pools / Mercado (Multicall3 + Chainlink) ----------

  async function loadAllPools(forceOracle = false) {
    const seq = ++state.poolsSeq;
    const prov = getReadProvider();
    const tokens = configuredErc20Tokens();

    if (!prov || !NET.factory || !tokens.length) {
      state.poolsData = [];
      state.poolsMap.clear();
      renderPools();
      renderPortfolio();
      return;
    }

    const withUser = Boolean(state.account && state.chainOk);

    try {
      let rows = [];

      if (NET.multicall3) {
        const mc = new ethers.Contract(NET.multicall3, MULTICALL3_ABI, prov);

        const calls1 = [];
        let oracleIdx = -1;
        if (NET.polUsdFeed) {
          oracleIdx = calls1.length;
          calls1.push({
            target: NET.polUsdFeed,
            allowFailure: true,
            callData: aggIface.encodeFunctionData("latestRoundData")
          });
        }
        const pairIdxStart = calls1.length;
        for (const tk of tokens) {
          calls1.push({
            target: NET.factory,
            allowFailure: true,
            callData: factoryIface.encodeFunctionData("getPair", [tk.address, NET.wmatic])
          });
        }
        const balIdxStart = calls1.length;
        if (withUser) {
          for (const tk of tokens) {
            calls1.push({
              target: tk.address,
              allowFailure: true,
              callData: erc20Iface.encodeFunctionData("balanceOf", [state.account])
            });
          }
        }

        const res1 = await mc.aggregate3(calls1);
        if (seq !== state.poolsSeq) return;

        if (oracleIdx >= 0 && res1[oracleIdx].success) {
          try {
            const decoded = aggIface.decodeFunctionResult("latestRoundData", res1[oracleIdx].returnData);
            const answer = Number(decoded[1]);
            if (Number.isFinite(answer) && answer > 0) {
              state.polUsd = answer / 1e8;
              state.polUsdTs = Date.now();
            }
          } catch (_) {
            // ignore
          }
        }

        const pairAddrs = tokens.map((tk, i) => {
          const item = res1[pairIdxStart + i];
          if (!item || !item.success) return ethers.ZeroAddress;
          try {
            const [addr] = factoryIface.decodeFunctionResult("getPair", item.returnData);
            if (addr && addr !== ethers.ZeroAddress) {
              pairAddrCache.set(pairKey(tk.address, NET.wmatic), addr);
            }
            return addr || ethers.ZeroAddress;
          } catch (_) {
            return ethers.ZeroAddress;
          }
        });

        const tokenBalances = tokens.map((_, i) => {
          if (!withUser) return 0n;
          const item = res1[balIdxStart + i];
          if (!item || !item.success) return 0n;
          try {
            return erc20Iface.decodeFunctionResult("balanceOf", item.returnData)[0];
          } catch (_) {
            return 0n;
          }
        });

        const calls2 = [];
        const callMap = [];
        pairAddrs.forEach((pAddr, i) => {
          if (!pAddr || pAddr === ethers.ZeroAddress) return;
          const base = calls2.length;
          calls2.push({ target: pAddr, allowFailure: true, callData: pairIface.encodeFunctionData("token0") });
          calls2.push({ target: pAddr, allowFailure: true, callData: pairIface.encodeFunctionData("getReserves") });
          calls2.push({ target: pAddr, allowFailure: true, callData: pairIface.encodeFunctionData("totalSupply") });
          if (withUser) {
            calls2.push({ target: pAddr, allowFailure: true, callData: pairIface.encodeFunctionData("balanceOf", [state.account]) });
          }
          callMap.push({ idx: i, base });
        });

        const res2 = calls2.length ? await mc.aggregate3(calls2) : [];
        if (seq !== state.poolsSeq) return;

        const detailsByIdx = new Map();
        for (const entry of callMap) {
          const rTok0 = res2[entry.base];
          const rRes = res2[entry.base + 1];
          const rSup = res2[entry.base + 2];
          const rLp = withUser ? res2[entry.base + 3] : null;
          let reserveToken = 0n;
          let reservePol = 0n;
          let totalSupply = 0n;
          let lpBalance = 0n;
          let token0IsSigno = false;
          try {
            if (rTok0.success && rRes.success) {
              const [t0] = pairIface.decodeFunctionResult("token0", rTok0.returnData);
              const [r0, r1] = pairIface.decodeFunctionResult("getReserves", rRes.returnData);
              token0IsSigno = t0.toLowerCase() === tokens[entry.idx].address.toLowerCase();
              reserveToken = token0IsSigno ? r0 : r1;
              reservePol = token0IsSigno ? r1 : r0;
            }
            if (rSup.success) {
              totalSupply = pairIface.decodeFunctionResult("totalSupply", rSup.returnData)[0];
            }
            if (rLp && rLp.success) {
              lpBalance = pairIface.decodeFunctionResult("balanceOf", rLp.returnData)[0];
            }
          } catch (_) {
            // keep zeros
          }
          detailsByIdx.set(entry.idx, { reserveToken, reservePol, totalSupply, lpBalance, token0IsSigno });
        }

        rows = tokens.map((tok, i) => {
          const d = detailsByIdx.get(i) || { reserveToken: 0n, reservePol: 0n, totalSupply: 0n, lpBalance: 0n, token0IsSigno: false };
          const dec = decimalsCache.get(tok.address.toLowerCase()) ?? tok.decimals ?? 18;
          return {
            tok,
            decimals: dec,
            pairAddr: pairAddrs[i],
            token0IsSigno: d.token0IsSigno,
            reserveToken: d.reserveToken,
            reservePol: d.reservePol,
            totalSupply: d.totalSupply,
            lpBalance: d.lpBalance,
            tokenBalance: tokenBalances[i]
          };
        });
      } else {
        await fetchPolUsd(forceOracle);
        rows = await Promise.all(tokens.map(async (tok) => {
          const [dec, info, bal] = await Promise.all([
            getDecimals(tok),
            getPairReserves(tok.address, NET.wmatic, true),
            withUser ? balanceOf(tok) : Promise.resolve(0n)
          ]);
          return {
            tok,
            decimals: dec,
            pairAddr: info ? info.pairAddr : ethers.ZeroAddress,
            token0IsSigno: info ? info.isA0 : false,
            reserveToken: info ? info.reserveA : 0n,
            reservePol: info ? info.reserveB : 0n,
            totalSupply: info ? info.totalSupply : 0n,
            lpBalance: info ? info.lpBalance : 0n,
            tokenBalance: bal || 0n
          };
        }));
        if (seq !== state.poolsSeq) return;
      }

      rows.sort((a, b) => (b.reservePol > a.reservePol ? 1 : b.reservePol < a.reservePol ? -1 : 0));
      state.poolsData = rows;
      state.poolsMap = new Map(rows.map((r) => [r.tok.key, r]));
      updateMarketTicker();
    renderGuardianAndBurn();
      renderPools();
      renderRanking();
      renderFarm();
      renderPortfolio();
    } catch (_) {
      if (seq !== state.poolsSeq) return;
      $("totalTvlText").textContent = state.lang === "en" ? "Could not load pools right now." : "Não foi possível carregar as pools agora.";
    }
  }

  function switchLiqSubtab(subtab) {
    document.querySelectorAll("[data-liqtab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.liqtab === subtab);
    });
    const isAdd = subtab === "add";
    state.activeLiqTab = isAdd ? "add" : "remove";
    $("liq-add").hidden = !isAdd;
    $("liq-remove").hidden = isAdd;
    if (!isAdd) updateRemovePreview();
  }

  function switchPoolSubtab(subtab) {
    document.querySelectorAll("[data-pooltab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.pooltab === subtab);
    });
    const isRanking = subtab === "ranking";
    state.activePoolTab = isRanking ? "ranking" : "list";
    $("pools-view-list").hidden = isRanking;
    $("pools-view-ranking").hidden = !isRanking;
    if (isRanking) renderRanking();
  }

  function switchActSubtab(subtab) {
    document.querySelectorAll("[data-acttab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.acttab === subtab);
    });
    const isLocal = subtab === "local";
    state.activeActTab = subtab;
    $("act-local").hidden = !isLocal;
    $("act-onchain").hidden = isLocal;
    if (!isLocal && state.liveFromBlock === null) {
      loadLiveActivity(false);
    }
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tabName);
    });
    $("panel-swap").hidden = tabName !== "swap";
    $("panel-liq").hidden = tabName !== "liq";
    $("panel-pools").hidden = tabName !== "pools";
    $("panel-farm").hidden = tabName !== "farm";
    $("panel-portfolio").hidden = tabName !== "portfolio";
    updateDesc();
    if (tabName === "liq") {
      refreshPoolInfo();
      refreshBalances();
    } else if (tabName === "pools") {
      loadAllPools(false);
    } else if (tabName === "farm") {
      loadFarm();
    } else if (tabName === "portfolio") {
      renderPortfolio();
      if (state.account && state.chainOk) {
        refreshBalances();
        loadAllPools(false);
      }
    }
  }

  function renderPools() {
    const listEl = $("poolsList");
    const rows = state.poolsData;

    const totalPol = rows.reduce((acc, r) => acc + Number(ethers.formatUnits(r.reservePol, 18)) * 2, 0);
    const activeCount = rows.filter((r) => r.reservePol > 0n && r.reserveToken > 0n).length;
    const tvlUsdStr = state.polUsd !== null ? ` (≈ ${fmtUsd(totalPol * state.polUsd)})` : "";

    $("totalTvlText").textContent = rows.length
      ? t("tvlTotal", { pol: fmtNum(totalPol, 2), usd: tvlUsdStr })
      : t("noPoolsMatch");

    const polPrefix = state.lang === "en" ? "$" : "US$ ";
    $("polOracleText").textContent = state.polUsd !== null
      ? `POL: ${polPrefix}${state.polUsd.toLocaleString(locale(), { minimumFractionDigits: 4, maximumFractionDigits: 4 })} (Chainlink) · ${t("poolsActive", { a: activeCount, n: rows.length })}`
      : `${t("poolsActive", { a: activeCount, n: rows.length })} · ${NET.name}`;

    const q = String($("poolSearch").value || "").trim().toLowerCase();
    const onlyMine = $("onlyMyPools").checked;

    const filtered = rows.filter((r) => {
      if (onlyMine && r.lpBalance <= 0n && r.tokenBalance <= 0n) return false;
      if (!q) return true;
      const locName = getSignoName(r.tok).toLowerCase();
      return (
        locName.includes(q) ||
        r.tok.symbol.toLowerCase().includes(q) ||
        r.tok.key.toLowerCase().includes(q) ||
        r.tok.address.toLowerCase().includes(q)
      );
    });

    listEl.textContent = "";
    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "pool-box";
      empty.textContent = onlyMine && !state.account ? t("connectToFilter") : t("noPoolsMatch");
      listEl.appendChild(empty);
      return;
    }

    for (const r of filtered) {
      const card = document.createElement("div");
      card.className = "pool-item";

      const hasLiq = r.reservePol > 0n && r.reserveToken > 0n;
      const polResNum = Number(ethers.formatUnits(r.reservePol, 18));
      const tokResNum = Number(ethers.formatUnits(r.reserveToken, r.decimals));
      const tvlPol = polResNum * 2;
      const tvlUsd = state.polUsd !== null ? fmtUsd(tvlPol * state.polUsd) : "";

      const top = document.createElement("div");
      top.className = "pool-top";

      const title = document.createElement("div");
      title.className = "pool-title";
      title.textContent = `${r.tok.emoji} ${getSignoName(r.tok)} `;
      const sym = document.createElement("span");
      sym.className = "pool-sym";
      sym.textContent = `(${r.tok.symbol})`;
      title.appendChild(sym);
      if (r.tok.major) {
        const hub = document.createElement("span");
        hub.className = "hub-tag";
        hub.textContent = "HUB";
        title.appendChild(hub);
      }

      const tvl = document.createElement("div");
      tvl.className = "pool-tvl";
      tvl.textContent = hasLiq ? `TVL ${fmtNum(tvlPol, 2)} POL` : t("noLiqShort");
      if (hasLiq && tvlUsd) {
        const sm = document.createElement("small");
        sm.textContent = `≈ ${tvlUsd}`;
        tvl.appendChild(sm);
      }

      top.appendChild(title);
      top.appendChild(tvl);
      card.appendChild(top);

      const stats = document.createElement("div");
      stats.className = "pool-stats";
      if (hasLiq) {
        const tokPerPol = tokResNum / polResNum;
        const polPerTok = polResNum / tokResNum;
        const tokUsd = state.polUsd !== null ? ` · ≈ ${fmtUsd(polPerTok * state.polUsd)}` : "";
        stats.textContent =
          `1 ${r.tok.symbol} = ${fmtNum(polPerTok, 6)} POL${tokUsd}\n` +
          `1 POL = ${fmtNum(tokPerPol, 2)} ${r.tok.symbol} · ${t("reserves")}: ${fmt(r.reserveToken, 2, r.decimals)} ${r.tok.symbol} + ${fmt(r.reservePol, 2, 18)} POL`;
        stats.style.whiteSpace = "pre-line";
      } else {
        stats.textContent = t("noLiqShort");
      }
      card.appendChild(stats);

      if (state.account && state.chainOk && (r.lpBalance > 0n || r.tokenBalance > 0n)) {
        const my = document.createElement("div");
        my.className = "pool-my";
        const myLines = [];
        if (r.tokenBalance > 0n) {
          const balUsd = estimateTokenUsd(r.tok, r.tokenBalance, r.decimals);
          const balUsdStr = balUsd !== null ? ` (≈ ${fmtUsd(balUsd)})` : "";
          myLines.push(`${t("inWallet")}: ${fmt(r.tokenBalance, 4, r.decimals)} ${r.tok.symbol}${balUsdStr}`);
        }
        if (r.lpBalance > 0n && r.totalSupply > 0n && hasLiq) {
          const share = (Number(r.lpBalance) / Number(r.totalSupply)) * 100;
          const myPol = (r.lpBalance * r.reservePol) / r.totalSupply;
          const myTok = (r.lpBalance * r.reserveToken) / r.totalSupply;
          myLines.push(`${t("yourLp")}: ${fmtNum(share, 2)}% (≈ ${fmt(myTok, 2, r.decimals)} ${r.tok.symbol} + ${fmt(myPol, 3, 18)} POL)`);
        }
        my.textContent = myLines.join("\n");
        my.style.whiteSpace = "pre-line";
        card.appendChild(my);
      }

      const actions = document.createElement("div");
      actions.className = "pool-actions";

      const swapBtn = document.createElement("button");
      swapBtn.type = "button";
      swapBtn.className = "pill-btn primary";
      swapBtn.textContent = t("btnTrade");
      swapBtn.addEventListener("click", () => {
        $("fromToken").value = "pol";
        $("toToken").value = r.tok.key;
        state.prevFrom = "pol";
        state.prevTo = r.tok.key;
        state.swapMode = "exactIn";
        $("amount").value = "";
        $("amountOut").value = "";
        switchTab("swap");
        refreshBalances();
        refreshQuote(false);
      });

      const liqBtn = document.createElement("button");
      liqBtn.type = "button";
      liqBtn.className = "pill-btn";
      liqBtn.textContent = t("btnLiq");
      liqBtn.addEventListener("click", () => setLiqPair(r.tok.key, "pol", "add"));

      const chartBtn = document.createElement("button");
      chartBtn.type = "button";
      chartBtn.className = "pill-btn icon-only";
      chartBtn.textContent = "📈";
      chartBtn.title = t("btnChart");
      chartBtn.addEventListener("click", () => openPoolAnalytics(r));

      const mmBtn = document.createElement("button");
      mmBtn.type = "button";
      mmBtn.className = "pill-btn";
      mmBtn.textContent = "+ MetaMask";
      mmBtn.addEventListener("click", () => watchTokenInWallet(r.tok));

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "pill-btn icon-only";
      copyBtn.textContent = "📋";
      copyBtn.title = r.tok.address;
      copyBtn.addEventListener("click", () => copyAddress(r.tok.symbol, r.tok.address));

      const expLink = document.createElement("a");
      expLink.className = "pill-btn icon-only";
      expLink.href = `${NET.explorer}/token/${r.tok.address}`;
      expLink.target = "_blank";
      expLink.rel = "noopener noreferrer";
      expLink.textContent = "↗";
      expLink.title = "Polygonscan";

      actions.appendChild(swapBtn);
      actions.appendChild(liqBtn);
      actions.appendChild(chartBtn);
      actions.appendChild(mmBtn);
      actions.appendChild(copyBtn);
      actions.appendChild(expLink);

      if (NET.chainId === 137 && r.pairAddr && r.pairAddr !== ethers.ZeroAddress) {
        const pairLink = document.createElement("a");
        pairLink.className = "pill-btn icon-only";
        pairLink.href = `${NET.explorer}/address/${r.pairAddr}`;
        pairLink.target = "_blank";
        pairLink.rel = "noopener noreferrer";
        pairLink.textContent = "🔍";
        pairLink.title = "Pool (Polygonscan)";
        actions.appendChild(pairLink);
      }

      card.appendChild(actions);
      listEl.appendChild(card);
    }
  }

  // ---------- Ticker + Batalha dos Signos + Analytics On-Chain (v11) ----------

  function getRowMetrics(r) {
    const hasLiq = r.reservePol > 0n && r.reserveToken > 0n;
    const polRes = Number(ethers.formatUnits(r.reservePol, 18));
    const tokRes = Number(ethers.formatUnits(r.reserveToken, r.decimals));
    const tvlPol = hasLiq ? polRes * 2 : 0;
    const tvlUsd = state.polUsd !== null ? tvlPol * state.polUsd : null;
    const pricePol = hasLiq && tokRes > 0 ? polRes / tokRes : 0;
    const priceUsd = state.polUsd !== null && pricePol > 0 ? pricePol * state.polUsd : null;
    const volInfo = state.volumeMap.get(r.tok.key) || null;
    const element = ZODIAC_ELEMENTS[r.tok.key] || null;
    return { hasLiq, polRes, tokRes, tvlPol, tvlUsd, pricePol, priceUsd, volInfo, element };
  }

  function updateMarketTicker() {
    const btn = $("marketTicker");
    if (!btn) return;
    const zodiacRows = state.poolsData.filter((r) => Boolean(ZODIAC_ELEMENTS[r.tok.key]) && r.reservePol > 0n);
    if (!zodiacRows.length) {
      btn.hidden = true;
      return;
    }
    const leader = zodiacRows[0]; // already sorted by reservePol desc
    const totalPol = state.poolsData.reduce((acc, r) => acc + Number(ethers.formatUnits(r.reservePol, 18)) * 2, 0);
    const usdStr = state.polUsd !== null ? ` (${fmtUsd(totalPol * state.polUsd)})` : "";
    $("tickerText").textContent = t("tickerLeader", {
      emoji: leader.tok.emoji,
      name: getSignoName(leader.tok),
      tvl: fmtNum(totalPol, 1),
      usd: usdStr
    });
    $("tickerCta").textContent = t("tickerCta");
    btn.hidden = false;
  }

  function openSwapForToken(tokKey) {
    $("fromToken").value = "pol";
    $("toToken").value = tokKey;
    state.prevFrom = "pol";
    state.prevTo = tokKey;
    state.swapMode = "exactIn";
    $("amount").value = "";
    $("amountOut").value = "";
    switchTab("swap");
    refreshBalances();
    refreshQuote(false);
  }

  function renderElementBattle() {
    const barEl = $("elemBar");
    const chipsEl = $("elemChips");
    if (!barEl || !chipsEl) return;

    const totals = { fire: 0, earth: 0, air: 0, water: 0 };
    for (const r of state.poolsData) {
      const el = ZODIAC_ELEMENTS[r.tok.key];
      if (!el || r.reservePol <= 0n) continue;
      totals[el] += Number(ethers.formatUnits(r.reservePol, 18)) * 2;
    }
    const grand = totals.fire + totals.earth + totals.air + totals.water;

    $("elemBattleTitle").textContent = t("elemBattleTitle");
    if (state.rankElement && ELEMENT_META[state.rankElement]) {
      const em = ELEMENT_META[state.rankElement];
      $("elemBattleSub").textContent = t("elemBattleFilter", { elem: `${em.emoji} ${t(em.key)}` });
    } else {
      $("elemBattleSub").textContent = t("elemBattleSub");
    }

    barEl.textContent = "";
    chipsEl.textContent = "";

    for (const elKey of ["fire", "earth", "air", "water"]) {
      const pct = grand > 0 ? (totals[elKey] / grand) * 100 : 25;
      const seg = document.createElement("div");
      seg.className = `elem-seg ${elKey}`;
      seg.style.width = `${pct.toFixed(1)}%`;
      barEl.appendChild(seg);

      const meta = ELEMENT_META[elKey];
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `elem-chip${state.rankElement === elKey ? " active" : ""}`;
      chip.textContent = `${meta.emoji} ${t(meta.key)}`;
      const sm = document.createElement("small");
      sm.textContent = grand > 0 ? `${fmtNum(pct, 1)}% · ${fmtNum(totals[elKey], 1)} POL` : "—";
      chip.appendChild(sm);
      chip.addEventListener("click", () => {
        state.rankElement = state.rankElement === elKey ? null : elKey;
        if (state.rankElement) {
          state.rankScope = "zodiac";
          document.querySelectorAll("[data-rankscope]").forEach((b) => {
            b.classList.toggle("active", b.dataset.rankscope === "zodiac");
          });
        }
        renderRanking();
      });
      chipsEl.appendChild(chip);
    }
  }

  function renderRanking() {
    const podiumEl = $("rankingPodium");
    const listEl = $("rankingList");
    if (!podiumEl || !listEl) return;

    renderElementBattle();

    const baseRows = state.poolsData.filter((r) => {
      if (state.rankScope === "zodiac") return Boolean(ZODIAC_ELEMENTS[r.tok.key]);
      return true;
    });

    const enrichedAll = baseRows.map((r) => ({ row: r, m: getRowMetrics(r) }));
    const scopeTotalTvl = enrichedAll.reduce((acc, x) => acc + x.m.tvlPol, 0);

    // Pódio Top 3 sempre pelo TVL do escopo atual (sem filtro de elemento)
    const top3 = enrichedAll
      .slice()
      .sort((a, b) => b.m.tvlPol - a.m.tvlPol)
      .slice(0, 3);

    podiumEl.textContent = "";
    const medals = ["🥇", "🥈", "🥉"];
    top3.forEach((item, idx) => {
      const card = document.createElement("div");
      card.className = `podium-card rank-${idx + 1}`;
      const share = scopeTotalTvl > 0 ? (item.m.tvlPol / scopeTotalTvl) * 100 : 0;

      const med = document.createElement("div");
      med.className = "podium-medal";
      med.textContent = medals[idx];

      const emo = document.createElement("div");
      emo.className = "podium-emoji";
      emo.textContent = item.row.tok.emoji;

      const nm = document.createElement("div");
      nm.className = "podium-name";
      nm.textContent = getSignoName(item.row.tok);

      const tvl = document.createElement("div");
      tvl.className = "podium-tvl";
      tvl.textContent = `${fmtNum(item.m.tvlPol, 1)} POL`;

      const sh = document.createElement("div");
      sh.className = "podium-share";
      sh.textContent = `${fmtNum(share, 1)}% ${t("dominance")}`;

      card.appendChild(med);
      card.appendChild(emo);
      card.appendChild(nm);
      card.appendChild(tvl);
      card.appendChild(sh);
      card.addEventListener("click", () => openPoolAnalytics(item.row));
      podiumEl.appendChild(card);
    });

    // Filtra por elemento se selecionado e aplica ordenação
    const visible = enrichedAll.filter((x) => !state.rankElement || x.m.element === state.rankElement);
    visible.sort((a, b) => {
      if (state.rankSort === "price") return b.m.pricePol - a.m.pricePol;
      if (state.rankSort === "vol") {
        const va = a.m.volInfo ? a.m.volInfo.volPol : -1;
        const vb = b.m.volInfo ? b.m.volInfo.volPol : -1;
        if (vb !== va) return vb - va;
      }
      return b.m.tvlPol - a.m.tvlPol;
    });

    const maxTvl = Math.max(...visible.map((x) => x.m.tvlPol), 0.0001);

    listEl.textContent = "";
    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "pool-box";
      empty.textContent = t("noPoolsMatch");
      listEl.appendChild(empty);
      return;
    }

    visible.forEach((item, idx) => {
      const r = item.row;
      const m = item.m;
      const sharePct = scopeTotalTvl > 0 ? (m.tvlPol / scopeTotalTvl) * 100 : 0;
      const barPct = m.tvlPol > 0 ? Math.max(4, (m.tvlPol / maxTvl) * 100) : 0;

      const card = document.createElement("div");
      card.className = "rank-row";

      const top = document.createElement("div");
      top.className = "rank-top";

      const idBox = document.createElement("div");
      idBox.className = "rank-id";

      const num = document.createElement("span");
      num.className = "rank-num";
      num.textContent = `#${idx + 1}`;

      const nameEl = document.createElement("span");
      nameEl.className = "pool-title";
      nameEl.style.fontSize = "0.9rem";
      nameEl.textContent = `${r.tok.emoji} ${getSignoName(r.tok)} `;
      const sym = document.createElement("span");
      sym.className = "pool-sym";
      sym.textContent = r.tok.symbol;
      nameEl.appendChild(sym);

      idBox.appendChild(num);
      idBox.appendChild(nameEl);

      if (m.element && ELEMENT_META[m.element]) {
        const em = ELEMENT_META[m.element];
        const etag = document.createElement("span");
        etag.className = "elem-tag";
        etag.textContent = `${em.emoji} ${t(em.key)}`;
        idBox.appendChild(etag);
      } else if (r.tok.major) {
        const htag = document.createElement("span");
        htag.className = "hub-tag";
        htag.textContent = "HUB";
        idBox.appendChild(htag);
      }

      const right = document.createElement("div");
      right.className = "pool-tvl";
      right.textContent = m.hasLiq ? `${fmtNum(m.tvlPol, 2)} POL` : t("noLiqShort");
      if (m.hasLiq) {
        const sm = document.createElement("small");
        const usdStr = m.tvlUsd !== null ? `≈ ${fmtUsd(m.tvlUsd)} · ` : "";
        sm.textContent = `${usdStr}${fmtNum(sharePct, 1)}%`;
        right.appendChild(sm);
      }

      top.appendChild(idBox);
      top.appendChild(right);
      card.appendChild(top);

      const track = document.createElement("div");
      track.className = "rank-bar-track";
      const fill = document.createElement("div");
      fill.className = "rank-bar-fill";
      fill.style.width = `${barPct.toFixed(1)}%`;
      track.appendChild(fill);
      card.appendChild(track);

      const metrics = document.createElement("div");
      metrics.className = "rank-metrics";

      const priceSpan = document.createElement("span");
      if (m.hasLiq && m.pricePol > 0) {
        const pUsd = m.priceUsd !== null ? ` (${fmtUsd(m.priceUsd)})` : "";
        priceSpan.textContent = `1 ${r.tok.symbol} = ${fmtNum(m.pricePol, 6)} POL${pUsd}`;
      } else {
        priceSpan.textContent = t("noLiqShort");
      }
      metrics.appendChild(priceSpan);

      if (m.volInfo) {
        const volSpan = document.createElement("span");
        volSpan.textContent = t("volShort", { val: fmtNum(m.volInfo.volPol, 2), n: m.volInfo.swaps });
        if (m.volInfo.deltaPct !== null) {
          const dSpan = document.createElement("span");
          dSpan.className = m.volInfo.deltaPct >= 0 ? "delta-pos" : "delta-neg";
          dSpan.textContent = ` ${m.volInfo.deltaPct >= 0 ? "+" : ""}${fmtNum(m.volInfo.deltaPct, 2)}%`;
          volSpan.appendChild(dSpan);
        }
        metrics.appendChild(volSpan);
      }
      card.appendChild(metrics);

      const acts = document.createElement("div");
      acts.className = "pool-actions";

      const chartBtn = document.createElement("button");
      chartBtn.type = "button";
      chartBtn.className = "pill-btn";
      chartBtn.textContent = t("btnChart");
      chartBtn.addEventListener("click", () => openPoolAnalytics(r));

      const swapBtn = document.createElement("button");
      swapBtn.type = "button";
      swapBtn.className = "pill-btn primary";
      swapBtn.textContent = t("btnTrade");
      swapBtn.addEventListener("click", () => openSwapForToken(r.tok.key));

      const liqBtn = document.createElement("button");
      liqBtn.type = "button";
      liqBtn.className = "pill-btn";
      liqBtn.textContent = "+LP";
      liqBtn.addEventListener("click", () => setLiqPair(r.tok.key, "pol", "add"));

      acts.appendChild(chartBtn);
      acts.appendChild(swapBtn);
      acts.appendChild(liqBtn);
      card.appendChild(acts);

      listEl.appendChild(card);
    });
  }

  async function scanRecentVolume() {
    if (state.volumeScanning) return;
    const prov = getReadProvider();
    const btn = $("scanVolBtn");
    if (!prov || !state.poolsData.length) return;

    state.volumeScanning = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = t("scanningVol");
    }

    try {
      const latest = await prov.getBlockNumber();
      const fromBlock = Math.max(0, latest - LOG_SPAN + 1);
      const active = state.poolsData.filter((r) => r.pairAddr && r.pairAddr !== ethers.ZeroAddress && r.reservePol > 0n);

      const batchSize = 4;
      for (let i = 0; i < active.length; i += batchSize) {
        const chunk = active.slice(i, i + batchSize);
        await Promise.all(chunk.map(async (row) => {
          try {
            const logs = await prov.getLogs({
              address: row.pairAddr,
              topics: [[SWAP_TOPIC]],
              fromBlock,
              toBlock: latest
            });
            const swaps = logs.map((lg) => decodePairLog(lg, row)).filter((e) => e && e.type === "swap");
            let volPol = 0;
            for (const s of swaps) {
              volPol += Number(ethers.formatUnits(s.polAmt, 18));
            }
            const prices = swaps.map((s) => s.pricePolPerTok).filter((p) => p > 0);
            const deltaPct = prices.length >= 2 ? ((prices[prices.length - 1] - prices[0]) / prices[0]) * 100 : null;
            state.volumeMap.set(row.tok.key, {
              volPol,
              feesPol: volPol * 0.003,
              swaps: swaps.length,
              deltaPct,
              spanBlocks: LOG_SPAN
            });
          } catch (_) {
            // ignore individual pair failure
          }
        }));
      }
      state.volumeScanned = true;
      renderRanking();
    } catch (_) {
      // keep previous state
    } finally {
      state.volumeScanning = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = state.volumeScanned ? t("volScanned") : t("scanVolBtn");
      }
    }
  }

  function openPoolAnalytics(row) {
    if (!row) return;
    state.analyticsRow = row;
    state.analyticsSwaps = [];

    const m = getRowMetrics(row);
    const elemStr = m.element && ELEMENT_META[m.element]
      ? ` · ${ELEMENT_META[m.element].emoji} ${t(ELEMENT_META[m.element].key)}`
      : "";
    $("analyticsModalTitle").textContent = `${row.tok.emoji} ${getSignoName(row.tok)} (${row.tok.symbol}/POL)${elemStr}`;
    $("simLpTitle").textContent = t("simLpTitle");

    document.querySelectorAll("[data-chartspan]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.chartspan) === state.analyticsSpan);
    });

    // Botões de ação do modal
    const acts = $("analyticsActions");
    acts.textContent = "";

    const sw = document.createElement("button");
    sw.type = "button";
    sw.className = "pill-btn primary";
    sw.textContent = t("btnTrade");
    sw.addEventListener("click", () => {
      closePoolAnalytics();
      openSwapForToken(row.tok.key);
    });

    const lq = document.createElement("button");
    lq.type = "button";
    lq.className = "pill-btn";
    lq.textContent = t("btnLiq");
    lq.addEventListener("click", () => {
      closePoolAnalytics();
      setLiqPair(row.tok.key, "pol", "add");
    });

    acts.appendChild(sw);
    acts.appendChild(lq);

    if (NET.chainId === 137 && row.pairAddr && row.pairAddr !== ethers.ZeroAddress) {
      const lpScan = document.createElement("a");
      lpScan.className = "pill-btn";
      lpScan.href = `${NET.explorer}/address/${row.pairAddr}`;
      lpScan.target = "_blank";
      lpScan.rel = "noopener noreferrer";
      lpScan.textContent = "🔍 Pool (Polygonscan)";
      acts.appendChild(lpScan);
    }

    const ps = document.createElement("a");
    ps.className = "pill-btn";
    ps.href = `${NET.explorer}/token/${row.tok.address}`;
    ps.target = "_blank";
    ps.rel = "noopener noreferrer";
    ps.textContent = "↗ Polygonscan";
    acts.appendChild(ps);

    renderAnalyticsKpis(row, null, state.analyticsSpan);
    updateLpSimulator();
    $("analyticsModal").hidden = false;
    loadPoolChart(row, state.analyticsSpan);
  }

  function closePoolAnalytics() {
    $("analyticsModal").hidden = true;
  }

  function renderAnalyticsKpis(row, swaps, spanBlocks) {
    const grid = $("analyticsKpis");
    if (!grid) return;
    grid.textContent = "";

    const m = getRowMetrics(row);
    const spanLabel = `${Math.round(spanBlocks / 1000)}k bl.`;

    let volPol = 0;
    if (Array.isArray(swaps)) {
      for (const s of swaps) volPol += Number(ethers.formatUnits(s.polAmt, 18));
    }
    const feesPol = volPol * 0.003;
    // Polygon ~2s/bloco -> blocos/ano ≈ 15_768_000
    const annualFactor = spanBlocks > 0 ? 15768000 / spanBlocks : 0;
    const feeApr = m.tvlPol > 0 && feesPol > 0 ? ((feesPol * annualFactor) / m.tvlPol) * 100 : 0;

    const cards = [
      {
        label: t("analyticsPrice"),
        val: m.hasLiq ? `${fmtNum(m.pricePol, 6)} POL` : "—",
        sub: m.priceUsd !== null ? `≈ ${fmtUsd(m.priceUsd)}` : ""
      },
      {
        label: t("analyticsTvl"),
        val: m.hasLiq ? `${fmtNum(m.tvlPol, 2)} POL` : t("noLiqShort"),
        sub: m.tvlUsd !== null ? `≈ ${fmtUsd(m.tvlUsd)}` : ""
      },
      {
        label: t("analyticsVol", { span: spanLabel }),
        val: swaps === null ? "…" : `${fmtNum(volPol, 3)} POL`,
        sub: swaps === null ? "" : `${t("analyticsSwaps", { n: swaps.length })}${state.polUsd !== null && volPol > 0 ? ` · ${fmtUsd(volPol * state.polUsd)}` : ""}`
      },
      {
        label: t("analyticsFees"),
        val: swaps === null ? "…" : `${fmtNum(feesPol, 4)} POL`,
        sub: feeApr > 0 ? t("analyticsEstApr", { apr: fmtNum(feeApr, 1) }) : (state.polUsd !== null && feesPol > 0 ? fmtUsd(feesPol * state.polUsd) : "0,30% / swap")
      }
    ];

    for (const c of cards) {
      const el = document.createElement("div");
      el.className = "kpi-card";
      const l = document.createElement("div");
      l.className = "kpi-label";
      l.textContent = c.label;
      const v = document.createElement("div");
      v.className = "kpi-val";
      v.textContent = c.val;
      el.appendChild(l);
      el.appendChild(v);
      if (c.sub) {
        const s = document.createElement("div");
        s.className = "kpi-sub";
        s.textContent = c.sub;
        el.appendChild(s);
      }
      grid.appendChild(el);
    }
  }

  async function loadPoolChart(row, spanBlocks) {
    const seq = ++state.analyticsSeq;
    const svgHost = $("analyticsChartSvg");
    const metaEl = $("analyticsChartMeta");
    const prov = getReadProvider();

    $("analyticsChartTitle").textContent = t("analyticsChartTitle", { sym: row.tok.symbol });
    svgHost.textContent = t("analyticsLoadingChart");
    metaEl.textContent = "";

    if (!prov || !row.pairAddr || row.pairAddr === ethers.ZeroAddress) {
      renderPoolChart(row, [], spanBlocks);
      return;
    }

    try {
      const latest = await prov.getBlockNumber();
      if (seq !== state.analyticsSeq) return;

      const chunks = [];
      let end = latest;
      let remaining = spanBlocks;
      while (remaining > 0 && end > 0) {
        const step = Math.min(LOG_SPAN, remaining);
        const start = Math.max(0, end - step + 1);
        chunks.push({ fromBlock: start, toBlock: end });
        end = start - 1;
        remaining -= step;
      }

      const allSwaps = [];
      for (const ch of chunks) {
        try {
          const logs = await prov.getLogs({
            address: row.pairAddr,
            topics: [[SWAP_TOPIC]],
            fromBlock: ch.fromBlock,
            toBlock: ch.toBlock
          });
          if (seq !== state.analyticsSeq) return;
          for (const lg of logs) {
            const ev = decodePairLog(lg, row);
            if (ev && ev.type === "swap") allSwaps.push(ev);
          }
        } catch (_) {
          // continue remaining chunks
        }
      }

      if (seq !== state.analyticsSeq) return;
      allSwaps.sort((a, b) => (a.blockNumber - b.blockNumber) || (a.logIndex - b.logIndex));
      state.analyticsSwaps = allSwaps;

      // Atualiza cache de volume caso span seja 10k
      if (spanBlocks === LOG_SPAN) {
        const volPol = allSwaps.reduce((a, s) => a + Number(ethers.formatUnits(s.polAmt, 18)), 0);
        const prices = allSwaps.map((s) => s.pricePolPerTok).filter((p) => p > 0);
        const deltaPct = prices.length >= 2 ? ((prices[prices.length - 1] - prices[0]) / prices[0]) * 100 : null;
        state.volumeMap.set(row.tok.key, {
          volPol,
          feesPol: volPol * 0.003,
          swaps: allSwaps.length,
          deltaPct,
          spanBlocks
        });
      }

      renderAnalyticsKpis(row, allSwaps, spanBlocks);
      renderPoolChart(row, allSwaps, spanBlocks);
      updateLpSimulator();
    } catch (_) {
      if (seq !== state.analyticsSeq) return;
      renderPoolChart(row, [], spanBlocks);
    }
  }

  function renderPoolChart(row, swaps, spanBlocks) {
    const svgHost = $("analyticsChartSvg");
    const metaEl = $("analyticsChartMeta");
    const m = getRowMetrics(row);
    const validSwaps = swaps.filter((s) => s.pricePolPerTok > 0);

    const w = 420;
    const h = 116;
    const padX = 8;
    const padTop = 10;
    const padBot = 18;
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", String(h));

    const defs = document.createElementNS(svgNS, "defs");
    const grad = document.createElementNS(svgNS, "linearGradient");
    grad.setAttribute("id", "signoChartGrad");
    grad.setAttribute("x1", "0");
    grad.setAttribute("y1", "0");
    grad.setAttribute("x2", "0");
    grad.setAttribute("y2", "1");
    const st1 = document.createElementNS(svgNS, "stop");
    st1.setAttribute("offset", "0%");
    st1.setAttribute("stop-color", "#ff8edb");
    st1.setAttribute("stop-opacity", "0.42");
    const st2 = document.createElementNS(svgNS, "stop");
    st2.setAttribute("offset", "100%");
    st2.setAttribute("stop-color", "#ae52ff");
    st2.setAttribute("stop-opacity", "0.02");
    grad.appendChild(st1);
    grad.appendChild(st2);
    defs.appendChild(grad);
    svg.appendChild(defs);

    const pointsData = validSwaps.length >= 2
      ? validSwaps.map((s) => ({ p: s.pricePolPerTok, vol: Number(ethers.formatUnits(s.polAmt, 18)) }))
      : (m.pricePol > 0
        ? [
          { p: validSwaps[0] ? validSwaps[0].pricePolPerTok : m.pricePol, vol: validSwaps[0] ? Number(ethers.formatUnits(validSwaps[0].polAmt, 18)) : 0 },
          { p: m.pricePol, vol: 0 }
        ]
        : []);

    if (!pointsData.length) {
      svgHost.textContent = t("noLiqShort");
      metaEl.textContent = "";
      return;
    }

    const prices = pointsData.map((d) => d.p);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const span = maxP - minP || maxP * 0.05 || 1;
    const maxVol = Math.max(...pointsData.map((d) => d.vol), 0);

    // Barras sutis de volume na base
    if (maxVol > 0) {
      const barW = Math.max(3, Math.min(12, (w - padX * 2) / pointsData.length * 0.55));
      pointsData.forEach((d, i) => {
        if (d.vol <= 0) return;
        const x = padX + (i / Math.max(1, pointsData.length - 1)) * (w - padX * 2) - barW / 2;
        const bh = Math.max(3, (d.vol / maxVol) * 28);
        const rect = document.createElementNS(svgNS, "rect");
        rect.setAttribute("x", x.toFixed(1));
        rect.setAttribute("y", (h - padBot - bh).toFixed(1));
        rect.setAttribute("width", barW.toFixed(1));
        rect.setAttribute("height", bh.toFixed(1));
        rect.setAttribute("rx", "2");
        rect.setAttribute("fill", "rgba(174,82,255,0.38)");
        svg.appendChild(rect);
      });
    }

    const coords = pointsData.map((d, i) => {
      const x = padX + (i / Math.max(1, pointsData.length - 1)) * (w - padX * 2);
      const y = (h - padBot) - ((d.p - minP) / span) * (h - padTop - padBot);
      return { x, y };
    });

    const linePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
    const areaPts = `${coords[0].x.toFixed(1)},${(h - padBot).toFixed(1)} ${linePts} ${coords[coords.length - 1].x.toFixed(1)},${(h - padBot).toFixed(1)}`;

    const area = document.createElementNS(svgNS, "polygon");
    area.setAttribute("fill", "url(#signoChartGrad)");
    area.setAttribute("points", areaPts);
    svg.appendChild(area);

    const line = document.createElementNS(svgNS, "polyline");
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", validSwaps.length >= 2 ? "#ff8edb" : "#b197fc");
    line.setAttribute("stroke-width", "2.4");
    line.setAttribute("stroke-linecap", "round");
    line.setAttribute("stroke-linejoin", "round");
    if (validSwaps.length < 2) line.setAttribute("stroke-dasharray", "5 4");
    line.setAttribute("points", linePts);
    svg.appendChild(line);

    if (validSwaps.length >= 2 && coords.length <= 40) {
      for (const c of coords) {
        const dot = document.createElementNS(svgNS, "circle");
        dot.setAttribute("cx", c.x.toFixed(1));
        dot.setAttribute("cy", c.y.toFixed(1));
        dot.setAttribute("r", "2.5");
        dot.setAttribute("fill", "#fff");
        svg.appendChild(dot);
      }
    }

    svgHost.textContent = "";
    svgHost.appendChild(svg);

    metaEl.textContent = "";
    if (validSwaps.length < 2) {
      const note = document.createElement("span");
      note.textContent = t("analyticsNoSwaps", { span: `${Math.round(spanBlocks / 1000)}k` });
      metaEl.appendChild(note);
    } else {
      const deltaPct = ((prices[prices.length - 1] - prices[0]) / prices[0]) * 100;
      const sMin = document.createElement("span");
      sMin.textContent = `${t("analyticsMin")}: ${fmtNum(minP, 6)} POL`;
      const sMax = document.createElement("span");
      sMax.textContent = `${t("analyticsMax")}: ${fmtNum(maxP, 6)} POL`;
      const sDel = document.createElement("span");
      sDel.className = deltaPct >= 0 ? "delta-pos" : "delta-neg";
      sDel.textContent = `${deltaPct >= 0 ? "+" : ""}${fmtNum(deltaPct, 2)}%`;
      metaEl.appendChild(sMin);
      metaEl.appendChild(sMax);
      metaEl.appendChild(sDel);
    }
  }

  function updateLpSimulator() {
    const out = $("simLpResult");
    const row = state.analyticsRow;
    if (!out || !row) return;
    const m = getRowMetrics(row);
    const polIn = Number(String($("simLpPol").value || "").replace(",", "."));
    if (!Number.isFinite(polIn) || polIn <= 0) {
      out.textContent = t("quoteGtZero");
      return;
    }
    if (!m.hasLiq || m.polRes <= 0) {
      out.textContent = t("simLpNoLiq");
      return;
    }
    const depositPolTotal = polIn * 2; // POL + equivalente em token
    const share = (polIn / (m.polRes + polIn)) * 100;
    const usdStr = state.polUsd !== null ? ` · ≈ ${fmtUsd(depositPolTotal * state.polUsd)}` : "";
    const volPol = state.analyticsSwaps.reduce((a, s) => a + Number(ethers.formatUnits(s.polAmt, 18)), 0);
    const estFee = volPol * 0.003 * (share / 100);
    const feeNote = estFee > 0 ? t("simLpFeeNote", { fee: fmtNum(estFee, 5) }) : "";

    out.textContent = t("simLpText", {
      pol: fmtNum(polIn, 2),
      sym: row.tok.symbol,
      share: fmtNum(share, 2),
      total: fmtNum(depositPolTotal, 2),
      usd: usdStr,
      feeNote
    });
  }

  // ---------- Farm / Staking de SING ----------

  async function loadFarm() {
    const seq = ++state.farmSeq;
    const prov = getReadProvider();

    if (!NET.farm || !prov) {
      state.farmData = null;
      renderFarm();
      return;
    }

    try {
      if (!state.poolsData.length) {
        await loadAllPools(false);
        if (seq !== state.farmSeq) return;
      }

      const farm = new ethers.Contract(NET.farm, FARM_ABI, prov);
      const [rewardPerSec, rewardEndTime, totalAllocPoint, rewardReserve, poolLen] = await Promise.all([
        farm.rewardPerSecond(),
        farm.rewardEndTime(),
        farm.totalAllocPoint(),
        farm.rewardReserve(),
        farm.poolLength()
      ]);
      if (seq !== state.farmSeq) return;

      const count = Number(poolLen);
      const withUser = Boolean(state.account && state.chainOk);
      const infos = await Promise.all(Array.from({ length: count }, (_, pid) => farm.poolInfo(pid)));
      if (seq !== state.farmSeq) return;

      const pools = await Promise.all(infos.map(async (info, pid) => {
        const stakeAddr = info.stakeToken;
        const lower = stakeAddr.toLowerCase();

        // Identifica se é um LP conhecido da SignoSwap ou single-stake (ex.: SING)
        const lpMatch = state.poolsData.find((r) => r.pairAddr && r.pairAddr.toLowerCase() === lower);
        const singleMatch = configuredErc20Tokens().find((tk) => tk.address.toLowerCase() === lower);

        let label = shortAddr(stakeAddr);
        let emoji = "🌾";
        let decimals = 18;
        let stakedPolVal = 0;
        let pairKeyA = null;
        let pairKeyB = null;

        if (lpMatch) {
          label = `${lpMatch.tok.symbol}/POL LP`;
          emoji = lpMatch.tok.emoji;
          pairKeyA = lpMatch.tok.key;
          pairKeyB = "pol";
          if (lpMatch.totalSupply > 0n && lpMatch.reservePol > 0n && info.totalStaked > 0n) {
            const stakedPol = (info.totalStaked * lpMatch.reservePol) / lpMatch.totalSupply;
            stakedPolVal = Number(ethers.formatUnits(stakedPol, 18)) * 2;
          }
        } else if (singleMatch) {
          label = `${singleMatch.symbol} (Staking)`;
          emoji = singleMatch.emoji;
          decimals = singleMatch.decimals || 18;
          const pv = estimateTokenPolValue(singleMatch, info.totalStaked, decimals);
          stakedPolVal = pv || 0;
        } else {
          // Tenta ler como par LP ERC-20/ERC-20 genérico
          try {
            const pairC = new ethers.Contract(stakeAddr, PAIR_ABI, prov);
            const [t0, t1] = await Promise.all([pairC.token0(), pairC.token1()]);
            const m0 = tokenMetaByAddress(t0);
            const m1 = tokenMetaByAddress(t1);
            label = `${m0.symbol}/${m1.symbol} LP`;
            emoji = "💧";
          } catch (_) {
            // mantém endereço curto
          }
        }

        let userStaked = 0n;
        let pending = 0n;
        let walletBal = 0n;
        if (withUser) {
          const stakeC = new ethers.Contract(stakeAddr, ERC20_ABI, prov);
          const [uInfo, pend, wBal] = await Promise.all([
            farm.userInfo(pid, state.account).catch(() => ({ amount: 0n })),
            farm.pendingReward(pid, state.account).catch(() => 0n),
            stakeC.balanceOf(state.account).catch(() => 0n)
          ]);
          userStaked = uInfo.amount || 0n;
          pending = pend || 0n;
          walletBal = wBal || 0n;
        }

        return {
          pid,
          stakeAddr,
          label,
          emoji,
          decimals,
          allocPoint: info.allocPoint,
          totalStaked: info.totalStaked,
          stakedPolVal,
          userStaked,
          pending,
          walletBal,
          pairKeyA,
          pairKeyB
        };
      }));

      if (seq !== state.farmSeq) return;
      state.farmData = {
        rewardPerSec,
        rewardEndTime: Number(rewardEndTime),
        totalAllocPoint,
        rewardReserve,
        pools
      };
      renderFarm();
    } catch (_) {
      if (seq !== state.farmSeq) return;
      $("farmList").textContent = state.lang === "en" ? "Could not load SignoFarm right now." : "Não foi possível carregar o SignoFarm agora.";
    }
  }

  function renderFarm() {
    const listEl = $("farmList");
    if (!listEl) return;
    listEl.textContent = "";

    // Caso o contrato SignoFarm ainda não tenha sido deployado no config.js
    if (!NET.farm) {
      $("farmHeaderTitle").textContent = t("farmNotDeployedTitle");
      $("farmHeaderSub").textContent = t("farmSubDefault");

      const info = document.createElement("div");
      info.className = "pool-box";
      info.textContent = t("farmNotDeployedBody");
      listEl.appendChild(info);

      const activePools = state.poolsData.filter((r) => r.reservePol > 0n && r.reserveToken > 0n).slice(0, 6);
      if (activePools.length) {
        const h = document.createElement("div");
        h.className = "section-head";
        h.textContent = t("farmEligibleHead");
        listEl.appendChild(h);

        for (const r of activePools) {
          const card = document.createElement("div");
          card.className = "pool-item";
          const top = document.createElement("div");
          top.className = "pool-top";
          const title = document.createElement("div");
          title.className = "pool-title";
          title.textContent = `${r.tok.emoji} ${r.tok.symbol}/POL LP`;
          const right = document.createElement("div");
          right.className = "pool-tvl";
          const tvlPol = Number(ethers.formatUnits(r.reservePol, 18)) * 2;
          right.textContent = `TVL ${fmtNum(tvlPol, 2)} POL`;
          top.appendChild(title);
          top.appendChild(right);
          card.appendChild(top);

          const actions = document.createElement("div");
          actions.className = "pool-actions";
          const getLpBtn = document.createElement("button");
          getLpBtn.type = "button";
          getLpBtn.className = "pill-btn primary";
          getLpBtn.textContent = t("farmGetLp");
          getLpBtn.addEventListener("click", () => setLiqPair(r.tok.key, "pol", "add"));
          actions.appendChild(getLpBtn);
          card.appendChild(actions);
          listEl.appendChild(card);
        }
      }
      return;
    }

    const fd = state.farmData;
    if (!fd) {
      const box = document.createElement("div");
      box.className = "pool-box";
      box.textContent = state.lang === "en" ? "Loading Farm pools…" : "Carregando pools de Farm…";
      listEl.appendChild(box);
      return;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const activeEmission = fd.rewardEndTime > nowSec && fd.rewardPerSec > 0n;
    const totalStakedPol = fd.pools.reduce((acc, p) => acc + p.stakedPolVal, 0);
    const tvlUsd = state.polUsd !== null ? ` (≈ ${fmtUsd(totalStakedPol * state.polUsd)})` : "";
    const singPerDay = activeEmission ? Number(ethers.formatUnits(fd.rewardPerSec * 86400n, 18)) : 0;
    const daysLeft = activeEmission ? Math.ceil((fd.rewardEndTime - nowSec) / 86400) : 0;

    $("farmHeaderTitle").textContent = `${t("farmTitle")} · TVL ${fmtNum(totalStakedPol, 2)} POL${tvlUsd}`;
    $("farmHeaderSub").textContent = activeEmission
      ? `${t("farmPerDay", { val: fmtNum(singPerDay, 1) })} · ${t("farmEndsIn", { days: daysLeft })}`
      : t("farmEnded");

    if (!fd.pools.length) {
      const empty = document.createElement("div");
      empty.className = "pool-box";
      empty.textContent = t("farmNoPools");
      listEl.appendChild(empty);
      return;
    }

    const singPool = state.poolsMap.get("sing");
    let singPricePol = 0;
    if (singPool && singPool.reserveToken > 0n && singPool.reservePol > 0n) {
      singPricePol = Number(ethers.formatUnits(singPool.reservePol, 18)) / Number(ethers.formatUnits(singPool.reserveToken, 18));
    }

    // Painel compacto exclusivo do dono (invisível para visitantes) — SignoLocker para futuros LPs QuickSwap
    if (state.account && state.account.toLowerCase() === "0x43b7c63e457aac6f644a14ecdaafafee72aea82b") {
      const adminCard = document.createElement("div");
      adminCard.className = "pool-item";
      adminCard.style.borderColor = "rgba(120,255,180,0.45)";
      adminCard.style.background = "linear-gradient(135deg, rgba(120,255,180,0.08), rgba(174,82,255,0.12))";

      const ah = document.createElement("div");
      ah.className = "pool-top";
      const at = document.createElement("div");
      at.className = "pool-title";
      at.textContent = "🔒 SignoLocker · Painel do Dono";
      ah.appendChild(at);
      adminCard.appendChild(ah);

      const adesc = document.createElement("div");
      adesc.style.cssText = "font-size:0.78rem; color:#d8f5e5; margin:4px 0 8px; line-height:1.45;";
      adesc.textContent = `✅ Proteção ativa: Farm 365d (${fmtNum(singPerDay, 1)} SING/dia) · Peso SING/POL = 900 · 100% QuickSwap V2 travado até 28/12/2027.`;
      adminCard.appendChild(adesc);

      const btnLockQs = document.createElement("button");
      btnLockQs.type = "button";
      btnLockQs.className = "pill-btn";
      btnLockQs.textContent = "🔒 Travar Novos LPs QuickSwap V2 (1 Ano)";
      btnLockQs.addEventListener("click", async () => {
        if (state.busy || !(await ensureNetwork())) return;
        const lockerAddr = (NET && NET.locker) || "0x6B47F469F031C5c5F2626CFC5EE24a89B88B3555";
        const qsPairAddr = "0xca5b05dbbd957a54597929bd5b7b1e57a132711e";
        state.busy = true;
        btnLockQs.disabled = true;
        try {
          const lpC = new ethers.Contract(qsPairAddr, ERC20_ABI, state.signer);
          const bal = await lpC.balanceOf(state.account);
          if (bal <= 0n) {
            setStatus("✅ 100% dos seus LPs QuickSwap V2 já estão travados no SignoLocker!", "ok");
            return;
          }
          const allow = await lpC.allowance(state.account, lockerAddr);
          if (allow < bal) {
            setStatus("Passo 1/2: aprove o LP QuickSwap V2 para o SignoLocker na carteira...", "");
            const txA = await lpC.approve(lockerAddr, bal);
            await txA.wait();
          }
          const unlockTs = BigInt(Math.floor(Date.now() / 1000) + 31536000);
          setStatus("Passo 2/2: confirme o travamento de 1 ano no SignoLocker na carteira...", "");
          const lockC = new ethers.Contract(lockerAddr, LOCKER_ABI, state.signer);
          const txL = await lockC.lock(qsPairAddr, state.account, bal, unlockTs, "SignoSwap QuickSwap V2 SING/WPOL LP Lock 365d");
          const rec = await txL.wait();
          setStatus("✅ Novos LPs QuickSwap V2 travados por 1 ano no SignoLocker!", "ok", NET.explorer + "/tx/" + rec.hash);
        } catch (err) {
          setStatus(friendlyError(err), "err");
        } finally {
          state.busy = false;
          btnLockQs.disabled = false;
        }
      });

      adminCard.appendChild(btnLockQs);
      listEl.appendChild(adminCard);
    }

    for (const p of fd.pools) {
      const card = document.createElement("div");
      card.className = "pool-item";

      let aprStr = "APR —";
      if (activeEmission && fd.totalAllocPoint > 0n && p.allocPoint > 0n) {
        const poolShare = Number(p.allocPoint) / Number(fd.totalAllocPoint);
        if (p.stakedPolVal > 0 && singPricePol > 0) {
          const singPerYear = Number(ethers.formatUnits(fd.rewardPerSec * 31536000n, 18)) * poolShare;
          const apr = ((singPerYear * singPricePol) / p.stakedPolVal) * 100;
          aprStr = `APR ${fmtNum(apr, 1)}%`;
        } else {
          const poolPerDay = singPerDay * poolShare;
          aprStr = `⚡ ${fmtNum(poolPerDay, 0)} SING/d`;
        }
      } else if (!activeEmission) {
        aprStr = "APR 0%";
      }

      const top = document.createElement("div");
      top.className = "pool-top";
      const title = document.createElement("div");
      title.className = "pool-title";
      title.textContent = `${p.emoji} ${p.label} `;
      const aprBadge = document.createElement("span");
      aprBadge.className = "apr-badge";
      aprBadge.textContent = aprStr;
      title.appendChild(aprBadge);

      const right = document.createElement("div");
      right.className = "pool-tvl";
      right.textContent = `TVL ${fmtNum(p.stakedPolVal, 2)} POL`;
      if (state.polUsd !== null && p.stakedPolVal > 0) {
        const sm = document.createElement("small");
        sm.textContent = `≈ ${fmtUsd(p.stakedPolVal * state.polUsd)}`;
        right.appendChild(sm);
      }
      top.appendChild(title);
      top.appendChild(right);
      card.appendChild(top);

      const stats = document.createElement("div");
      stats.className = "pool-stats";
      stats.textContent = `${t("farmStaked")}: ${fmt(p.totalStaked, 4, p.decimals)} · ${t("farmWalletLp")}: ${state.account ? fmt(p.walletBal, 4, p.decimals) : "—"}`;
      card.appendChild(stats);

      const pendBar = document.createElement("div");
      pendBar.className = "farm-pending";
      const pendLeft = document.createElement("div");
      const pendUsd = singPricePol > 0 && state.polUsd !== null && p.pending > 0n
        ? ` (${fmtUsd(Number(ethers.formatUnits(p.pending, 18)) * singPricePol * state.polUsd)})`
        : "";
      pendLeft.innerHTML = "";
      pendLeft.appendChild(document.createTextNode(`${t("farmPending")}: `));
      const strong = document.createElement("strong");
      strong.textContent = `${state.account ? fmt(p.pending, 4, 18) : "0"} SING${pendUsd}`;
      pendLeft.appendChild(strong);

      const harvestBtn = document.createElement("button");
      harvestBtn.type = "button";
      harvestBtn.className = "pill-btn primary";
      harvestBtn.style.flex = "0 0 auto";
      harvestBtn.textContent = t("farmHarvest");
      harvestBtn.disabled = !state.account || p.pending <= 0n;
      harvestBtn.addEventListener("click", () => farmHarvest(p.pid));
      pendBar.appendChild(pendLeft);
      pendBar.appendChild(harvestBtn);
      card.appendChild(pendBar);

      const controls = document.createElement("div");
      controls.className = "farm-controls";

      // Box Depositar
      const depBox = document.createElement("div");
      depBox.className = "farm-box";
      const depRow = document.createElement("div");
      depRow.className = "row";
      depRow.style.marginBottom = "6px";
      const depInput = document.createElement("input");
      depInput.type = "number";
      depInput.min = "0";
      depInput.step = "any";
      depInput.placeholder = "0.0";
      const depMax = document.createElement("button");
      depMax.type = "button";
      depMax.className = "mini";
      depMax.textContent = "MAX";
      depMax.addEventListener("click", () => {
        if (p.walletBal > 0n) depInput.value = formatInputAmount(p.walletBal, p.decimals, 6);
      });
      depRow.appendChild(depInput);
      depRow.appendChild(depMax);
      const depBtn = document.createElement("button");
      depBtn.type = "button";
      depBtn.className = "pill-btn primary";
      depBtn.style.width = "100%";
      depBtn.textContent = t("farmDeposit");
      depBtn.addEventListener("click", () => farmDeposit(p, depInput.value));
      depBox.appendChild(depRow);
      depBox.appendChild(depBtn);

      // Box Sacar
      const wdBox = document.createElement("div");
      wdBox.className = "farm-box";
      const wdRow = document.createElement("div");
      wdRow.className = "row";
      wdRow.style.marginBottom = "6px";
      const wdInput = document.createElement("input");
      wdInput.type = "number";
      wdInput.min = "0";
      wdInput.step = "any";
      wdInput.placeholder = "0.0";
      const wdMax = document.createElement("button");
      wdMax.type = "button";
      wdMax.className = "mini";
      wdMax.textContent = "MAX";
      wdMax.addEventListener("click", () => {
        if (p.userStaked > 0n) wdInput.value = formatInputAmount(p.userStaked, p.decimals, 6);
      });
      wdRow.appendChild(wdInput);
      wdRow.appendChild(wdMax);
      const wdBtn = document.createElement("button");
      wdBtn.type = "button";
      wdBtn.className = "pill-btn";
      wdBtn.style.width = "100%";
      wdBtn.textContent = `${t("farmWithdraw")} (${state.account ? fmt(p.userStaked, 2, p.decimals) : "0"})`;
      wdBtn.addEventListener("click", () => farmWithdraw(p, wdInput.value));
      wdBox.appendChild(wdRow);
      wdBox.appendChild(wdBtn);

      controls.appendChild(depBox);
      controls.appendChild(wdBox);
      card.appendChild(controls);

      if (p.pairKeyA && p.pairKeyB) {
        const footerAct = document.createElement("div");
        footerAct.className = "pool-actions";
        footerAct.style.marginTop = "8px";
        const getLp = document.createElement("button");
        getLp.type = "button";
        getLp.className = "pill-btn";
        getLp.textContent = t("farmGetLp");
        getLp.addEventListener("click", () => setLiqPair(p.pairKeyA, p.pairKeyB, "add"));
        footerAct.appendChild(getLp);
        card.appendChild(footerAct);
      }

      listEl.appendChild(card);
    }
  }

  async function farmDeposit(pool, rawAmount) {
    if (state.busy || !NET.farm) return;
    if (!state.account) {
      setStatus(state.lang === "en" ? "Connect your wallet first." : "Conecte a carteira primeiro.", "err");
      return;
    }
    if (!(await ensureNetwork())) return;

    let amount;
    try {
      amount = parseAmount(rawAmount, pool.decimals);
    } catch (_) {
      setStatus(t("quoteInvalid"), "err");
      return;
    }
    if (amount <= 0n) {
      setStatus(t("quoteGtZero"), "err");
      return;
    }

    state.busy = true;
    try {
      await approveForSpender(pool.stakeAddr, NET.farm, pool.label, amount);
      setStatus(state.lang === "en" ? "Confirm stake in wallet…" : "Confirme o depósito no Farm na carteira…");
      const farm = new ethers.Contract(NET.farm, FARM_ABI, state.signer);
      const tx = await farm.deposit(pool.pid, amount);
      setStatus(state.lang === "en" ? "Transaction sent, waiting for confirmation…" : "Transação enviada, aguardando confirmação…");
      const receipt = await tx.wait();
      addHistory(`🌾 Stake: ${fmt(amount, 4, pool.decimals)} ${pool.label}`, receipt.hash);
      setStatus(state.lang === "en" ? "Staked successfully!" : "Depósito no Farm confirmado!", "ok", `${NET.explorer}/tx/${receipt.hash}`);
      await refreshAll();
    } catch (err) {
      setStatus(friendlyError(err), "err");
    } finally {
      state.busy = false;
    }
  }

  async function farmWithdraw(pool, rawAmount) {
    if (state.busy || !NET.farm) return;
    if (!state.account) {
      setStatus(state.lang === "en" ? "Connect your wallet first." : "Conecte a carteira primeiro.", "err");
      return;
    }
    if (!(await ensureNetwork())) return;

    let amount;
    try {
      amount = parseAmount(rawAmount, pool.decimals);
    } catch (_) {
      setStatus(t("quoteInvalid"), "err");
      return;
    }
    if (amount <= 0n) {
      setStatus(t("quoteGtZero"), "err");
      return;
    }

    state.busy = true;
    try {
      setStatus(state.lang === "en" ? "Confirm unstake in wallet…" : "Confirme o saque do Farm na carteira…");
      const farm = new ethers.Contract(NET.farm, FARM_ABI, state.signer);
      const tx = await farm.withdraw(pool.pid, amount);
      setStatus(state.lang === "en" ? "Transaction sent, waiting for confirmation…" : "Transação enviada, aguardando confirmação…");
      const receipt = await tx.wait();
      addHistory(`🌾 Unstake: ${fmt(amount, 4, pool.decimals)} ${pool.label}`, receipt.hash);
      setStatus(state.lang === "en" ? "Unstaked successfully!" : "Saque do Farm confirmado!", "ok", `${NET.explorer}/tx/${receipt.hash}`);
      await refreshAll();
    } catch (err) {
      setStatus(friendlyError(err), "err");
    } finally {
      state.busy = false;
    }
  }

  async function farmHarvest(pid) {
    if (state.busy || !NET.farm) return;
    if (!state.account) {
      setStatus(state.lang === "en" ? "Connect your wallet first." : "Conecte a carteira primeiro.", "err");
      return;
    }
    if (!(await ensureNetwork())) return;

    state.busy = true;
    try {
      setStatus(state.lang === "en" ? "Confirm harvest in wallet…" : "Confirme a colheita de SING na carteira…");
      const farm = new ethers.Contract(NET.farm, FARM_ABI, state.signer);
      const tx = await farm.harvest(pid);
      setStatus(state.lang === "en" ? "Transaction sent, waiting for confirmation…" : "Transação enviada, aguardando confirmação…");
      const receipt = await tx.wait();
      addHistory(`✦ Harvest SING (Pool #${pid})`, receipt.hash);
      setStatus(state.lang === "en" ? "SING rewards harvested!" : "Recompensas em SING colhidas!", "ok", `${NET.explorer}/tx/${receipt.hash}`);
      await refreshAll();
    } catch (err) {
      setStatus(friendlyError(err), "err");
    } finally {
      state.busy = false;
    }
  }

  // ---------- Portfólio ----------

  function renderPortfolio() {
    const body = $("portfolioBody");
    if (!body) return;
    body.textContent = "";

    if (!state.account) {
      $("portTotalText").textContent = t("portTitle");
      $("portSubText").textContent = t("portConnectSub");
      const box = document.createElement("div");
      box.className = "pool-box";
      box.textContent = t("portNoneConnected");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.textContent = t("connectWallet");
      btn.addEventListener("click", connectWallet);
      body.appendChild(box);
      body.appendChild(btn);
      return;
    }

    if (!state.chainOk) {
      $("portTotalText").textContent = t("portWrongNetTitle");
      $("portSubText").textContent = t("portWrongNetSub", { net: NET.name });
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.textContent = t("portSwitchBtn", { net: NET.name });
      btn.addEventListener("click", async () => {
        if (await ensureNetwork()) await refreshAll();
      });
      body.appendChild(btn);
      return;
    }

    const walletItems = [];
    let walletPolTotal = 0;

    if (state.nativeBalance !== null && state.nativeBalance > 0n) {
      const polQty = Number(ethers.formatUnits(state.nativeBalance, 18));
      walletPolTotal += polQty;
      walletItems.push({ tok: NATIVE, balance: state.nativeBalance, decimals: 18, polVal: polQty });
    }

    const lpItems = [];
    let lpPolTotal = 0;

    for (const r of state.poolsData) {
      if (r.tokenBalance > 0n) {
        const polVal = estimateTokenPolValue(r.tok, r.tokenBalance, r.decimals) || 0;
        walletPolTotal += polVal;
        walletItems.push({ tok: r.tok, balance: r.tokenBalance, decimals: r.decimals, polVal });
      }
      if (r.lpBalance > 0n && r.totalSupply > 0n && r.reservePol > 0n && r.reserveToken > 0n) {
        const sharePct = (Number(r.lpBalance) / Number(r.totalSupply)) * 100;
        const myPol = (r.lpBalance * r.reservePol) / r.totalSupply;
        const myTok = (r.lpBalance * r.reserveToken) / r.totalSupply;
        const posPolVal = Number(ethers.formatUnits(myPol, 18)) * 2;
        lpPolTotal += posPolVal;
        lpItems.push({ row: r, sharePct, myPol, myTok, posPolVal });
      }
    }

    walletItems.sort((a, b) => (a.tok.native ? -1 : b.tok.native ? 1 : b.polVal - a.polVal));
    lpItems.sort((a, b) => b.posPolVal - a.posPolVal);

    const grandPol = walletPolTotal + lpPolTotal;
    const grandUsd = state.polUsd !== null ? ` (≈ ${fmtUsd(grandPol * state.polUsd)})` : "";
    $("portTotalText").textContent = t("portTotal", { pol: fmtNum(grandPol, 3), usd: grandUsd });
    $("portSubText").textContent = t("portBreakdown", { w: fmtNum(walletPolTotal, 3), l: fmtNum(lpPolTotal, 3) });

    if (!walletItems.length && !lpItems.length) {
      const empty = document.createElement("div");
      empty.className = "pool-box";
      empty.textContent = t("portEmpty");
      body.appendChild(empty);
      return;
    }

    if (walletItems.length) {
      const h = document.createElement("div");
      h.className = "section-head";
      h.textContent = t("portWalletHead", { n: walletItems.length });
      body.appendChild(h);

      const list = document.createElement("div");
      list.className = "pools-list";
      list.style.maxHeight = "240px";

      for (const item of walletItems) {
        const card = document.createElement("div");
        card.className = "pool-item";

        const top = document.createElement("div");
        top.className = "pool-top";
        const title = document.createElement("div");
        title.className = "pool-title";
        title.textContent = `${item.tok.emoji} ${item.tok.native ? item.tok.nome : getSignoName(item.tok)} `;
        const sym = document.createElement("span");
        sym.className = "pool-sym";
        sym.textContent = `(${item.tok.symbol})`;
        title.appendChild(sym);

        const right = document.createElement("div");
        right.className = "pool-tvl";
        right.textContent = `${fmt(item.balance, 4, item.decimals)} ${item.tok.symbol}`;
        const sub = document.createElement("small");
        const usdStr = state.polUsd !== null && item.polVal > 0 ? ` · ≈ ${fmtUsd(item.polVal * state.polUsd)}` : "";
        sub.textContent = item.tok.native
          ? (state.polUsd !== null ? `≈ ${fmtUsd(item.polVal * state.polUsd)}` : t("nativeCoin"))
          : `≈ ${fmtNum(item.polVal, 4)} POL${usdStr}`;
        right.appendChild(sub);

        top.appendChild(title);
        top.appendChild(right);
        card.appendChild(top);

        const actions = document.createElement("div");
        actions.className = "pool-actions";

        if (item.tok.native) {
          const buyBtn = document.createElement("button");
          buyBtn.type = "button";
          buyBtn.className = "pill-btn primary";
          buyBtn.textContent = t("btnTradePol");
          buyBtn.addEventListener("click", () => {
            $("fromToken").value = "pol";
            state.prevFrom = "pol";
            state.swapMode = "exactIn";
            switchTab("swap");
            refreshBalances();
          });
          actions.appendChild(buyBtn);
        } else {
          const sellBtn = document.createElement("button");
          sellBtn.type = "button";
          sellBtn.className = "pill-btn primary";
          sellBtn.textContent = t("btnSellPol");
          sellBtn.addEventListener("click", () => {
            $("fromToken").value = item.tok.key;
            $("toToken").value = "pol";
            state.prevFrom = item.tok.key;
            state.prevTo = "pol";
            state.swapMode = "exactIn";
            $("amount").value = "";
            $("amountOut").value = "";
            switchTab("swap");
            refreshBalances();
            refreshQuote(false);
          });

          const liqBtn = document.createElement("button");
          liqBtn.type = "button";
          liqBtn.className = "pill-btn";
          liqBtn.textContent = t("btnAddLiqShort");
          liqBtn.addEventListener("click", () => setLiqPair(item.tok.key, "pol", "add"));

          const mmBtn = document.createElement("button");
          mmBtn.type = "button";
          mmBtn.className = "pill-btn";
          mmBtn.textContent = "+ MetaMask";
          mmBtn.addEventListener("click", () => watchTokenInWallet(item.tok));

          actions.appendChild(sellBtn);
          actions.appendChild(liqBtn);
          actions.appendChild(mmBtn);
        }

        card.appendChild(actions);
        list.appendChild(card);
      }
      body.appendChild(list);
    }

    if (lpItems.length) {
      const h = document.createElement("div");
      h.className = "section-head";
      h.textContent = t("portLpHead", { n: lpItems.length });
      body.appendChild(h);

      const list = document.createElement("div");
      list.className = "pools-list";
      list.style.maxHeight = "240px";

      for (const lp of lpItems) {
        const r = lp.row;
        const card = document.createElement("div");
        card.className = "pool-item";

        const top = document.createElement("div");
        top.className = "pool-top";
        const title = document.createElement("div");
        title.className = "pool-title";
        title.textContent = `💧 ${r.tok.symbol}/POL `;
        const sym = document.createElement("span");
        sym.className = "pool-sym";
        sym.textContent = `(${fmtNum(lp.sharePct, 2)}%)`;
        title.appendChild(sym);

        const right = document.createElement("div");
        right.className = "pool-tvl";
        right.textContent = `≈ ${fmtNum(lp.posPolVal, 3)} POL`;
        if (state.polUsd !== null) {
          const sm = document.createElement("small");
          sm.textContent = `≈ ${fmtUsd(lp.posPolVal * state.polUsd)}`;
          right.appendChild(sm);
        }
        top.appendChild(title);
        top.appendChild(right);
        card.appendChild(top);

        const stats = document.createElement("div");
        stats.className = "pool-stats";
        stats.textContent = `${t("portUnderlying")}: ${fmt(lp.myTok, 2, r.decimals)} ${r.tok.symbol} + ${fmt(lp.myPol, 4, 18)} POL`;
        card.appendChild(stats);

        const actions = document.createElement("div");
        actions.className = "pool-actions";

        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "pill-btn primary";
        addBtn.textContent = t("btnAddLiqShort");
        addBtn.addEventListener("click", () => setLiqPair(r.tok.key, "pol", "add"));

        const remBtn = document.createElement("button");
        remBtn.type = "button";
        remBtn.className = "pill-btn";
        remBtn.textContent = t("subRemove");
        remBtn.addEventListener("click", () => setLiqPair(r.tok.key, "pol", "remove"));

        actions.appendChild(addBtn);
        actions.appendChild(remBtn);
        card.appendChild(actions);
        list.appendChild(card);
      }
      body.appendChild(list);
    }
  }

  // ---------- Atividade On-Chain ao Vivo (eth_getLogs + Sparkline) ----------

  async function loadLiveActivity(loadOlder = false) {
    const seq = ++state.liveSeq;
    const prov = getReadProvider();
    const logBox = $("liveFeedLog");
    const rangeEl = $("liveRangeInfo");
    const olderBtn = $("liveOlderBtn");

    if (!prov) return;

    state.liveLoading = true;
    olderBtn.disabled = true;
    if (!loadOlder) {
      state.liveEvents = [];
      logBox.textContent = t("liveScanning");
      rangeEl.textContent = "";
      $("sparkWrap").hidden = true;
    }

    try {
      if (!state.poolsData.length) {
        await loadAllPools(false);
        if (seq !== state.liveSeq) return;
      }

      const filterKey = $("livePairFilter").value || "all";
      const targets = state.poolsData.filter(
        (r) => r.pairAddr && r.pairAddr !== ethers.ZeroAddress && (filterKey === "all" || r.tok.key === filterKey)
      );

      if (!targets.length) {
        logBox.textContent = t("noPoolsMatch");
        return;
      }

      let toBlock, fromBlock;
      if (loadOlder && state.liveFromBlock !== null) {
        toBlock = Math.max(0, state.liveFromBlock - 1);
        fromBlock = Math.max(0, toBlock - LOG_SPAN + 1);
      } else {
        const latest = await prov.getBlockNumber();
        if (seq !== state.liveSeq) return;
        toBlock = latest;
        fromBlock = Math.max(0, latest - LOG_SPAN + 1);
        state.liveToBlock = toBlock;
      }

      // Query each pair individually in small batches of 4 (compatible with PublicNode eth_getLogs limits)
      const fetched = [];
      const batchSize = 4;
      for (let i = 0; i < targets.length; i += batchSize) {
        const chunk = targets.slice(i, i + batchSize);
        const res = await Promise.all(chunk.map(async (row) => {
          try {
            const logs = await prov.getLogs({
              address: row.pairAddr,
              topics: [[SWAP_TOPIC, MINT_TOPIC, BURN_TOPIC]],
              fromBlock,
              toBlock
            });
            return logs.map((lg) => decodePairLog(lg, row)).filter(Boolean);
          } catch (_) {
            return [];
          }
        }));
        if (seq !== state.liveSeq) return;
        for (const arr of res) fetched.push(...arr);
      }

      state.liveFromBlock = fromBlock;
      const seen = new Set(state.liveEvents.map((e) => `${e.txHash}_${e.logIndex}`));
      for (const ev of fetched) {
        const id = `${ev.txHash}_${ev.logIndex}`;
        if (!seen.has(id)) {
          seen.add(id);
          state.liveEvents.push(ev);
        }
      }
      state.liveEvents.sort((a, b) => (b.blockNumber - a.blockNumber) || (b.logIndex - a.logIndex));
      renderLiveActivity();
    } catch (_) {
      if (seq !== state.liveSeq) return;
      logBox.textContent = t("liveError");
    } finally {
      if (seq === state.liveSeq) {
        state.liveLoading = false;
        olderBtn.disabled = false;
      }
    }
  }

  function decodePairLog(lg, row) {
    try {
      const parsed = pairIface.parseLog({ topics: lg.topics, data: lg.data });
      if (!parsed) return null;
      const isTok0 = row.token0IsSigno;
      const base = {
        tok: row.tok,
        decimals: row.decimals,
        blockNumber: lg.blockNumber,
        logIndex: lg.index !== undefined ? lg.index : (lg.logIndex || 0),
        txHash: lg.transactionHash
      };

      if (parsed.name === "Swap") {
        const a0In = parsed.args[1];
        const a1In = parsed.args[2];
        const a0Out = parsed.args[3];
        const a1Out = parsed.args[4];
        const tokIn = isTok0 ? a0In : a1In;
        const polIn = isTok0 ? a1In : a0In;
        const tokOut = isTok0 ? a0Out : a1Out;
        const polOut = isTok0 ? a1Out : a0Out;

        const isBuy = polIn > 0n && tokOut > 0n;
        const polAmt = isBuy ? polIn : polOut;
        const tokAmt = isBuy ? tokOut : tokIn;
        const polNum = Number(ethers.formatUnits(polAmt, 18));
        const tokNum = Number(ethers.formatUnits(tokAmt, row.decimals));
        const pricePolPerTok = tokNum > 0 ? polNum / tokNum : null;

        return { ...base, type: "swap", isBuy, polAmt, tokAmt, pricePolPerTok };
      }
      if (parsed.name === "Mint" || parsed.name === "Burn") {
        const a0 = parsed.args[1];
        const a1 = parsed.args[2];
        const tokAmt = isTok0 ? a0 : a1;
        const polAmt = isTok0 ? a1 : a0;
        return { ...base, type: parsed.name === "Mint" ? "mint" : "burn", polAmt, tokAmt };
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  function renderSparkline(events, filterKey) {
    const wrap = $("sparkWrap");
    if (filterKey === "all") {
      wrap.hidden = true;
      return;
    }
    const swaps = events
      .filter((e) => e.type === "swap" && e.tok.key === filterKey && e.pricePolPerTok > 0)
      .slice()
      .reverse();

    if (swaps.length < 2) {
      wrap.hidden = true;
      return;
    }

    const sym = swaps[0].tok.symbol;
    const prices = swaps.map((s) => s.pricePolPerTok);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const span = maxP - minP || maxP * 0.01 || 1;

    const w = 320;
    const h = 44;
    const pad = 4;
    const pts = prices.map((p, i) => {
      const x = pad + (i / (prices.length - 1)) * (w - pad * 2);
      const y = h - pad - ((p - minP) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");

    const deltaPct = ((prices[prices.length - 1] - prices[0]) / prices[0]) * 100;
    $("sparkTitle").textContent = t("sparkLabel", { sym, n: swaps.length });
    $("sparkDelta").textContent = `${deltaPct >= 0 ? "+" : ""}${fmtNum(deltaPct, 2)}%`;
    $("sparkDelta").style.color = deltaPct >= 0 ? "#b8ffd9" : "#ffb0b0";

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", String(h));

    const poly = document.createElementNS(svgNS, "polyline");
    poly.setAttribute("fill", "none");
    poly.setAttribute("stroke", "#ff8edb");
    poly.setAttribute("stroke-width", "2.2");
    poly.setAttribute("stroke-linecap", "round");
    poly.setAttribute("stroke-linejoin", "round");
    poly.setAttribute("points", pts);
    svg.appendChild(poly);

    const host = $("sparkSvg");
    host.textContent = "";
    host.appendChild(svg);
    wrap.hidden = false;
  }

  function renderLiveActivity() {
    const logBox = $("liveFeedLog");
    const rangeEl = $("liveRangeInfo");
    const filterKey = $("livePairFilter").value || "all";

    const fromStr = state.liveFromBlock !== null ? state.liveFromBlock.toLocaleString(locale()) : "—";
    const toStr = state.liveToBlock !== null ? state.liveToBlock.toLocaleString(locale()) : "—";

    const events = state.liveEvents.filter((e) => filterKey === "all" || e.tok.key === filterKey);
    rangeEl.textContent = state.liveFromBlock !== null
      ? t("liveRange", { from: fromStr, to: toStr, count: events.length })
      : "";

    renderSparkline(events, filterKey);

    logBox.textContent = "";
    if (!events.length) {
      const p = document.createElement("p");
      const em = document.createElement("em");
      em.textContent = t("liveEmpty", { from: fromStr, to: toStr });
      p.appendChild(em);
      logBox.appendChild(p);
      return;
    }

    for (const ev of events.slice(0, 30)) {
      const row = document.createElement("div");
      row.className = "feed-row";

      const left = document.createElement("div");
      const polNum = Number(ethers.formatUnits(ev.polAmt, 18));
      const usdVal = state.polUsd !== null
        ? ` (${fmtUsd(polNum * (ev.type === "swap" ? 1 : 2) * state.polUsd)})`
        : "";

      let mainTxt = "";
      if (ev.type === "swap") {
        mainTxt = ev.isBuy
          ? `🔄 ${fmt(ev.polAmt, 4, 18)} POL → ${ev.tok.emoji} ${fmt(ev.tokAmt, 3, ev.decimals)} ${ev.tok.symbol}${usdVal}`
          : `🔄 ${ev.tok.emoji} ${fmt(ev.tokAmt, 3, ev.decimals)} ${ev.tok.symbol} → ${fmt(ev.polAmt, 4, 18)} POL${usdVal}`;
      } else if (ev.type === "mint") {
        mainTxt = `💧 +LP: ${fmt(ev.tokAmt, 2, ev.decimals)} ${ev.tok.symbol} + ${fmt(ev.polAmt, 3, 18)} POL${usdVal}`;
      } else {
        mainTxt = `🔥 -LP: ${fmt(ev.tokAmt, 2, ev.decimals)} ${ev.tok.symbol} + ${fmt(ev.polAmt, 3, 18)} POL${usdVal}`;
      }

      left.appendChild(document.createTextNode(mainTxt));
      const sub = document.createElement("span");
      sub.className = "feed-sub";
      sub.textContent = `#${ev.blockNumber.toLocaleString(locale())}`;
      left.appendChild(sub);

      const link = document.createElement("a");
      link.href = `${NET.explorer}/tx/${ev.txHash}`;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = t("viewTx");

      row.appendChild(left);
      row.appendChild(link);
      logBox.appendChild(row);
    }
  }

  // ---------- Modal Contratos Oficiais & Transparência ----------

  function openContractsModal() {
    $("contractsModalTitle").textContent = t("contractsModalTitle");
    $("contractsNote").textContent = t("contractsNote", { net: NET.name, cid: NET.chainId });

    const list = $("contractsList");
    list.textContent = "";

    const core = [
      { label: "UniswapV2Factory", addr: NET.factory },
      { label: "UniswapV2Router02", addr: NET.router },
      { label: "SignoFarm (Staking)", addr: NET.farm },
      { label: "SignoTreasuryVault (SING Lock & Burn)", addr: NET.vault },
      { label: "SignoMultiVault (12 Signos Lock & Burn)", addr: NET.multiVault },
      { label: "SignoZodiacNFT (ERC-1155)", addr: NET.nft },
      { label: "SignoLocker (LP & Token Timelock)", addr: NET.locker },
      { label: "WPOL / WMATIC", addr: NET.wmatic },
      { label: "Chainlink POL/USD", addr: NET.polUsdFeed },
      { label: "Multicall3", addr: NET.multicall3 }
    ].filter((c) => c.addr);

    const hCore = document.createElement("div");
    hCore.className = "section-head";
    hCore.style.marginTop = "2px";
    hCore.textContent = t("contractsCoreHead");
    list.appendChild(hCore);

    for (const c of core) {
      list.appendChild(buildContractRow(c.label, c.addr, null));
    }

    const majors = configuredMajorTokens();
    if (majors.length) {
      const hMaj = document.createElement("div");
      hMaj.className = "section-head";
      hMaj.textContent = t("contractsMajorsHead", { n: majors.length });
      list.appendChild(hMaj);
      for (const mk of majors) {
        list.appendChild(buildContractRow(`${mk.emoji} ${getSignoName(mk)} (${mk.symbol})`, mk.address, mk));
      }
    }

    const tokens = configuredSignoTokens();
    const hTok = document.createElement("div");
    hTok.className = "section-head";
    hTok.textContent = t("contractsTokensHead", { n: tokens.length });
    list.appendChild(hTok);

    for (const tk of tokens) {
      list.appendChild(buildContractRow(`${tk.emoji} ${getSignoName(tk)} (${tk.symbol})`, tk.address, tk));
    }

    $("contractsModal").hidden = false;
  }

  function buildContractRow(label, addr, tokenObj) {
    const row = document.createElement("div");
    row.className = "contract-row";

    const info = document.createElement("div");
    info.className = "contract-info";
    const name = document.createElement("div");
    name.className = "contract-name";
    name.textContent = label;
    const addrEl = document.createElement("div");
    addrEl.className = "contract-addr";
    addrEl.textContent = shortAddr(addr);
    addrEl.title = addr;
    info.appendChild(name);
    info.appendChild(addrEl);

    const acts = document.createElement("div");
    acts.className = "contract-acts";

    if (tokenObj) {
      const mmBtn = document.createElement("button");
      mmBtn.type = "button";
      mmBtn.className = "pill-btn icon-only";
      mmBtn.textContent = "+MM";
      mmBtn.title = "+ MetaMask";
      mmBtn.addEventListener("click", () => watchTokenInWallet(tokenObj));
      acts.appendChild(mmBtn);
    }

    const cpBtn = document.createElement("button");
    cpBtn.type = "button";
    cpBtn.className = "pill-btn icon-only";
    cpBtn.textContent = "📋";
    cpBtn.title = addr;
    cpBtn.addEventListener("click", () => copyAddress(label, addr));

    const exp = document.createElement("a");
    exp.className = "pill-btn icon-only";
    exp.href = `${NET.explorer}/${tokenObj ? "token" : "address"}/${addr}`;
    exp.target = "_blank";
    exp.rel = "noopener noreferrer";
    exp.textContent = "↗";
    exp.title = "Polygonscan";

    acts.appendChild(cpBtn);
    acts.appendChild(exp);

    row.appendChild(info);
    row.appendChild(acts);
    return row;
  }

  function closeContractsModal() {
    $("contractsModal").hidden = true;
  }

  // ---------- Modal Importar Token ERC-20 Personalizado ----------

  function renderCustomTokensList() {
    const head = $("customTokensHead");
    const list = $("customTokensList");
    const customs = configuredCustomTokens();
    list.textContent = "";
    if (!customs.length) {
      head.hidden = true;
      return;
    }
    head.hidden = false;
    head.textContent = t("customTokensHead", { n: customs.length });
    for (const tk of customs) {
      const row = document.createElement("div");
      row.className = "contract-row";

      const info = document.createElement("div");
      info.className = "contract-info";
      const nm = document.createElement("div");
      nm.className = "contract-name";
      nm.textContent = `💎 ${tk.nome} (${tk.symbol}) · ${tk.decimals} dec`;
      const ad = document.createElement("div");
      ad.className = "contract-addr";
      ad.textContent = shortAddr(tk.address);
      ad.title = tk.address;
      info.appendChild(nm);
      info.appendChild(ad);

      const acts = document.createElement("div");
      acts.className = "contract-acts";

      const exp = document.createElement("a");
      exp.className = "pill-btn icon-only";
      exp.href = `${NET.explorer}/token/${tk.address}`;
      exp.target = "_blank";
      exp.rel = "noopener noreferrer";
      exp.textContent = "↗";
      exp.title = "Polygonscan";

      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "pill-btn icon-only";
      rm.textContent = "✕";
      rm.title = state.lang === "en" ? "Remove" : "Remover";
      rm.addEventListener("click", () => removeCustomToken(tk));

      acts.appendChild(exp);
      acts.appendChild(rm);
      row.appendChild(info);
      row.appendChild(acts);
      list.appendChild(row);
    }
  }

  function openImportModal() {
    state.pendingImport = null;
    $("importModalTitle").textContent = t("importModalTitle");
    $("importWarnNote").textContent = t("importWarnNote");
    $("importAddr").placeholder = t("phImportAddr");
    $("importAddr").value = "";
    $("importLookupBtn").textContent = t("btnLookup");
    $("importConfirmBtn").textContent = t("btnImportConfirm");
    $("importPreview").hidden = true;
    $("importPreview").classList.remove("warn");
    $("importConfirmBtn").hidden = true;
    renderCustomTokensList();
    $("importModal").hidden = false;
  }

  function closeImportModal() {
    $("importModal").hidden = true;
  }

  async function lookupImportToken() {
    const raw = String($("importAddr").value || "").trim();
    const preview = $("importPreview");
    const confirmBtn = $("importConfirmBtn");

    state.pendingImport = null;
    confirmBtn.hidden = true;
    preview.hidden = false;
    preview.classList.remove("warn");

    if (!ethers.isAddress(raw)) {
      preview.textContent = t("importInvalidAddr");
      preview.classList.add("warn");
      return;
    }

    const addr = ethers.getAddress(raw);
    const lower = addr.toLowerCase();

    if (NET.wmatic && lower === NET.wmatic.toLowerCase()) {
      preview.textContent = t("importAlreadyListed", { sym: "POL/WPOL" });
      preview.classList.add("warn");
      return;
    }

    const existing = configuredErc20Tokens().find((tk) => tk.address.toLowerCase() === lower);
    if (existing) {
      preview.textContent = t("importAlreadyListed", { sym: existing.symbol });
      preview.classList.add("warn");
      return;
    }

    const prov = getReadProvider();
    if (!prov) {
      preview.textContent = t("importNotErc20");
      preview.classList.add("warn");
      return;
    }

    preview.textContent = t("importLookingUp");
    try {
      const code = await prov.getCode(addr);
      if (!code || code === "0x") throw new Error("not contract");
      const c = new ethers.Contract(addr, ERC20_ABI, prov);
      const [name, symbol, decimals, supply, pairAddr] = await Promise.all([
        c.name().catch(() => "Token"),
        c.symbol(),
        c.decimals(),
        c.totalSupply().catch(() => 0n),
        getPairAddress(addr, NET.wmatic)
      ]);
      const decNum = Number(decimals);
      if (!symbol || !Number.isInteger(decNum) || decNum < 0 || decNum > 36) {
        throw new Error("invalid metadata");
      }

      state.pendingImport = { address: addr, name: String(name).slice(0, 40), symbol: String(symbol).slice(0, 16), decimals: decNum };

      const pairNote = pairAddr && pairAddr !== ethers.ZeroAddress
        ? (state.lang === "en" ? "Pair with POL exists on SignoSwap ✓" : "Par com POL já existe na SignoSwap ✓")
        : (state.lang === "en" ? "No POL pool yet (you can create it in Liquidity)" : "Ainda sem pool com POL (você pode criar em Liquidez)");

      preview.textContent =
        `💎 ${state.pendingImport.name} (${state.pendingImport.symbol})\n` +
        `${addr}\n` +
        `Decimals: ${decNum} · Supply: ${fmt(supply, 2, decNum)}\n` +
        pairNote;
      confirmBtn.hidden = false;
    } catch (_) {
      preview.textContent = t("importNotErc20");
      preview.classList.add("warn");
    }
  }

  function confirmImportToken() {
    if (!state.pendingImport) return;
    const item = state.pendingImport;
    const list = loadCustomTokensRaw().filter((c) => c.address.toLowerCase() !== item.address.toLowerCase());
    list.push(item);
    saveCustomTokensRaw(list);

    const newKey = `custom_${item.address.toLowerCase()}`;
    state.pendingImport = null;
    closeImportModal();

    applyLanguage();
    $("toToken").value = newKey;
    state.prevTo = newKey;
    if ($("fromToken").value === newKey) {
      $("fromToken").value = "pol";
      state.prevFrom = "pol";
    }
    setStatus(t("importSuccess", { sym: item.symbol }), "ok", `${NET.explorer}/token/${item.address}`);
    refreshAll();
  }

  function removeCustomToken(tok) {
    const list = loadCustomTokensRaw().filter((c) => c.address.toLowerCase() !== tok.address.toLowerCase());
    saveCustomTokensRaw(list);

    const fallback = CFG.signos[0].key;
    if ($("fromToken").value === tok.key) $("fromToken").value = "pol";
    if ($("toToken").value === tok.key) $("toToken").value = fallback;
    if ($("liqTokenA").value === tok.key) $("liqTokenA").value = fallback;
    if ($("liqTokenB").value === tok.key) $("liqTokenB").value = "pol";

    renderCustomTokensList();
    applyLanguage();
    refreshAll();
    setStatus(t("importRemoved", { sym: tok.symbol }));
  }

  // ---------- Slippage ----------

  function setSlippageBps(bps, fromCustom = false) {
    state.slippageBps = bps;
    document.querySelectorAll(".slip-btn").forEach((b) => {
      b.classList.toggle("active", !fromCustom && BigInt(b.dataset.bps) === bps);
    });
    const warn = $("slipWarn");
    if (bps > 500n) {
      warn.hidden = false;
      warn.textContent = t("slipHigh", { pct: fmtNum(Number(bps) / 100, 2) });
    } else {
      warn.hidden = true;
    }
    refreshQuote(true);
    updateRemovePreview();
    updateSwapButtonState();
  }

  // ---------- Histórico Local ----------

  function loadHistory() {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    } catch (_) {
      return [];
    }
  }

  function addHistory(text, hash) {
    const list = loadHistory();
    list.unshift({ text, hash, when: Date.now() });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 20)));
    renderHistory();
  }

  function renderHistory() {
    const box = $("historyLog");
    box.textContent = "";
    const list = loadHistory();
    if (!list.length) {
      const p = document.createElement("p");
      const em = document.createElement("em");
      em.textContent = t("historyEmpty");
      p.appendChild(em);
      box.appendChild(p);
      return;
    }
    for (const item of list) {
      const p = document.createElement("p");
      const when = new Date(item.when).toLocaleString(locale(), {
        day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
      });
      p.textContent = `${when} · ${item.text} `;
      if (item.hash) {
        const a = document.createElement("a");
        a.href = NET.explorer + "/tx/" + item.hash;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = t("viewTx");
        p.appendChild(a);
      }
      box.appendChild(p);
    }
  }

  // ---------- Interface & Idioma (PT | EN) ----------

  function fillGroupedSelect(select, selectedKey) {
    select.textContent = "";
    const majorGroup = document.createElement("optgroup");
    majorGroup.label = t("grpMajors");
    for (const tok of [NATIVE, ...configuredMajorTokens()]) {
      const opt = document.createElement("option");
      opt.value = tok.key;
      opt.textContent = `${tok.emoji} ${tok.native ? tok.nome : getSignoName(tok)} (${tok.symbol})`;
      majorGroup.appendChild(opt);
    }
    select.appendChild(majorGroup);

    const signoTokens = configuredSignoTokens();
    if (signoTokens.length) {
      const signoGroup = document.createElement("optgroup");
      signoGroup.label = t("grpSignos");
      for (const tok of signoTokens) {
        const opt = document.createElement("option");
        opt.value = tok.key;
        opt.textContent = `${tok.emoji} ${getSignoName(tok)} (${tok.symbol})`;
        signoGroup.appendChild(opt);
      }
      select.appendChild(signoGroup);
    }

    const customTokens = configuredCustomTokens();
    if (customTokens.length) {
      const customGroup = document.createElement("optgroup");
      customGroup.label = t("grpCustom");
      for (const tok of customTokens) {
        const opt = document.createElement("option");
        opt.value = tok.key;
        opt.textContent = `${tok.emoji} ${tok.nome} (${tok.symbol})`;
        customGroup.appendChild(opt);
      }
      select.appendChild(customGroup);
    }

    if (selectedKey && configuredTokens().some((tk) => tk.key === selectedKey)) {
      select.value = selectedKey;
    }
  }

  function fillLivePairFilter(selectedKey) {
    const sel = $("livePairFilter");
    sel.textContent = "";
    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = t("allPairs");
    sel.appendChild(allOpt);
    for (const tk of configuredErc20Tokens()) {
      const opt = document.createElement("option");
      opt.value = tk.key;
      opt.textContent = `${tk.emoji} ${getSignoName(tk)}/POL (${tk.symbol})`;
      sel.appendChild(opt);
    }
    sel.value = selectedKey || "all";
  }

  function updateDesc() {
    if (state.activeTab === "pools") {
      $("descSigno").textContent = t("descPools");
      return;
    }
    if (state.activeTab === "farm") {
      $("descSigno").textContent = t("descFarm");
      return;
    }
    if (state.activeTab === "portfolio") {
      $("descSigno").textContent = t("descPortfolio");
      return;
    }
    const key = state.activeTab === "liq" ? $("liqTokenA").value : $("fromToken").value;
    const signo = signoByKey(key);
    $("descSigno").textContent = signo ? getSignoDesc(signo) : t("descPol");
  }

  function applyLanguage() {
    document.documentElement.lang = state.lang === "en" ? "en" : "pt-br";
    $("langBtn").textContent = state.lang === "en" ? "EN" : "PT";

    $("tabSwap").textContent = t("tabSwap");
    $("tabLiq").textContent = t("tabLiq");
    $("tabPools").textContent = t("tabPools");
    $("tabFarm").textContent = t("tabFarm");
    $("tabPortfolio").textContent = t("tabPortfolio");

    $("lblFrom").textContent = t("lblFrom");
    $("lblTo").textContent = t("lblTo");
    $("amount").placeholder = t("phAmountIn");
    $("amountOut").placeholder = t("phAmountOut");
    $("lblSlippage").textContent = t("lblSlippage");
    $("slippageCustom").placeholder = t("phCustomSlip");
    $("lblExactApprove").textContent = t("lblExactApprove");
    $("lblFeeOnTransfer").textContent = t("lblFeeOnTransfer");
    $("openImportBtn").textContent = t("btnImportShort");
    $("openImportFooterBtn").textContent = t("btnImportFooter");
    $("lblLpFee").textContent = t("lblLpFee");
    $("lblGasEst").textContent = t("lblGasEst");

    $("subAdd").textContent = t("subAdd");
    $("subRemove").textContent = t("subRemove");
    $("lblLiqTokenA").textContent = t("lblLiqTokenA");
    $("lblLiqTokenB").textContent = t("lblLiqTokenB");
    $("addLiqBtn").textContent = t("btnAddLiq");
    $("liqAddHint").textContent = t("liqAddHint");
    $("lblRemovePct").textContent = t("lblRemovePct");
    $("removeLiqBtn").textContent = t("btnRemoveLiq");
    $("liqRemoveHint").textContent = t("liqRemoveHint");

    $("subPoolList").textContent = t("subPoolList");
    $("subPoolRanking").textContent = t("subPoolRanking");
    $("scopeZodiac").textContent = t("scopeZodiac");
    $("scopeAll").textContent = t("scopeAll");
    $("sortTvl").textContent = t("sortTvl");
    $("sortPrice").textContent = t("sortPrice");
    $("sortVol").textContent = t("sortVol");
    $("scanVolBtn").textContent = state.volumeScanning
      ? t("scanningVol")
      : (state.volumeScanned ? t("volScanned") : t("scanVolBtn"));

    $("refreshPoolsBtn").textContent = t("btnRefresh");
    $("refreshFarmBtn").textContent = t("btnRefresh");
    $("refreshPortBtn").textContent = t("btnRefresh");
    $("poolSearch").placeholder = t("phPoolSearch");
    $("lblOnlyMyPools").textContent = t("lblOnlyMyPools");

    $("actLocalTab").textContent = t("actLocalTab");
    $("actLiveTab").textContent = t("actLiveTab");
    $("liveOlderBtn").textContent = t("olderBlocks");

    $("footerLine1").textContent = t("footer1");
    $("footerLine2").textContent = t("footer2");
    $("openContractsBtn").textContent = t("btnContracts");
    if ($("nftsLink")) $("nftsLink").textContent = t("btnNfts");
    $("aboutLink").textContent = t("btnAbout");
    $("tokenListLink").textContent = t("btnTokenList");
    $("privacyLink").textContent = t("btnPrivacy");
    $("installAppBtn").textContent = t("btnInstall");
    $("walletModalTitle").textContent = t("walletModalTitle");

    const fromVal = $("fromToken").value || "pol";
    const toVal = $("toToken").value || CFG.signos[0].key;
    const liqAVal = $("liqTokenA").value || CFG.signos[0].key;
    const liqBVal = $("liqTokenB").value || "pol";
    const liveVal = $("livePairFilter").value || "all";

    fillGroupedSelect($("fromToken"), fromVal);
    fillGroupedSelect($("toToken"), toVal);
    fillGroupedSelect($("liqTokenA"), liqAVal);
    fillGroupedSelect($("liqTokenB"), liqBVal);
    fillLivePairFilter(liveVal);

    updateLiqLabels();
    updateConnectBtn();
    if (state.account && !state.chainOk) {
      $("networkBadge").textContent = t("wrongNet");
    }
    if (state.slippageBps > 500n) {
      $("slipWarn").textContent = t("slipHigh", { pct: fmtNum(Number(state.slippageBps) / 100, 2) });
    }

    updateDesc();
    updateSwapModeTags();
    updateSwapButtonState();
    refreshBalances();
    refreshQuote(true);
    updateLiqPrice();
    updateRemovePreview();
    updateMarketTicker();
    renderGuardianAndBurn();
    renderPools();
    renderRanking();
    renderFarm();
    renderPortfolio();
    renderHistory();
    if (state.liveFromBlock !== null) renderLiveActivity();
    if (!$("contractsModal").hidden) openContractsModal();
    if (!$("analyticsModal").hidden && state.analyticsRow) openPoolAnalytics(state.analyticsRow);
  }

  function renderContractLinks() {
    const span = $("contractLinks");
    span.textContent = "";
    const items = [
      { label: "Factory", addr: NET.factory },
      { label: "Router02", addr: NET.router }
    ].filter((x) => x.addr);

    items.forEach((item, idx) => {
      if (idx > 0) span.appendChild(document.createTextNode(" · "));
      const a = document.createElement("a");
      a.href = `${NET.explorer}/address/${item.addr}`;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = `${item.label} (${shortAddr(item.addr)})`;
      span.appendChild(a);
    });
  }

  function initSetup() {
    const erc20Tokens = configuredErc20Tokens();
    const firstSigno = configuredSignoTokens()[0];
    const defaultSecond = firstSigno ? firstSigno.key : (erc20Tokens[0] ? erc20Tokens[0].key : "pol");

    fillGroupedSelect($("fromToken"), "pol");
    fillGroupedSelect($("toToken"), defaultSecond);
    fillGroupedSelect($("liqTokenA"), defaultSecond);
    fillGroupedSelect($("liqTokenB"), "pol");
    fillLivePairFilter("all");

    state.prevFrom = $("fromToken").value;
    state.prevTo = $("toToken").value;
    state.prevLiqA = $("liqTokenA").value;
    state.prevLiqB = $("liqTokenB").value;

    $("networkBadge").textContent = NET.name;
    $("networkBadge").classList.remove("warn");

    const warn = $("setupWarn");
    if (!swapReady()) {
      warn.hidden = false;
      warn.textContent = t("btnNoCfg");
    } else {
      warn.hidden = true;
    }

    $("liqEmptyWarn").hidden = erc20Tokens.length > 0;

    renderContractLinks();
    applyLanguage();
    loadAllPools(true);
    refreshPoolInfo();
  }

  function bindEvents() {
    $("langBtn").addEventListener("click", () => {
      state.lang = state.lang === "pt" ? "en" : "pt";
      try {
        localStorage.setItem(LANG_KEY, state.lang);
      } catch (_) {
        // ignore
      }
      applyLanguage();
    });

    $("connectBtn").addEventListener("click", connectWallet);
    $("swapBtn").addEventListener("click", doSwap);
    $("addLiqBtn").addEventListener("click", addLiquidity);
    $("removeLiqBtn").addEventListener("click", removeLiquidity);

    $("fromToken").addEventListener("change", () => {
      const fromVal = $("fromToken").value;
      const toVal = $("toToken").value;
      if (fromVal === toVal) $("toToken").value = state.prevFrom;
      state.prevFrom = $("fromToken").value;
      state.prevTo = $("toToken").value;
      updateDesc();
      refreshBalances();
      refreshQuote(false);
    });

    $("toToken").addEventListener("change", () => {
      const fromVal = $("fromToken").value;
      const toVal = $("toToken").value;
      if (fromVal === toVal) $("fromToken").value = state.prevTo;
      state.prevFrom = $("fromToken").value;
      state.prevTo = $("toToken").value;
      updateDesc();
      refreshBalances();
      refreshQuote(false);
    });

    $("invertBtn").addEventListener("click", () => {
      const a = $("fromToken").value;
      const b = $("toToken").value;
      $("fromToken").value = b;
      $("toToken").value = a;
      state.prevFrom = b;
      state.prevTo = a;
      const oldIn = $("amount").value;
      const oldOut = $("amountOut").value;
      if (state.swapMode === "exactIn") {
        state.swapMode = "exactOut";
        $("amountOut").value = oldIn;
        $("amount").value = "";
      } else {
        state.swapMode = "exactIn";
        $("amount").value = oldOut;
        $("amountOut").value = "";
      }
      updateDesc();
      refreshBalances();
      refreshQuote(false);
    });

    $("amount").addEventListener("input", () => {
      state.swapMode = "exactIn";
      debouncedRefreshQuote();
    });

    $("amountOut").addEventListener("input", () => {
      state.swapMode = "exactOut";
      debouncedRefreshQuote();
    });

    document.querySelectorAll(".slip-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("slippageCustom").value = "";
        setSlippageBps(BigInt(btn.dataset.bps), false);
      });
    });

    $("slippageCustom").addEventListener("input", () => {
      const val = Number(String($("slippageCustom").value || "").replace(",", "."));
      if (Number.isFinite(val) && val >= 0.1 && val <= 49) {
        setSlippageBps(BigInt(Math.round(val * 100)), true);
      }
    });

    $("maxBtn").addEventListener("click", async () => {
      const tok = tokenByKey($("fromToken").value);
      if (!tok || !state.account || !state.chainOk) return;
      const [bal, dec] = await Promise.all([balanceOf(tok), getDecimals(tok)]);
      if (bal === null) return;
      let raw = formatInputAmount(bal, dec, 6);
      if (tok.native) {
        const reserveGas = ethers.parseUnits("0.05", 18);
        const keep = bal > reserveGas ? bal - reserveGas : 0n;
        raw = formatInputAmount(keep, 18, 6);
      }
      state.swapMode = "exactIn";
      $("amount").value = raw;
      refreshQuote(false);
    });

    $("liqTokenA").addEventListener("change", () => {
      if ($("liqTokenA").value === $("liqTokenB").value) {
        $("liqTokenB").value = state.prevLiqA;
      }
      state.prevLiqA = $("liqTokenA").value;
      state.prevLiqB = $("liqTokenB").value;
      $("liqAmountA").value = "";
      $("liqAmountB").value = "";
      updateDesc();
      updateLiqLabels();
      refreshBalances();
      refreshPoolInfo();
    });

    $("liqTokenB").addEventListener("change", () => {
      if ($("liqTokenA").value === $("liqTokenB").value) {
        $("liqTokenA").value = state.prevLiqB;
      }
      state.prevLiqA = $("liqTokenA").value;
      state.prevLiqB = $("liqTokenB").value;
      $("liqAmountA").value = "";
      $("liqAmountB").value = "";
      updateDesc();
      updateLiqLabels();
      refreshBalances();
      refreshPoolInfo();
    });

    $("liqAmountA").addEventListener("input", syncLiqFromA);
    $("liqAmountB").addEventListener("input", syncLiqFromB);

    $("liqAMaxBtn").addEventListener("click", async () => {
      const tok = tokenByKey($("liqTokenA").value);
      if (!tok || !state.account || !state.chainOk) return;
      const [bal, dec] = await Promise.all([balanceOf(tok), getDecimals(tok)]);
      if (bal === null) return;
      let val = bal;
      if (tok.native) {
        const reserveGas = ethers.parseUnits("0.05", 18);
        val = bal > reserveGas ? bal - reserveGas : 0n;
      }
      $("liqAmountA").value = formatInputAmount(val, dec, Math.min(6, dec));
      syncLiqFromA();
    });

    $("liqBMaxBtn").addEventListener("click", async () => {
      const tok = tokenByKey($("liqTokenB").value);
      if (!tok || !state.account || !state.chainOk) return;
      const [bal, dec] = await Promise.all([balanceOf(tok), getDecimals(tok)]);
      if (bal === null) return;
      let val = bal;
      if (tok.native) {
        const reserveGas = ethers.parseUnits("0.05", 18);
        val = bal > reserveGas ? bal - reserveGas : 0n;
      }
      $("liqAmountB").value = formatInputAmount(val, dec, Math.min(6, dec));
      syncLiqFromB();
    });

    $("removePctRange").addEventListener("input", updateRemovePreview);
    document.querySelectorAll(".pct-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("removePctRange").value = btn.dataset.pct;
        updateRemovePreview();
      });
    });

    document.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.querySelectorAll("[data-liqtab]").forEach((btn) => {
      btn.addEventListener("click", () => switchLiqSubtab(btn.dataset.liqtab));
    });

    document.querySelectorAll("[data-pooltab]").forEach((btn) => {
      btn.addEventListener("click", () => switchPoolSubtab(btn.dataset.pooltab));
    });

    $("marketTicker").addEventListener("click", () => {
      switchTab("pools");
      switchPoolSubtab("ranking");
    });

    document.querySelectorAll("[data-rankscope]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.rankScope = btn.dataset.rankscope;
        if (state.rankScope !== "zodiac") state.rankElement = null;
        document.querySelectorAll("[data-rankscope]").forEach((b) => {
          b.classList.toggle("active", b.dataset.rankscope === state.rankScope);
        });
        renderRanking();
      });
    });

    document.querySelectorAll("[data-ranksort]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.rankSort = btn.dataset.ranksort;
        document.querySelectorAll("[data-ranksort]").forEach((b) => {
          b.classList.toggle("active", b.dataset.ranksort === state.rankSort);
        });
        if (state.rankSort === "vol" && !state.volumeScanned) {
          scanRecentVolume();
        }
        renderRanking();
      });
    });

    $("scanVolBtn").addEventListener("click", scanRecentVolume);

    $("analyticsModalClose").addEventListener("click", closePoolAnalytics);
    $("analyticsModal").addEventListener("click", (e) => {
      if (e.target === $("analyticsModal")) closePoolAnalytics();
    });
    document.querySelectorAll("[data-chartspan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const span = Number(btn.dataset.chartspan) || LOG_SPAN;
        state.analyticsSpan = span;
        document.querySelectorAll("[data-chartspan]").forEach((b) => {
          b.classList.toggle("active", Number(b.dataset.chartspan) === span);
        });
        if (state.analyticsRow) loadPoolChart(state.analyticsRow, span);
      });
    });
    $("simLpPol").addEventListener("input", updateLpSimulator);

    document.querySelectorAll("[data-acttab]").forEach((btn) => {
      btn.addEventListener("click", () => switchActSubtab(btn.dataset.acttab));
    });

    $("livePairFilter").addEventListener("change", () => loadLiveActivity(false));
    $("liveRefreshBtn").addEventListener("click", () => loadLiveActivity(false));
    $("liveOlderBtn").addEventListener("click", () => loadLiveActivity(true));

    $("refreshPoolsBtn").addEventListener("click", () => loadAllPools(true));
    $("refreshFarmBtn").addEventListener("click", () => loadFarm());
    $("refreshPortBtn").addEventListener("click", async () => {
      await Promise.all([refreshBalances(), loadAllPools(true)]);
      renderPortfolio();
    });
    $("poolSearch").addEventListener("input", renderPools);
    $("onlyMyPools").addEventListener("change", renderPools);

    $("openContractsBtn").addEventListener("click", openContractsModal);
    $("contractsModalClose").addEventListener("click", closeContractsModal);
    $("contractsModal").addEventListener("click", (e) => {
      if (e.target === $("contractsModal")) closeContractsModal();
    });

    $("openImportBtn").addEventListener("click", openImportModal);
    $("openImportFooterBtn").addEventListener("click", openImportModal);
    $("importModalClose").addEventListener("click", closeImportModal);
    $("importModal").addEventListener("click", (e) => {
      if (e.target === $("importModal")) closeImportModal();
    });
    $("importLookupBtn").addEventListener("click", lookupImportToken);
    $("importAddr").addEventListener("keydown", (e) => {
      if (e.key === "Enter") lookupImportToken();
    });
    $("importConfirmBtn").addEventListener("click", confirmImportToken);

    $("feeOnTransfer").addEventListener("change", () => {
      const useFot = $("feeOnTransfer").checked;
      $("amountOut").disabled = useFot;
      if (useFot) {
        state.swapMode = "exactIn";
        refreshQuote(true);
      }
    });

    $("networkBadge").addEventListener("click", async () => {
      if (state.account && !state.chainOk) {
        if (await ensureNetwork()) await refreshAll();
      }
    });

    $("walletModalClose").addEventListener("click", closeWalletModal);
    $("walletModal").addEventListener("click", (e) => {
      if (e.target === $("walletModal")) closeWalletModal();
    });

    // Quando o usuário volta do app da carteira (MetaMask/Trust) para a SignoSwap no celular
    const checkResumeWc = () => {
      if (!document.hidden && !state.account && (activeWcProvider || hasSavedWcSession())) {
        resumeWalletConnectSession();
      }
    };
    document.addEventListener("visibilitychange", checkResumeWc);
    window.addEventListener("focus", checkResumeWc);

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      $("installAppBtn").hidden = false;
    });

    $("installAppBtn").addEventListener("click", async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      try {
        await state.deferredInstallPrompt.userChoice;
      } catch (_) {
        // ignore
      }
      state.deferredInstallPrompt = null;
      $("installAppBtn").hidden = true;
    });

    setInterval(() => {
      if (document.hidden || state.busy) return;
      if (state.activeTab === "swap") {
        const hasVal = state.swapMode === "exactOut"
          ? String($("amountOut").value || "").trim()
          : String($("amount").value || "").trim();
        if (hasVal) refreshQuote(true);
      }
    }, 15000);
  }

  // ---------- Fundo estelar ----------

  function startStars() {
    const canvas = $("backgroundCanvas");
    const ctx = canvas.getContext("2d");
    let width = window.innerWidth;
    let height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;

    class Star {
      constructor() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.radius = Math.random() * 1.2 + 0.3;
        this.speed = 0.1 + Math.random() * 0.3;
        this.alpha = Math.random() * 0.8 + 0.2;
        this.phase = Math.random() * 2 * Math.PI;
      }
      update() {
        this.x -= this.speed;
        this.phase += 0.03;
        this.alpha = 0.5 + 0.5 * Math.sin(this.phase);
        if (this.x < 0) {
          this.x = width;
          this.y = Math.random() * height;
        }
      }
      draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, 2 * Math.PI);
        ctx.fillStyle = `rgba(255, 255, 255, ${this.alpha.toFixed(2)})`;
        ctx.shadowColor = "white";
        ctx.shadowBlur = 4;
        ctx.fill();
      }
    }

    class Satellite {
      constructor() {
        this.reset();
      }
      reset() {
        this.x = Math.random() * width;
        this.y = Math.random() * height * 0.8 + height * 0.1;
        this.length = 20 + Math.random() * 30;
        this.speed = 0.5 + Math.random() * 0.7;
        this.alpha = 0.6 + Math.random() * 0.4;
      }
      update() {
        this.x -= this.speed;
        if (this.x < -this.length) {
          this.reset();
          this.x = width + this.length;
        }
      }
      draw() {
        const gradient = ctx.createLinearGradient(this.x, this.y, this.x + this.length, this.y);
        gradient.addColorStop(0, "rgba(255,255,255,0)");
        gradient.addColorStop(0.5, `rgba(255,255,255,${this.alpha.toFixed(2)})`);
        gradient.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x + this.length, this.y);
        ctx.shadowColor = "white";
        ctx.shadowBlur = 8;
        ctx.stroke();
      }
    }

    const stars = Array.from({ length: 150 }, () => new Star());
    const satellites = Array.from({ length: 8 }, () => new Satellite());

    // 🌌 Constelação Interativa dos 12 Signos ao redor da DEX (posições aleatórias a cada visita!)
    const CONST_PORTALS = [
      { sym: "♈", pt: "Áries · Trocar",       en: "Aries · Swap",          col: "#ff7a59", glow: "rgba(255,122,89,0.55)",  tab: "swap" },
      { sym: "♉", pt: "Touro · Liquidez",     en: "Taurus · Liquidity",    col: "#5ee89b", glow: "rgba(94,232,155,0.55)",  tab: "liq" },
      { sym: "♊", pt: "Gêmeos · Pools",       en: "Gemini · Pools",        col: "#ffd966", glow: "rgba(255,217,102,0.55)", tab: "pools" },
      { sym: "♋", pt: "Câncer · Farm 365d",   en: "Cancer · Farm 365d",    col: "#66c2ff", glow: "rgba(102,194,255,0.55)", tab: "farm" },
      { sym: "♌", pt: "Leão · NFTs 50% Burn", en: "Leo · 50% Burn NFTs",   col: "#ffa64d", glow: "rgba(255,166,77,0.55)",  href: "/nfts.html", internal: true },
      { sym: "♍", pt: "Virgem · Sobre",       en: "Virgo · Docs",          col: "#78ffb4", glow: "rgba(120,255,180,0.55)", href: "/sobre.html", internal: true },
      { sym: "♎", pt: "Libra · DeFiLlama",    en: "Libra · DeFiLlama",     col: "#ff8edb", glow: "rgba(255,142,219,0.55)", href: "https://defillama.com/protocol/signoswap" },
      { sym: "♏", pt: "Escorpião · GeckoTerminal", en: "Scorpio · GeckoTerminal", col: "#b97aff", glow: "rgba(185,122,255,0.55)", href: "https://www.geckoterminal.com/polygon_pos/signoswap/pools" },
      { sym: "♐", pt: "Sagitário · OpenSea",  en: "Sagittarius · OpenSea", col: "#ff6b81", glow: "rgba(255,107,129,0.55)", href: "https://opensea.io/collection/signoswap-zodiac-guardians" },
      { sym: "♑", pt: "Capricórnio · LP 1 Ano", en: "Capricorn · 1yr LP Lock", col: "#7ce6b8", glow: "rgba(124,230,184,0.55)", href: "https://polygonscan.com/tx/0xa9430fc25b2fff865be8a4feba6c80d149370e43d8bee24c86527b9b3ed4af0e" },
      { sym: "♒", pt: "Aquário · YouTube",    en: "Aquarius · YouTube",    col: "#5ceeff", glow: "rgba(92,238,255,0.55)",  href: "https://www.youtube.com/@SignoSwap" },
      { sym: "♓", pt: "Peixes · Telegram",    en: "Pisces · Telegram",     col: "#8cb4ff", glow: "rgba(140,180,255,0.55)", href: "https://t.me/SignoSwap" }
    ];

    // Embaralhamento Fisher-Yates para gerar uma constelação aleatória única a cada acesso
    const shuffled = CONST_PORTALS.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }

    // 6 âncoras no céu esquerdo + 6 no céu direito (em proporção da área livre ao redor do card)
    const SKY_SLOTS = [
      { side: "L", rx: 0.28, ry: 0.14 }, { side: "L", rx: 0.70, ry: 0.24 },
      { side: "L", rx: 0.22, ry: 0.42 }, { side: "L", rx: 0.68, ry: 0.56 },
      { side: "L", rx: 0.26, ry: 0.74 }, { side: "L", rx: 0.66, ry: 0.86 },
      { side: "R", rx: 0.30, ry: 0.16 }, { side: "R", rx: 0.74, ry: 0.28 },
      { side: "R", rx: 0.34, ry: 0.46 }, { side: "R", rx: 0.76, ry: 0.58 },
      { side: "R", rx: 0.30, ry: 0.76 }, { side: "R", rx: 0.72, ry: 0.87 }
    ];

    const constHost = $("zodiacConstellation");
    const constNodes = [];

    if (constHost) {
      constHost.innerHTML = "";
      shuffled.forEach((p, idx) => {
        const slot = SKY_SLOTS[idx];
        const el = document.createElement("a");
        el.className = "const-node";
        el.style.setProperty("--c-col", p.col);
        el.style.setProperty("--c-glow", p.glow);
        if (p.tab) {
          el.href = "#";
          el.addEventListener("click", (ev) => {
            ev.preventDefault();
            const btn = document.querySelector(`.tab[data-tab="${p.tab}"]`);
            if (btn) btn.click();
            window.scrollTo({ top: 0, behavior: "smooth" });
          });
        } else {
          el.href = p.href;
          if (!p.internal) {
            el.target = "_blank";
            el.rel = "noopener noreferrer";
          }
        }

        const symSpan = document.createElement("span");
        symSpan.textContent = p.sym;
        const tip = document.createElement("span");
        tip.className = "const-tip";
        tip.textContent = state.lang === "en" ? p.en : p.pt;
        el.title = tip.textContent;
        el.appendChild(symSpan);
        el.appendChild(tip);
        constHost.appendChild(el);

        constNodes.push({
          el,
          tip,
          portal: p,
          side: slot.side,
          rx: Math.min(0.84, Math.max(0.16, slot.rx + (Math.random() - 0.5) * 0.10)),
          ry: Math.min(0.90, Math.max(0.11, slot.ry + (Math.random() - 0.5) * 0.05)),
          phase: Math.random() * Math.PI * 2,
          speed: 0.0007 + Math.random() * 0.0005,
          ampX: 4 + Math.random() * 5,
          ampY: 5 + Math.random() * 6,
          x: 0,
          y: 0
        });
      });

      const langBtnEl = $("langBtn");
      if (langBtnEl) {
        langBtnEl.addEventListener("click", () => {
          setTimeout(() => {
            for (const n of constNodes) {
              const txt = state.lang === "en" ? n.portal.en : n.portal.pt;
              n.tip.textContent = txt;
              n.el.title = txt;
            }
          }, 20);
        });
      }
    }

    function resize() {
      const oldW = width || 1;
      const oldH = height || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
      const scaleX = width / oldW;
      const scaleY = height / oldH;
      for (const s of stars) {
        s.x *= scaleX;
        s.y *= scaleY;
      }
      for (const sat of satellites) {
        sat.x *= scaleX;
        sat.y *= scaleY;
      }
    }
    window.addEventListener("resize", resize);

    function animate(now) {
      const tNow = now || 0;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "rgba(26,0,43,0.3)";
      ctx.fillRect(0, 0, width, height);
      stars.forEach((s) => { s.update(); s.draw(); });
      satellites.forEach((s) => { s.update(); s.draw(); });

      // Posiciona os 12 signos e desenha as linhas estelares da constelação no céu lateral
      if (constNodes.length === 12 && width > 920) {
        const cardHalf = 300;
        const wingW = Math.max(120, (width - cardHalf * 2) * 0.5);
        for (const n of constNodes) {
          const baseX = n.side === "L"
            ? wingW * n.rx
            : (width - wingW) + wingW * n.rx;
          const baseY = height * n.ry;
          n.x = baseX + Math.cos(tNow * n.speed + n.phase) * n.ampX;
          n.y = baseY + Math.sin(tNow * n.speed * 1.15 + n.phase) * n.ampY;
          n.el.style.left = `${n.x.toFixed(1)}px`;
          n.el.style.top = `${n.y.toFixed(1)}px`;
        }

        // Linhas delicadas de constelação ligando os 6 signos da esquerda e os 6 da direita
        ctx.save();
        ctx.lineWidth = 1.1;
        ctx.shadowColor = "rgba(255, 160, 235, 0.75)";
        ctx.shadowBlur = 8;
        const drawChain = (startIdx) => {
          for (let i = 0; i < 5; i++) {
            const a = constNodes[startIdx + i];
            const b = constNodes[startIdx + i + 1];
            const pulse = 0.16 + 0.10 * Math.sin(tNow * 0.0014 + i);
            ctx.strokeStyle = `rgba(230, 185, 255, ${pulse.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
          // Fecha uma diagonal astral sutil para dar formato real de constelação
          const c0 = constNodes[startIdx + 1];
          const c3 = constNodes[startIdx + 3];
          ctx.strokeStyle = "rgba(180, 225, 255, 0.13)";
          ctx.beginPath();
          ctx.moveTo(c0.x, c0.y);
          ctx.lineTo(c3.x, c3.y);
          ctx.stroke();
        };
        drawChain(0);
        drawChain(6);
        ctx.restore();
      }

      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
  }

  const NFT_GUARDIAN_ABI = [
    "function totalSingBurned() view returns (uint256)",
    "function getUserBalances(address) view returns (uint256[13])"
  ];
  let cachedBurnSing = null;
  let cachedGuardianCount = 0;

  function renderGuardianAndBurn() {
    const banner = $("burnBanner");
    if (banner && cachedBurnSing !== null && cachedBurnSing > 0) {
      const loc = state.lang === "en" ? "en-US" : "pt-BR";
      const numStr = Math.round(cachedBurnSing).toLocaleString(loc);
      $("burnBannerText").textContent = state.lang === "en"
        ? `🔥 ${numStr} $SING burned forever (50% NFT burn)`
        : `🔥 ${numStr} $SING queimados p/ sempre (50% burn NFT)`;
      $("burnBannerCta").textContent = state.lang === "en" ? "Mint NFT ↗" : "Cunhar NFT ↗";
      banner.hidden = false;
    }
    const gBadge = $("guardianBadge");
    if (gBadge) {
      if (state.account && cachedGuardianCount > 0) {
        gBadge.textContent = state.lang === "en" ? "👑 Guardian" : "👑 Guardião";
        gBadge.title = state.lang === "en"
          ? `Verified Holder: ${cachedGuardianCount} SignoSwap Guardian NFT(s)`
          : `Holder Verificado: ${cachedGuardianCount} NFT(s) Guardião SignoSwap`;
        gBadge.hidden = false;
      } else {
        gBadge.hidden = true;
      }
    }
  }

  async function refreshGuardianAndBurn() {
    if (!NET.nft || !readProvider) return;
    try {
      const nft = new ethers.Contract(NET.nft, NFT_GUARDIAN_ABI, readProvider);
      const reqs = [nft.totalSingBurned()];
      if (state.account) reqs.push(nft.getUserBalances(state.account));
      const [burnedWei, bals] = await Promise.all(reqs);
      cachedBurnSing = Number(ethers.formatUnits(burnedWei, 18));
      cachedGuardianCount = bals ? bals.reduce((s, v) => s + Number(v), 0) : 0;
      renderGuardianAndBurn();
    } catch (_) {
      // silent non-critical UI enhancement
    }
  }

  if (CFG && CFG.telegramUrl) {
    const tgBtn = $("telegramSocialLink");
    if (tgBtn) {
      tgBtn.href = CFG.telegramUrl;
      tgBtn.hidden = false;
    }
  }

  initWalletDiscovery();
  initSetup();
  bindEvents();
  startStars();
  refreshGuardianAndBurn();
  tryAutoReconnect();
})();
