/* global ethers */
(function () {
  "use strict";

  const CFG = window.SIGNOSWAP_CONFIG;
  const NET = CFG.networks[CFG.active];

  const ERC20_ABI = [
    "function balanceOf(address) view returns (uint256)",
    "function allowance(address,address) view returns (uint256)",
    "function approve(address,uint256) returns (bool)",
    "function decimals() view returns (uint8)",
    "function symbol() view returns (string)"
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
    "function approve(address,uint256) returns (bool)"
  ];

  const ROUTER_ABI = [
    "function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)",
    "function getAmountsIn(uint256 amountOut, address[] path) view returns (uint256[] amounts)",
    "function swapExactETHForTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable returns (uint256[] amounts)",
    "function swapETHForExactTokens(uint256 amountOut, address[] path, address to, uint256 deadline) payable returns (uint256[] amounts)",
    "function swapExactTokensForETH(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
    "function swapTokensForExactETH(uint256 amountOut, uint256 amountInMax, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
    "function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
    "function swapTokensForExactTokens(uint256 amountOut, uint256 amountInMax, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
    "function addLiquidityETH(address token, uint256 amountTokenDesired, uint256 amountTokenMin, uint256 amountETHMin, address to, uint256 deadline) payable returns (uint256 amountToken, uint256 amountETH, uint256 liquidity)",
    "function removeLiquidityETH(address token, uint256 liquidity, uint256 amountTokenMin, uint256 amountETHMin, address to, uint256 deadline) returns (uint256 amountToken, uint256 amountETH)"
  ];

  const AGGREGATOR_ABI = [
    "function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)",
    "function decimals() view returns (uint8)"
  ];

  const MULTICALL3_ABI = [
    "function aggregate3(tuple(address target, bool allowFailure, bytes callData)[] calls) view returns (tuple(bool success, bytes returnData)[])"
  ];

  const NATIVE = { key: "pol", nome: "POL", symbol: "POL", emoji: "◈", native: true };
  const HISTORY_KEY = "signoswap_history_v1";
  const WALLET_PREF_KEY = "signoswap_wallet_rdns_v1";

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

  const state = {
    rawProvider: null,
    walletName: null,
    provider: null,
    signer: null,
    account: null,
    chainOk: false,
    busy: false,
    activeTab: "swap",
    activeLiqTab: "add",
    prevFrom: "pol",
    prevTo: CFG.signos[0].key,
    swapMode: "exactIn", // "exactIn" | "exactOut"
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
    lastQuote: null,
    deferredInstallPrompt: null,
    quoteSeq: 0,
    poolSeq: 0,
    poolsSeq: 0
  };

  const $ = (id) => document.getElementById(id);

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
      return n.toLocaleString("pt-BR", { maximumFractionDigits: maxFrac });
    } catch (_) {
      return "0";
    }
  }

  function fmtNum(n, maxFrac = 4) {
    if (!Number.isFinite(n)) return "0";
    return n.toLocaleString("pt-BR", { maximumFractionDigits: maxFrac });
  }

  function fmtUsd(usd) {
    if (usd === null || usd === undefined || !Number.isFinite(usd)) return "";
    if (usd === 0) return "US$ 0,00";
    if (usd < 0.01) {
      return "US$ " + usd.toLocaleString("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 6 });
    }
    return "US$ " + usd.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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

  function signoByKey(key) {
    return CFG.signos.find((s) => s.key === key);
  }

  function configuredSignoTokens() {
    const list = [];
    for (const s of CFG.signos) {
      if (NET.tokens[s.key]) {
        list.push({
          key: s.key,
          nome: s.nome,
          symbol: s.symbol,
          emoji: s.emoji,
          desc: s.desc,
          address: NET.tokens[s.key]
        });
      }
    }
    return list;
  }

  function configuredTokens() {
    return [NATIVE, ...configuredSignoTokens()];
  }

  function tokenByKey(key) {
    return configuredTokens().find((t) => t.key === key);
  }

  function swapReady() {
    return Boolean(NET.router) && configuredSignoTokens().length > 0;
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
      a.textContent = linkText || "ver na explorer";
      el.appendChild(a);
    }
  }

  function friendlyError(err) {
    if (!err) return "Erro desconhecido.";
    if (err.code === 4001 || err.code === "ACTION_REJECTED") return "Transação cancelada na carteira.";
    const msg = String(err.shortMessage || err.message || err);
    if (/INSUFFICIENT_OUTPUT_AMOUNT/i.test(msg)) {
      return "Preço mudou além do slippage. Tente de novo ou aumente o slippage.";
    }
    if (/EXCESSIVE_INPUT_AMOUNT/i.test(msg)) {
      return "Custo subiu além do slippage máximo. Tente de novo ou aumente o slippage.";
    }
    if (/INSUFFICIENT_A_AMOUNT|INSUFFICIENT_B_AMOUNT/i.test(msg)) {
      return "Proporção da liquidez mudou além do slippage. Atualize os valores e tente novamente.";
    }
    if (/INSUFFICIENT_LIQUIDITY/i.test(msg)) {
      return "Sem liquidez suficiente para este par ou quantia.";
    }
    if (/insufficient funds/i.test(msg)) {
      return "Saldo de POL insuficiente para o valor + taxa de gas.";
    }
    if (/reverted/i.test(msg)) {
      return "Transação revertida pelo contrato. Verifique saldo, liquidez e slippage.";
    }
    return msg.length > 160 ? msg.slice(0, 160) + "…" : msg;
  }

  async function getDecimals(tok) {
    if (!tok || tok.native) return 18;
    const key = tok.address.toLowerCase();
    if (decimalsCache.has(key)) return decimalsCache.get(key);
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

  // ---------- Oráculo Chainlink POL/USD ----------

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
    if (!p || p.reserveToken <= 0n || p.reservePol <= 0n) return null;
    const tokRes = Number(ethers.formatUnits(p.reserveToken, p.decimals));
    const polRes = Number(ethers.formatUnits(p.reservePol, 18));
    if (tokRes <= 0 || polRes <= 0) return null;
    return qty * (polRes / tokRes);
  }

  function estimateTokenUsd(tok, amountBigInt, decimals = 18) {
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
    const found = configuredSignoTokens().find((t) => t.address.toLowerCase() === lower);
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
    $("lpFeeText").textContent = hops === 1 ? "0,30%" : `${fmtNum(hops * 0.3, 2)}% (${hops} saltos)`;
    card.hidden = false;

    const gasPrice = await fetchGasPriceWei();
    if (gasPrice && gasPrice > 0n) {
      const estUnits = hops === 1 ? 135000n : 205000n;
      const costWei = gasPrice * estUnits;
      const costPol = Number(ethers.formatUnits(costWei, 18));
      const usdPart = state.polUsd !== null ? ` (${fmtUsd(costPol * state.polUsd)})` : "";
      $("gasEstText").textContent = `≈ ${fmtNum(costPol, 5)} POL${usdPart}`;
    } else {
      $("gasEstText").textContent = "≈ 0,005 POL";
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
        name: detail.info.name || "Carteira Web3",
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
    return idx === 0 ? "Carteira Web3" : `Carteira Web3 #${idx + 1}`;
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

  function bindProviderListeners(raw) {
    if (!raw || typeof raw.on !== "function") return;
    raw.on("accountsChanged", onProviderAccountsChanged);
    raw.on("chainChanged", onProviderChainChanged);
  }

  function unbindProviderListeners(raw) {
    if (!raw || typeof raw.removeListener !== "function") return;
    raw.removeListener("accountsChanged", onProviderAccountsChanged);
    raw.removeListener("chainChanged", onProviderChainChanged);
  }

  function updateConnectBtn() {
    const btn = $("connectBtn");
    if (state.account) {
      btn.textContent = shortAddr(state.account);
      btn.classList.add("connected");
      btn.title = `Conectado (${state.walletName || "Carteira"}) — clique para desconectar`;
    } else {
      btn.textContent = "Conectar carteira";
      btn.classList.remove("connected");
      btn.title = "Conectar carteira Web3";
    }
  }

  function disconnectWallet(showMsg = true) {
    unbindProviderListeners(state.rawProvider);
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
      // ignore storage errors
    }
    updateConnectBtn();
    const badge = $("networkBadge");
    badge.textContent = NET.name;
    badge.classList.remove("warn");
    badge.title = "";
    refreshAll();
    if (showMsg) setStatus("Carteira desconectada.");
  }

  async function connectWithProvider(walletEntry, silent = false) {
    try {
      const raw = walletEntry.provider;
      const method = silent ? "eth_accounts" : "eth_requestAccounts";
      const accounts = await raw.request({ method });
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
        // ignore storage errors
      }

      await checkNetwork();
      if (!silent && !state.chainOk) {
        await ensureNetwork();
      }
      state.provider = new ethers.BrowserProvider(raw);
      state.signer = await state.provider.getSigner();

      updateConnectBtn();
      await refreshAll();
      if (!silent) {
        setStatus(
          state.chainOk ? "" : `Conectado, mas a carteira não está na rede ${NET.name}. Clique em "rede errada" no topo para trocar.`,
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
    if (!wallets.length) {
      const dappHost = window.location.host || "signoswap-a7020.web.app";
      setStatus(
        "Nenhuma carteira Web3 detectada neste navegador. Abra no Chrome/Brave com MetaMask/Rabby instalada ou no celular use:",
        "err",
        `https://metamask.app.link/dapp/${dappHost}`,
        "abrir no app MetaMask"
      );
      return;
    }

    if (wallets.length === 1) {
      await connectWithProvider(wallets[0], false);
    } else {
      openWalletModal(wallets);
    }
  }

  function tryAutoReconnect() {
    let savedId = null;
    try {
      savedId = localStorage.getItem(WALLET_PREF_KEY);
    } catch (_) {
      return;
    }
    if (!savedId) return;
    setTimeout(() => {
      if (state.account) return;
      const wallets = getAvailableWallets();
      if (!wallets.length) return;
      const match = wallets.find((w) => w.id === savedId) || wallets[0];
      connectWithProvider(match, true);
    }, 200);
  }

  async function checkNetwork() {
    if (!state.provider) return;
    const net = await state.provider.getNetwork();
    state.chainOk = Number(net.chainId) === NET.chainId;
    const badge = $("networkBadge");
    badge.textContent = state.chainOk ? NET.name : "rede errada";
    badge.classList.toggle("warn", !state.chainOk);
    badge.title = state.chainOk ? "" : `Clique para trocar para ${NET.name}`;
  }

  async function switchNetwork() {
    const raw = state.rawProvider || window.ethereum;
    if (!raw) throw new Error("Carteira não conectada.");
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
      setStatus(`Pedindo para trocar para a rede ${NET.name} na carteira…`);
      await switchNetwork();
      state.provider = new ethers.BrowserProvider(raw);
      await checkNetwork();
      state.signer = await state.provider.getSigner();
      if (!state.chainOk) throw new Error("Rede não alterada.");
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
      setStatus("Abra no navegador com MetaMask/Rabby para adicionar o token à carteira.", "err");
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
        setStatus(`${tok.symbol} adicionado à sua carteira!`, "ok");
      }
    } catch (err) {
      setStatus(friendlyError(err), "err");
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
        lpBalance: 0n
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
        lpBalance: includeUserLp && res[3] !== undefined ? res[3] : 0n
      };
    } catch (_) {
      return null;
    }
  }

  async function resolvePath(fromTok, toTok) {
    const w = NET.wmatic;
    if (fromTok.native) return { path: [w, toTok.address], direct: true };
    if (toTok.native) return { path: [fromTok.address, w], direct: true };
    const directInfo = await getPairReserves(fromTok.address, toTok.address, false);
    if (directInfo && directInfo.reserveA > 0n && directInfo.reserveB > 0n) {
      return { path: [fromTok.address, toTok.address], direct: true };
    }
    return { path: [fromTok.address, w, toTok.address], direct: false };
  }

  async function getQuoteDetails(fromTok, toTok, amount, mode = "exactIn") {
    const prov = getReadProvider();
    if (!swapReady() || !prov) return null;
    try {
      const { path, direct } = await resolvePath(fromTok, toTok);
      const router = new ethers.Contract(NET.router, ROUTER_ABI, prov);
      const hopPromises = [];
      for (let i = 0; i < path.length - 1; i++) {
        hopPromises.push(getPairReserves(path[i], path[i + 1], false));
      }
      const quotePromise = mode === "exactOut"
        ? router.getAmountsIn(amount, path)
        : router.getAmountsOut(amount, path);
      const [amounts, ...hops] = await Promise.all([quotePromise, ...hopPromises]);
      const amountIn = amounts[0];
      const amountOut = amounts[amounts.length - 1];

      let priceImpactPct = null;
      if (hops.every((h) => h && h.reserveA > 0n && h.reserveB > 0n)) {
        let expectedAfterFee = Number(amountIn);
        for (const h of hops) {
          expectedAfterFee = expectedAfterFee * 0.997 * (Number(h.reserveB) / Number(h.reserveA));
        }
        if (expectedAfterFee > 0) {
          priceImpactPct = Math.max(0, (1 - Number(amountOut) / expectedAfterFee) * 100);
        }
      }
      return { amountIn, amountOut, path, direct, priceImpactPct, mode };
    } catch (_) {
      return null;
    }
  }

  async function refreshBalances() {
    const fromTok = tokenByKey($("fromToken").value);
    const toTok = tokenByKey($("toToken").value);

    if (!state.account || !state.chainOk) {
      state.fromBalance = null;
      state.toBalance = null;
      state.nativeBalance = null;
      $("balFrom").textContent = "Saldo: —";
      $("balTo").textContent = "Saldo: —";
      $("liqTokBal").textContent = "Saldo: —";
      $("liqBal").textContent = "Saldo: —";
      updateSwapButtonState();
      renderPortfolio();
      return;
    }

    const liqTok = tokenByKey($("liqToken").value);
    const [fromDec, toDec, liqDec, fromBal, toBal, polBal, liqTokBal] = await Promise.all([
      fromTok ? getDecimals(fromTok) : 18,
      toTok ? getDecimals(toTok) : 18,
      liqTok ? getDecimals(liqTok) : 18,
      fromTok ? balanceOf(fromTok) : null,
      toTok ? balanceOf(toTok) : null,
      balanceOf(NATIVE),
      liqTok ? balanceOf(liqTok) : null
    ]);

    state.fromBalance = fromBal;
    state.toBalance = toBal;
    state.nativeBalance = polBal;

    $("balFrom").textContent = fromBal !== null ? "Saldo: " + fmt(fromBal, 4, fromDec) : "Saldo: —";
    $("balTo").textContent = toBal !== null ? "Saldo: " + fmt(toBal, 4, toDec) : "Saldo: —";
    $("liqBal").textContent = polBal !== null ? "Saldo: " + fmt(polBal, 4, 18) + " POL" : "Saldo: —";
    $("liqTokBal").textContent =
      liqTok && liqTokBal !== null ? "Saldo: " + fmt(liqTokBal, 4, liqDec) + " " + liqTok.symbol : "Saldo: —";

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
      $("inModeTag").textContent = "≈ estimado";
      $("outModeTag").textContent = "saída exata";
    } else {
      $("inModeTag").textContent = "envio exato";
      $("outModeTag").textContent = "≈ estimado";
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
      btn.textContent = "Contratos não configurados";
      return;
    }

    if ((rawIn || rawOut) && !q && $("quoteBox").classList.contains("warn") && /Sem liquidez|maior do que/i.test($("quoteBox").textContent)) {
      btn.disabled = true;
      btn.textContent = "Sem liquidez suficiente";
      return;
    }

    if (state.account && state.chainOk && q && fromTok && state.fromBalance !== null) {
      const bps = state.slippageBps;
      const requiredIn = q.mode === "exactOut"
        ? (q.amountIn * (10000n + bps)) / 10000n
        : q.amountIn;
      if (requiredIn > state.fromBalance) {
        btn.disabled = true;
        btn.textContent = `Saldo insuficiente de ${fromTok.symbol}`;
        return;
      }
    }

    btn.disabled = false;
    btn.textContent = state.swapMode === "exactOut" && q ? "Trocar (saída exata)" : "Trocar";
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
      box.textContent = "Contratos ainda não configurados no config.js.";
      box.classList.add("warn");
      renderRouteAndGas(null);
      updateSwapButtonState();
      return;
    }
    if (!fromTok || !toTok || fromTok.key === toTok.key || !String(raw).trim()) {
      if (mode === "exactIn") $("amountOut").value = "";
      else $("amount").value = "";
      state.lastQuote = null;
      box.textContent = "Informe um valor acima ou abaixo para ver a cotação ao vivo.";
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
      box.textContent = "Valor inválido.";
      box.classList.add("warn");
      state.lastQuote = null;
      updateSwapButtonState();
      return;
    }
    if (parsedAmt <= 0n) {
      box.textContent = "Informe um valor maior que zero.";
      state.lastQuote = null;
      updateSwapButtonState();
      return;
    }

    if (!silent) {
      box.textContent = "Buscando cotação na Polygon…";
    }

    const quote = await getQuoteDetails(fromTok, toTok, parsedAmt, mode);
    if (seq !== state.quoteSeq) return;

    if (!quote || quote.amountIn === 0n || quote.amountOut === 0n) {
      if (mode === "exactIn") $("amountOut").value = "";
      else $("amount").value = "";
      state.lastQuote = null;
      box.textContent = mode === "exactOut"
        ? "Valor maior do que a liquidez disponível na pool."
        : "Sem liquidez para este par. Adicione liquidez primeiro.";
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
    const slipPctStr = (Number(bps) / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
    const inNum = Number(ethers.formatUnits(quote.amountIn, fromDec));
    const outNum = Number(ethers.formatUnits(quote.amountOut, toDec));
    const rate = inNum > 0 ? outNum / inNum : 0;

    const via = fromTok.native || toTok.native
      ? ""
      : quote.direct
        ? " (par direto)"
        : " (rota via POL)";

    let line1, line2;
    if (mode === "exactOut") {
      const maxIn = (quote.amountIn * (10000n + bps)) / 10000n;
      const usdPart = inUsd !== null ? ` (${fmtUsd(inUsd)})` : "";
      line1 = `Custo ≈ ${fmt(quote.amountIn, 6, fromDec)} ${fromTok.symbol}${usdPart}${via}`;
      line2 = `1 ${fromTok.symbol} = ${fmtNum(rate, 6)} ${toTok.symbol} · máx. enviado ${fmt(maxIn, 4, fromDec)} (${slipPctStr}% slippage)`;
    } else {
      const minOut = (quote.amountOut * (10000n - bps)) / 10000n;
      const usdPart = outUsd !== null ? ` (${fmtUsd(outUsd)})` : "";
      line1 = `≈ ${fmt(quote.amountOut, 6, toDec)} ${toTok.symbol}${usdPart}${via}`;
      line2 = `1 ${fromTok.symbol} = ${fmtNum(rate, 6)} ${toTok.symbol} · mínimo ${fmt(minOut, 4, toDec)} (${slipPctStr}% slippage)`;
    }

    const lines = [line1, line2];
    box.classList.remove("warn", "danger");

    if (quote.priceImpactPct !== null) {
      const piStr = quote.priceImpactPct < 0.01
        ? "<0,01%"
        : fmtNum(quote.priceImpactPct, 2) + "%";
      if (quote.priceImpactPct >= 15) {
        lines.push(`⚠ Impacto no preço muito alto: ${piStr}`);
        box.classList.add("danger");
      } else if (quote.priceImpactPct >= 5) {
        lines.push(`⚠ Impacto no preço elevado: ${piStr}`);
        box.classList.add("warn");
      } else {
        lines.push(`Impacto no preço: ${piStr}`);
      }
    }

    box.textContent = lines.join("\n");
    renderRouteAndGas(quote);
    updateSwapButtonState();
  }

  const debouncedRefreshQuote = debounce(() => refreshQuote(false), 250);

  async function refreshAll() {
    await Promise.all([refreshBalances(), refreshPoolInfo(), loadAllPools()]);
    await refreshQuote(true);
  }

  // ---------- Troca ----------

  async function approveIfNeeded(tokenAddress, symbol, requiredAmount) {
    const token = new ethers.Contract(tokenAddress, ERC20_ABI, state.signer);
    const allowance = await token.allowance(state.account, NET.router);
    if (allowance < requiredAmount) {
      const exact = $("exactApprove").checked;
      const approveVal = exact ? requiredAmount : ethers.MaxUint256;
      setStatus(`Aprovando ${symbol} na carteira${exact ? " (valor exato)" : ""}…`);
      const approveTx = await token.approve(NET.router, approveVal);
      await approveTx.wait();
    }
  }

  async function doSwap() {
    if (state.busy) return;
    if (!swapReady()) {
      setStatus("Contratos ainda não configurados no config.js (veja o README).", "err");
      return;
    }
    if (!state.account) {
      setStatus("Conecte a carteira primeiro.", "err");
      return;
    }
    if (!(await ensureNetwork())) return;

    const fromTok = tokenByKey($("fromToken").value);
    const toTok = tokenByKey($("toToken").value);
    if (!fromTok || !toTok || fromTok.key === toTok.key) {
      setStatus("Selecione moedas diferentes para trocar.", "err");
      return;
    }

    const mode = state.swapMode;
    const [fromDec, toDec] = await Promise.all([getDecimals(fromTok), getDecimals(toTok)]);
    let parsedAmt;
    try {
      parsedAmt = parseAmount(mode === "exactOut" ? $("amountOut").value : $("amount").value, mode === "exactOut" ? toDec : fromDec);
    } catch (_) {
      setStatus("Informe um valor válido.", "err");
      return;
    }
    if (parsedAmt <= 0n) {
      setStatus("Informe um valor maior que zero.", "err");
      return;
    }

    const quote = await getQuoteDetails(fromTok, toTok, parsedAmt, mode);
    if (!quote || quote.amountIn === 0n || quote.amountOut === 0n) {
      setStatus("Sem liquidez suficiente para este par.", "err");
      return;
    }

    const bps = state.slippageBps;
    const requiredIn = mode === "exactOut"
      ? (quote.amountIn * (10000n + bps)) / 10000n
      : quote.amountIn;

    const currentBal = await balanceOf(fromTok);
    if (currentBal !== null && requiredIn > currentBal) {
      setStatus(`Saldo insuficiente de ${fromTok.symbol}.`, "err");
      return;
    }

    if (quote.priceImpactPct !== null && quote.priceImpactPct >= 15) {
      const pi = fmtNum(quote.priceImpactPct, 2);
      const ok = window.confirm(
        `Atenção: esta troca tem impacto no preço de ${pi}%. Você receberá bem menos do que o preço de mercado. Deseja continuar mesmo assim?`
      );
      if (!ok) return;
    }

    const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);

    state.busy = true;
    const btn = $("swapBtn");
    btn.disabled = true;

    try {
      const router = new ethers.Contract(NET.router, ROUTER_ABI, state.signer);
      let tx;

      if (mode === "exactOut") {
        const amountOut = quote.amountOut;
        const amountInMax = requiredIn;
        if (fromTok.native) {
          setStatus("Confirme a troca (saída exata) na carteira…");
          tx = await router.swapETHForExactTokens(amountOut, quote.path, state.account, deadline, { value: amountInMax });
        } else {
          await approveIfNeeded(fromTok.address, fromTok.symbol, amountInMax);
          setStatus("Confirme a troca (saída exata) na carteira…");
          tx = toTok.native
            ? await router.swapTokensForExactETH(amountOut, amountInMax, quote.path, state.account, deadline)
            : await router.swapTokensForExactTokens(amountOut, amountInMax, quote.path, state.account, deadline);
        }
      } else {
        const amountIn = quote.amountIn;
        const minOut = (quote.amountOut * (10000n - bps)) / 10000n;
        if (fromTok.native) {
          setStatus("Confirme a troca na carteira…");
          tx = await router.swapExactETHForTokens(minOut, quote.path, state.account, deadline, { value: amountIn });
        } else {
          await approveIfNeeded(fromTok.address, fromTok.symbol, amountIn);
          setStatus("Confirme a troca na carteira…");
          tx = toTok.native
            ? await router.swapExactTokensForETH(amountIn, minOut, quote.path, state.account, deadline)
            : await router.swapExactTokensForTokens(amountIn, minOut, quote.path, state.account, deadline);
        }
      }

      setStatus("Transação enviada, aguardando confirmação…");
      const receipt = await tx.wait();

      addHistory(
        `${fromTok.emoji} ${fmt(quote.amountIn, 6, fromDec)} ${fromTok.symbol} → ${toTok.emoji} ${fmt(quote.amountOut, 6, toDec)} ${toTok.symbol}`,
        receipt.hash
      );
      setStatus("Troca concluída!", "ok", NET.explorer + "/tx/" + receipt.hash);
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

  // ---------- Liquidez (Reservas, Adicionar e Remover) ----------

  async function refreshPoolInfo() {
    const seq = ++state.poolSeq;
    const box = $("poolInfo");
    const key = $("liqToken").value;
    const signo = signoByKey(key);
    const addr = NET.tokens[key];

    box.classList.remove("warn");
    state.pool = null;

    if (!signo || !addr || !NET.factory) {
      box.textContent = "Configure os endereços dos contratos e tokens no config.js.";
      box.classList.add("warn");
      updateRemovePreview();
      return;
    }

    box.textContent = `Carregando reservas de ${signo.symbol}/POL…`;

    const [decimals, info] = await Promise.all([
      getDecimals({ address: addr }),
      getPairReserves(addr, NET.wmatic, true),
      fetchPolUsd(false)
    ]);
    if (seq !== state.poolSeq) return;

    if (!info) {
      box.textContent = "Não foi possível ler as reservas da pool agora.";
      box.classList.add("warn");
      updateRemovePreview();
      return;
    }

    state.pool = {
      key,
      signo,
      tokenAddr: addr,
      decimals,
      pairAddr: info.pairAddr,
      reserveToken: info.reserveA,
      reservePol: info.reserveB,
      totalSupply: info.totalSupply,
      lpBalance: info.lpBalance
    };

    if (info.reserveA > 0n && info.reserveB > 0n) {
      const tokNum = Number(ethers.formatUnits(info.reserveA, decimals));
      const polNum = Number(ethers.formatUnits(info.reserveB, 18));
      const price = polNum > 0 ? tokNum / polNum : 0;
      const tvlUsd = state.polUsd !== null ? ` (${fmtUsd(polNum * 2 * state.polUsd)})` : "";

      const lines = [
        `Pool ${signo.symbol}/POL: ${fmt(info.reserveA, 2, decimals)} ${signo.symbol} + ${fmt(info.reserveB, 4, 18)} POL · TVL ${fmtNum(polNum * 2, 2)} POL${tvlUsd}`,
        `Preço atual: 1 POL = ${fmtNum(price, 4)} ${signo.symbol}`
      ];

      if (state.account && state.chainOk) {
        if (info.lpBalance > 0n && info.totalSupply > 0n) {
          const sharePct = (Number(info.lpBalance) / Number(info.totalSupply)) * 100;
          const myTok = (info.lpBalance * info.reserveA) / info.totalSupply;
          const myPol = (info.lpBalance * info.reserveB) / info.totalSupply;
          lines.push(
            `Sua posição: ${fmtNum(sharePct, 2)}% (≈ ${fmt(myTok, 2, decimals)} ${signo.symbol} + ${fmt(myPol, 4, 18)} POL)`
          );
        } else {
          lines.push("Sua posição: 0 LP neste par.");
        }
      }
      box.textContent = lines.join("\n");
    } else {
      box.textContent = `Par ${signo.symbol}/POL ainda sem liquidez.\nO primeiro depósito definirá o preço inicial.`;
      box.classList.add("warn");
    }

    updateLiqPrice();
    updateRemovePreview();
  }

  function hasActiveReserves() {
    return Boolean(state.pool && state.pool.reserveToken > 0n && state.pool.reservePol > 0n);
  }

  function syncLiqFromToken() {
    if (hasActiveReserves()) {
      const raw = $("liqTokenAmount").value;
      if (!String(raw).trim()) {
        $("liqPolAmount").value = "";
      } else {
        try {
          const tokAmt = parseAmount(raw, state.pool.decimals);
          if (tokAmt > 0n) {
            const polAmt = (tokAmt * state.pool.reservePol) / state.pool.reserveToken;
            $("liqPolAmount").value = formatInputAmount(polAmt, 18, 6);
          }
        } catch (_) {
          // ignore partial input
        }
      }
    }
    updateLiqPrice();
  }

  function syncLiqFromPol() {
    if (hasActiveReserves()) {
      const raw = $("liqPolAmount").value;
      if (!String(raw).trim()) {
        $("liqTokenAmount").value = "";
      } else {
        try {
          const polAmt = parseAmount(raw, 18);
          if (polAmt > 0n) {
            const tokAmt = (polAmt * state.pool.reserveToken) / state.pool.reservePol;
            $("liqTokenAmount").value = formatInputAmount(tokAmt, state.pool.decimals, 6);
          }
        } catch (_) {
          // ignore partial input
        }
      }
    }
    updateLiqPrice();
  }

  function updateLiqPrice() {
    const hint = $("liqPriceHint");
    const signo = signoByKey($("liqToken").value);
    if (!signo) {
      hint.textContent = "";
      return;
    }

    if (hasActiveReserves()) {
      hint.textContent = `Proporção calculada automaticamente pelas reservas atuais da pool ${signo.symbol}/POL.`;
      return;
    }

    const tokAmount = Number($("liqTokenAmount").value);
    const polAmount = Number($("liqPolAmount").value);
    if (tokAmount > 0 && polAmount > 0) {
      hint.textContent = `Preço inicial: 1 POL = ${fmtNum(tokAmount / polAmount, 4)} ${signo.symbol}`;
    } else {
      hint.textContent = "O primeiro depósito define o preço inicial do par.";
    }
  }

  async function addLiquidity() {
    if (state.busy) return;
    if (!state.account) {
      setStatus("Conecte a carteira primeiro.", "err");
      return;
    }
    if (!(await ensureNetwork())) return;

    const key = $("liqToken").value;
    const addr = NET.tokens[key];
    const signo = signoByKey(key);
    if (!NET.router || !addr || !signo) {
      setStatus("Configure os endereços dos contratos e dos tokens no config.js.", "err");
      return;
    }

    const decimals = await getDecimals({ address: addr });
    let tokenAmount, polAmount;
    try {
      tokenAmount = parseAmount($("liqTokenAmount").value, decimals);
      polAmount = parseAmount($("liqPolAmount").value, 18);
    } catch (_) {
      setStatus("Informe os dois valores.", "err");
      return;
    }
    if (tokenAmount <= 0n || polAmount <= 0n) {
      setStatus("Informe os dois valores maiores que zero.", "err");
      return;
    }

    const bps = state.slippageBps;
    const tokenMin = (tokenAmount * (10000n - bps)) / 10000n;
    const polMin = (polAmount * (10000n - bps)) / 10000n;
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);

    state.busy = true;
    $("addLiqBtn").disabled = true;
    try {
      await approveIfNeeded(addr, signo.symbol, tokenAmount);

      setStatus("Confirme a liquidez na carteira…");
      const router = new ethers.Contract(NET.router, ROUTER_ABI, state.signer);
      const tx = await router.addLiquidityETH(
        addr, tokenAmount, tokenMin, polMin, state.account, deadline, { value: polAmount }
      );
      setStatus("Transação enviada, aguardando confirmação…");
      const receipt = await tx.wait();

      addHistory(`💧 Liquidez: ${fmt(tokenAmount, 4, decimals)} ${signo.symbol} + ${fmt(polAmount, 4, 18)} POL`, receipt.hash);
      setStatus("Liquidez adicionada!", "ok", NET.explorer + "/tx/" + receipt.hash);
      $("liqTokenAmount").value = "";
      $("liqPolAmount").value = "";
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
      preview.textContent = "Conecte a carteira para ver e remover sua liquidez.";
      btn.disabled = false;
      return;
    }
    if (!state.chainOk) {
      preview.textContent = "Troque para a rede " + NET.name + " para gerenciar sua liquidez.";
      preview.classList.add("warn");
      btn.disabled = false;
      return;
    }

    const p = state.pool;
    if (!p || p.pairAddr === ethers.ZeroAddress || p.lpBalance <= 0n || p.totalSupply <= 0n) {
      preview.textContent = "Você não possui LP tokens neste par.";
      preview.classList.add("warn");
      btn.disabled = true;
      return;
    }

    const lpToBurn = pct === 100 ? p.lpBalance : (p.lpBalance * BigInt(pct)) / 100n;
    const estTok = (lpToBurn * p.reserveToken) / p.totalSupply;
    const estPol = (lpToBurn * p.reservePol) / p.totalSupply;
    const bps = state.slippageBps;
    const minTok = (estTok * (10000n - bps)) / 10000n;
    const minPol = (estPol * (10000n - bps)) / 10000n;
    const estUsd = state.polUsd !== null
      ? ` (${fmtUsd(Number(ethers.formatUnits(estPol, 18)) * 2 * state.polUsd)})`
      : "";

    preview.textContent = [
      `Você receberá ≈ ${fmt(estTok, 4, p.decimals)} ${p.signo.symbol} + ${fmt(estPol, 4, 18)} POL${estUsd}`,
      `Mínimo (${fmtNum(Number(bps) / 100, 2)}% slippage): ${fmt(minTok, 4, p.decimals)} ${p.signo.symbol} + ${fmt(minPol, 4, 18)} POL`
    ].join("\n");
    btn.disabled = lpToBurn <= 0n;
  }

  async function removeLiquidity() {
    if (state.busy) return;
    if (!state.account) {
      setStatus("Conecte a carteira primeiro.", "err");
      return;
    }
    if (!(await ensureNetwork())) return;

    await refreshPoolInfo();
    const p = state.pool;
    if (!p || p.pairAddr === ethers.ZeroAddress || p.lpBalance <= 0n || p.totalSupply <= 0n) {
      setStatus("Você não possui liquidez neste par para remover.", "err");
      return;
    }

    const pct = Number($("removePctRange").value);
    const lpToBurn = pct === 100 ? p.lpBalance : (p.lpBalance * BigInt(pct)) / 100n;
    if (lpToBurn <= 0n) {
      setStatus("Quantidade de LP muito pequena para remover.", "err");
      return;
    }

    const estTok = (lpToBurn * p.reserveToken) / p.totalSupply;
    const estPol = (lpToBurn * p.reservePol) / p.totalSupply;
    const bps = state.slippageBps;
    const minTok = (estTok * (10000n - bps)) / 10000n;
    const minPol = (estPol * (10000n - bps)) / 10000n;
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);

    state.busy = true;
    $("removeLiqBtn").disabled = true;
    try {
      await approveIfNeeded(p.pairAddr, `LP ${p.signo.symbol}/POL`, lpToBurn);

      setStatus("Confirme a remoção de liquidez na carteira…");
      const router = new ethers.Contract(NET.router, ROUTER_ABI, state.signer);
      const tx = await router.removeLiquidityETH(
        p.tokenAddr, lpToBurn, minTok, minPol, state.account, deadline
      );
      setStatus("Transação enviada, aguardando confirmação…");
      const receipt = await tx.wait();

      addHistory(
        `🔥 Removido (${pct}%): ≈ ${fmt(estTok, 4, p.decimals)} ${p.signo.symbol} + ${fmt(estPol, 4, 18)} POL`,
        receipt.hash
      );
      setStatus("Liquidez removida!", "ok", NET.explorer + "/tx/" + receipt.hash);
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
    const tokens = configuredSignoTokens();

    if (!prov || !NET.factory || !tokens.length) {
      state.poolsData = [];
      state.poolsMap.clear();
      renderPools();
      return;
    }

    const withUser = Boolean(state.account && state.chainOk);

    try {
      let rows = [];

      if (NET.multicall3) {
        const mc = new ethers.Contract(NET.multicall3, MULTICALL3_ABI, prov);

        // Batch 1: Chainlink POL/USD + Factory.getPair + (optional) user token balanceOf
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
        for (const t of tokens) {
          calls1.push({
            target: NET.factory,
            allowFailure: true,
            callData: factoryIface.encodeFunctionData("getPair", [t.address, NET.wmatic])
          });
        }
        const balIdxStart = calls1.length;
        if (withUser) {
          for (const t of tokens) {
            calls1.push({
              target: t.address,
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

        const pairAddrs = tokens.map((t, i) => {
          const item = res1[pairIdxStart + i];
          if (!item || !item.success) return ethers.ZeroAddress;
          try {
            const [addr] = factoryIface.decodeFunctionResult("getPair", item.returnData);
            if (addr && addr !== ethers.ZeroAddress) {
              pairAddrCache.set(pairKey(t.address, NET.wmatic), addr);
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

        // Batch 2: Pair token0, getReserves, totalSupply, (+ user LP balanceOf)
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
          try {
            if (rTok0.success && rRes.success) {
              const [t0] = pairIface.decodeFunctionResult("token0", rTok0.returnData);
              const [r0, r1] = pairIface.decodeFunctionResult("getReserves", rRes.returnData);
              const isTok0 = t0.toLowerCase() === tokens[entry.idx].address.toLowerCase();
              reserveToken = isTok0 ? r0 : r1;
              reservePol = isTok0 ? r1 : r0;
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
          detailsByIdx.set(entry.idx, { reserveToken, reservePol, totalSupply, lpBalance });
        }

        rows = tokens.map((tok, i) => {
          const d = detailsByIdx.get(i) || { reserveToken: 0n, reservePol: 0n, totalSupply: 0n, lpBalance: 0n };
          const dec = decimalsCache.get(tok.address.toLowerCase()) || 18;
          return {
            tok,
            decimals: dec,
            pairAddr: pairAddrs[i],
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
      renderPools();
      renderPortfolio();
    } catch (_) {
      if (seq !== state.poolsSeq) return;
      $("totalTvlText").textContent = "Não foi possível carregar as pools agora.";
    }
  }

  function switchLiqSubtab(subtab) {
    document.querySelectorAll(".subtab").forEach((b) => {
      b.classList.toggle("active", b.dataset.liqtab === subtab);
    });
    const isAdd = subtab === "add";
    state.activeLiqTab = isAdd ? "add" : "remove";
    $("liq-add").hidden = !isAdd;
    $("liq-remove").hidden = isAdd;
    if (!isAdd) updateRemovePreview();
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tabName);
    });
    $("panel-swap").hidden = tabName !== "swap";
    $("panel-liq").hidden = tabName !== "liq";
    $("panel-pools").hidden = tabName !== "pools";
    $("panel-portfolio").hidden = tabName !== "portfolio";
    updateDesc();
    if (tabName === "liq") {
      refreshPoolInfo();
      refreshBalances();
    } else if (tabName === "pools") {
      loadAllPools(false);
    } else if (tabName === "portfolio") {
      renderPortfolio();
      if (state.account && state.chainOk) {
        refreshBalances();
        loadAllPools(false);
      }
    }
  }

  function renderPortfolio() {
    const body = $("portfolioBody");
    if (!body) return;
    body.textContent = "";

    if (!state.account) {
      $("portTotalText").textContent = "Patrimônio na SignoSwap";
      $("portSubText").textContent = "Conecte sua carteira para ver todos os seus signos e posições LP.";
      const box = document.createElement("div");
      box.className = "pool-box";
      box.textContent = "Nenhuma carteira conectada no momento.";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.textContent = "Conectar carteira";
      btn.addEventListener("click", connectWallet);
      body.appendChild(box);
      body.appendChild(btn);
      return;
    }

    if (!state.chainOk) {
      $("portTotalText").textContent = "Rede incorreta";
      $("portSubText").textContent = `Troque para a rede ${NET.name} para consultar seus saldos.`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.textContent = `Trocar para ${NET.name}`;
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
      walletItems.push({
        tok: NATIVE,
        balance: state.nativeBalance,
        decimals: 18,
        polVal: polQty
      });
    }

    const lpItems = [];
    let lpPolTotal = 0;

    for (const r of state.poolsData) {
      if (r.tokenBalance > 0n) {
        const polVal = estimateTokenPolValue(r.tok, r.tokenBalance, r.decimals) || 0;
        walletPolTotal += polVal;
        walletItems.push({
          tok: r.tok,
          balance: r.tokenBalance,
          decimals: r.decimals,
          polVal
        });
      }
      if (r.lpBalance > 0n && r.totalSupply > 0n && r.reservePol > 0n && r.reserveToken > 0n) {
        const sharePct = (Number(r.lpBalance) / Number(r.totalSupply)) * 100;
        const myPol = (r.lpBalance * r.reservePol) / r.totalSupply;
        const myTok = (r.lpBalance * r.reserveToken) / r.totalSupply;
        const posPolVal = Number(ethers.formatUnits(myPol, 18)) * 2;
        lpPolTotal += posPolVal;
        lpItems.push({
          row: r,
          sharePct,
          myPol,
          myTok,
          posPolVal
        });
      }
    }

    walletItems.sort((a, b) => (a.tok.native ? -1 : b.tok.native ? 1 : b.polVal - a.polVal));
    lpItems.sort((a, b) => b.posPolVal - a.posPolVal);

    const grandPol = walletPolTotal + lpPolTotal;
    const grandUsd = state.polUsd !== null ? ` (≈ ${fmtUsd(grandPol * state.polUsd)})` : "";
    $("portTotalText").textContent = `Total: ${fmtNum(grandPol, 3)} POL${grandUsd}`;
    $("portSubText").textContent = `Carteira: ${fmtNum(walletPolTotal, 3)} POL · Liquidez LP: ${fmtNum(lpPolTotal, 3)} POL`;

    if (!walletItems.length && !lpItems.length) {
      const empty = document.createElement("div");
      empty.className = "pool-box";
      empty.textContent = "Você ainda não possui saldos de POL, signos ou posições de liquidez nesta carteira.";
      body.appendChild(empty);
      return;
    }

    if (walletItems.length) {
      const h = document.createElement("div");
      h.className = "section-head";
      h.textContent = `Saldos na carteira (${walletItems.length})`;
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
        title.textContent = `${item.tok.emoji} ${item.tok.nome} `;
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
          ? (state.polUsd !== null ? `≈ ${fmtUsd(item.polVal * state.polUsd)}` : "Moeda nativa")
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
          buyBtn.textContent = "Trocar POL";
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
          sellBtn.textContent = "Vender p/ POL";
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
          liqBtn.textContent = "Add Liquidez";
          liqBtn.addEventListener("click", () => {
            $("liqToken").value = item.tok.key;
            switchLiqSubtab("add");
            switchTab("liq");
          });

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
      h.textContent = `Minhas posições LP (${lpItems.length})`;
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
        stats.textContent = `Subjacente: ${fmt(lp.myTok, 2, r.decimals)} ${r.tok.symbol} + ${fmt(lp.myPol, 4, 18)} POL`;
        card.appendChild(stats);

        const actions = document.createElement("div");
        actions.className = "pool-actions";

        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "pill-btn primary";
        addBtn.textContent = "+ Adicionar";
        addBtn.addEventListener("click", () => {
          $("liqToken").value = r.tok.key;
          switchLiqSubtab("add");
          switchTab("liq");
        });

        const remBtn = document.createElement("button");
        remBtn.type = "button";
        remBtn.className = "pill-btn";
        remBtn.textContent = "Remover";
        remBtn.addEventListener("click", () => {
          $("liqToken").value = r.tok.key;
          switchLiqSubtab("remove");
          switchTab("liq");
        });

        actions.appendChild(addBtn);
        actions.appendChild(remBtn);
        card.appendChild(actions);
        list.appendChild(card);
      }
      body.appendChild(list);
    }
  }

  function renderPools() {
    const listEl = $("poolsList");
    const rows = state.poolsData;

    const totalPol = rows.reduce((acc, r) => acc + Number(ethers.formatUnits(r.reservePol, 18)) * 2, 0);
    const activeCount = rows.filter((r) => r.reservePol > 0n && r.reserveToken > 0n).length;
    const tvlUsdStr = state.polUsd !== null ? ` (≈ ${fmtUsd(totalPol * state.polUsd)})` : "";

    $("totalTvlText").textContent = rows.length
      ? `TVL Total: ${fmtNum(totalPol, 2)} POL${tvlUsdStr}`
      : "Nenhuma pool configurada";

    $("polOracleText").textContent = state.polUsd !== null
      ? `POL: US$ ${state.polUsd.toLocaleString("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 })} (Chainlink) · ${activeCount}/${rows.length} pools ativas`
      : `${activeCount}/${rows.length} pools ativas na ${NET.name}`;

    const q = String($("poolSearch").value || "").trim().toLowerCase();
    const onlyMine = $("onlyMyPools").checked;

    const filtered = rows.filter((r) => {
      if (onlyMine && r.lpBalance <= 0n && r.tokenBalance <= 0n) return false;
      if (!q) return true;
      return (
        r.tok.nome.toLowerCase().includes(q) ||
        r.tok.symbol.toLowerCase().includes(q) ||
        r.tok.key.toLowerCase().includes(q) ||
        r.tok.address.toLowerCase().includes(q)
      );
    });

    listEl.textContent = "";
    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "pool-box";
      empty.textContent = onlyMine && !state.account
        ? "Conecte sua carteira para filtrar suas pools e saldos."
        : "Nenhuma pool encontrada com esse filtro.";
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
      title.textContent = `${r.tok.emoji} ${r.tok.nome} `;
      const sym = document.createElement("span");
      sym.className = "pool-sym";
      sym.textContent = `(${r.tok.symbol})`;
      title.appendChild(sym);

      const tvl = document.createElement("div");
      tvl.className = "pool-tvl";
      tvl.textContent = hasLiq ? `TVL ${fmtNum(tvlPol, 2)} POL` : "Sem liquidez";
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
          `1 POL = ${fmtNum(tokPerPol, 2)} ${r.tok.symbol} · Reservas: ${fmt(r.reserveToken, 2, r.decimals)} ${r.tok.symbol} + ${fmt(r.reservePol, 2, 18)} POL`;
        stats.style.whiteSpace = "pre-line";
      } else {
        stats.textContent = "Par ainda sem reservas. Adicione liquidez para ativar trocas.";
      }
      card.appendChild(stats);

      if (state.account && state.chainOk && (r.lpBalance > 0n || r.tokenBalance > 0n)) {
        const my = document.createElement("div");
        my.className = "pool-my";
        const myLines = [];
        if (r.tokenBalance > 0n) {
          const balUsd = estimateTokenUsd(r.tok, r.tokenBalance, r.decimals);
          const balUsdStr = balUsd !== null ? ` (≈ ${fmtUsd(balUsd)})` : "";
          myLines.push(`Na carteira: ${fmt(r.tokenBalance, 4, r.decimals)} ${r.tok.symbol}${balUsdStr}`);
        }
        if (r.lpBalance > 0n && r.totalSupply > 0n && hasLiq) {
          const share = (Number(r.lpBalance) / Number(r.totalSupply)) * 100;
          const myPol = (r.lpBalance * r.reservePol) / r.totalSupply;
          const myTok = (r.lpBalance * r.reserveToken) / r.totalSupply;
          myLines.push(`Sua LP: ${fmtNum(share, 2)}% (≈ ${fmt(myTok, 2, r.decimals)} ${r.tok.symbol} + ${fmt(myPol, 3, 18)} POL)`);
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
      swapBtn.textContent = "Trocar";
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
      liqBtn.textContent = "Liquidez";
      liqBtn.addEventListener("click", () => {
        $("liqToken").value = r.tok.key;
        $("liqTokenAmount").value = "";
        $("liqPolAmount").value = "";
        switchTab("liq");
      });

      const mmBtn = document.createElement("button");
      mmBtn.type = "button";
      mmBtn.className = "pill-btn";
      mmBtn.textContent = "+ MetaMask";
      mmBtn.title = `Importar ${r.tok.symbol} na carteira`;
      mmBtn.addEventListener("click", () => watchTokenInWallet(r.tok));

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "pill-btn icon-only";
      copyBtn.textContent = "📋";
      copyBtn.title = `Copiar contrato: ${r.tok.address}`;
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(r.tok.address);
          setStatus(`Endereço de ${r.tok.symbol} copiado: ${shortAddr(r.tok.address)}`, "ok");
        } catch (_) {
          setStatus(`Contrato ${r.tok.symbol}: ${r.tok.address}`);
        }
      });

      const expLink = document.createElement("a");
      expLink.className = "pill-btn icon-only";
      expLink.href = `${NET.explorer}/token/${r.tok.address}`;
      expLink.target = "_blank";
      expLink.rel = "noopener noreferrer";
      expLink.textContent = "↗";
      expLink.title = "Ver token no Polygonscan";

      actions.appendChild(swapBtn);
      actions.appendChild(liqBtn);
      actions.appendChild(mmBtn);
      actions.appendChild(copyBtn);
      actions.appendChild(expLink);
      card.appendChild(actions);

      listEl.appendChild(card);
    }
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
      warn.textContent = `⚠ Slippage alto (${fmtNum(Number(bps) / 100, 2)}%): sua troca pode sofrer front-running.`;
    } else {
      warn.hidden = true;
    }
    refreshQuote(true);
    updateRemovePreview();
    updateSwapButtonState();
  }

  // ---------- Histórico ----------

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
      em.textContent = "Histórico de swaps aparecerá aqui...";
      p.appendChild(em);
      box.appendChild(p);
      return;
    }
    for (const item of list) {
      const p = document.createElement("p");
      const when = new Date(item.when).toLocaleString("pt-BR", {
        day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
      });
      p.textContent = `${when} · ${item.text} `;
      if (item.hash) {
        const a = document.createElement("a");
        a.href = NET.explorer + "/tx/" + item.hash;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = "ver";
        p.appendChild(a);
      }
      box.appendChild(p);
    }
  }

  // ---------- Interface ----------

  function fillSelect(select, tokens, selectedKey) {
    select.textContent = "";
    for (const tok of tokens) {
      const opt = document.createElement("option");
      opt.value = tok.key;
      opt.textContent = `${tok.emoji} ${tok.nome} (${tok.symbol})`;
      select.appendChild(opt);
    }
    if (selectedKey && tokens.some((t) => t.key === selectedKey)) {
      select.value = selectedKey;
    }
  }

  function updateDesc() {
    const key = state.activeTab === "liq" ? $("liqToken").value : $("fromToken").value;
    const signo = signoByKey(key);
    if (state.activeTab === "pools") {
      $("descSigno").textContent = "Acompanhe preços em POL/USD, liquidez total e importe os tokens dos signos na sua carteira em 1 clique.";
      return;
    }
    if (state.activeTab === "portfolio") {
      $("descSigno").textContent = "Veja seu patrimônio consolidado em POL, tokens dos signos e posições de liquidez LP.";
      return;
    }
    $("descSigno").textContent = signo
      ? signo.desc
      : "POL é o combustível da rede Polygon — usado aqui como moeda de troca.";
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
    const allTokens = configuredTokens();
    const signoTokens = configuredSignoTokens();

    fillSelect($("fromToken"), allTokens, "pol");
    fillSelect($("toToken"), allTokens, signoTokens[0] ? signoTokens[0].key : "pol");
    fillSelect($("liqToken"), signoTokens, signoTokens[0] ? signoTokens[0].key : "");

    state.prevFrom = $("fromToken").value;
    state.prevTo = $("toToken").value;

    $("networkBadge").textContent = NET.name;
    $("networkBadge").classList.remove("warn");

    const warn = $("setupWarn");
    if (!swapReady()) {
      warn.hidden = false;
      warn.textContent =
        "⚠ Contratos ainda não configurados no public/config.js. Faça o deploy na " + NET.name +
        " e cole os endereços (veja README.md).";
    } else {
      warn.hidden = true;
    }

    $("panel-liq").querySelector(".liq-empty").hidden = signoTokens.length > 0;

    renderContractLinks();
    renderHistory();
    updateDesc();
    updateLiqPrice();
    updateRemovePreview();
    updateSwapButtonState();
    loadAllPools(true);
    refreshPoolInfo();
  }

  function bindEvents() {
    $("connectBtn").addEventListener("click", connectWallet);
    $("swapBtn").addEventListener("click", doSwap);
    $("addLiqBtn").addEventListener("click", addLiquidity);
    $("removeLiqBtn").addEventListener("click", removeLiquidity);

    $("fromToken").addEventListener("change", () => {
      const fromVal = $("fromToken").value;
      const toVal = $("toToken").value;
      if (fromVal === toVal) {
        $("toToken").value = state.prevFrom;
      }
      state.prevFrom = $("fromToken").value;
      state.prevTo = $("toToken").value;
      updateDesc();
      refreshBalances();
      refreshQuote(false);
    });

    $("toToken").addEventListener("change", () => {
      const fromVal = $("fromToken").value;
      const toVal = $("toToken").value;
      if (fromVal === toVal) {
        $("fromToken").value = state.prevTo;
      }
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
        const bps = BigInt(Math.round(val * 100));
        setSlippageBps(bps, true);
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

    $("liqToken").addEventListener("change", () => {
      $("liqTokenAmount").value = "";
      $("liqPolAmount").value = "";
      updateDesc();
      refreshBalances();
      refreshPoolInfo();
    });

    $("liqTokenAmount").addEventListener("input", syncLiqFromToken);
    $("liqPolAmount").addEventListener("input", syncLiqFromPol);

    $("liqTokMaxBtn").addEventListener("click", async () => {
      const tok = tokenByKey($("liqToken").value);
      if (!tok || !state.account || !state.chainOk) return;
      const [bal, dec] = await Promise.all([balanceOf(tok), getDecimals(tok)]);
      if (bal === null) return;
      $("liqTokenAmount").value = formatInputAmount(bal, dec, 6);
      syncLiqFromToken();
    });

    $("liqPolMaxBtn").addEventListener("click", async () => {
      if (!state.account || !state.chainOk) return;
      const bal = await balanceOf(NATIVE);
      if (bal === null) return;
      const reserveGas = ethers.parseUnits("0.05", 18);
      const keep = bal > reserveGas ? bal - reserveGas : 0n;
      $("liqPolAmount").value = formatInputAmount(keep, 18, 6);
      syncLiqFromPol();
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

    document.querySelectorAll(".subtab").forEach((btn) => {
      btn.addEventListener("click", () => switchLiqSubtab(btn.dataset.liqtab));
    });

    $("refreshPoolsBtn").addEventListener("click", () => loadAllPools(true));
    $("refreshPortBtn").addEventListener("click", async () => {
      await Promise.all([refreshBalances(), loadAllPools(true)]);
      renderPortfolio();
    });
    $("poolSearch").addEventListener("input", renderPools);
    $("onlyMyPools").addEventListener("change", renderPools);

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

    $("networkBadge").addEventListener("click", async () => {
      if (state.account && !state.chainOk) {
        if (await ensureNetwork()) {
          await refreshAll();
        }
      }
    });

    $("walletModalClose").addEventListener("click", closeWalletModal);
    $("walletModal").addEventListener("click", (e) => {
      if (e.target === $("walletModal")) closeWalletModal();
    });

    // Atualização automática de cotação a cada 15s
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

    function animate() {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "rgba(26,0,43,0.3)";
      ctx.fillRect(0, 0, width, height);
      stars.forEach((s) => { s.update(); s.draw(); });
      satellites.forEach((s) => { s.update(); s.draw(); });
      requestAnimationFrame(animate);
    }
    animate();
  }

  initWalletDiscovery();
  initSetup();
  bindEvents();
  startStars();
  tryAutoReconnect();
})();
