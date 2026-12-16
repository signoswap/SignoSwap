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
    "function swapExactETHForTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable returns (uint256[] amounts)",
    "function swapExactTokensForETH(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
    "function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
    "function addLiquidityETH(address token, uint256 amountTokenDesired, uint256 amountTokenMin, uint256 amountETHMin, address to, uint256 deadline) payable returns (uint256 amountToken, uint256 amountETH, uint256 liquidity)",
    "function removeLiquidityETH(address token, uint256 liquidity, uint256 amountTokenMin, uint256 amountETHMin, address to, uint256 deadline) returns (uint256 amountToken, uint256 amountETH)"
  ];

  const NATIVE = { key: "pol", nome: "POL", symbol: "POL", emoji: "◈", native: true };
  const HISTORY_KEY = "signoswap_history_v1";
  const WALLET_PREF_KEY = "signoswap_wallet_rdns_v1";

  const readProvider = NET.rpc
    ? new ethers.JsonRpcProvider(NET.rpc, NET.chainId, { staticNetwork: true })
    : null;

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
    pool: null,
    lastQuote: null,
    quoteSeq: 0,
    poolSeq: 0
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
    if (err.code === 4001 || err.code === "ACTION_REJECTED") return "Transação cancelada na MetaMask.";
    const msg = String(err.shortMessage || err.message || err);
    if (/INSUFFICIENT_OUTPUT_AMOUNT/i.test(msg)) {
      return "Preço mudou além do slippage. Tente de novo ou aumente o slippage.";
    }
    if (/INSUFFICIENT_A_AMOUNT|INSUFFICIENT_B_AMOUNT/i.test(msg)) {
      return "Proporção da liquidez mudou além do slippage. Atualize os valores e tente novamente.";
    }
    if (/INSUFFICIENT_LIQUIDITY/i.test(msg)) {
      return "Sem liquidez suficiente para este par.";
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

  async function getQuoteDetails(fromTok, toTok, amountIn) {
    const prov = getReadProvider();
    if (!swapReady() || !prov) return null;
    try {
      const { path, direct } = await resolvePath(fromTok, toTok);
      const router = new ethers.Contract(NET.router, ROUTER_ABI, prov);
      const hopPromises = [];
      for (let i = 0; i < path.length - 1; i++) {
        hopPromises.push(getPairReserves(path[i], path[i + 1], false));
      }
      const [amounts, ...hops] = await Promise.all([
        router.getAmountsOut(amountIn, path),
        ...hopPromises
      ]);
      const out = amounts[amounts.length - 1];

      let priceImpactPct = null;
      if (hops.every((h) => h && h.reserveA > 0n && h.reserveB > 0n)) {
        let expectedAfterFee = Number(amountIn);
        for (const h of hops) {
          expectedAfterFee = expectedAfterFee * 0.997 * (Number(h.reserveB) / Number(h.reserveA));
        }
        if (expectedAfterFee > 0) {
          priceImpactPct = Math.max(0, (1 - Number(out) / expectedAfterFee) * 100);
        }
      }
      return { out, path, direct, priceImpactPct };
    } catch (_) {
      return null;
    }
  }

  async function refreshBalances() {
    const fromTok = tokenByKey($("fromToken").value);
    const toTok = tokenByKey($("toToken").value);

    if (!state.account || !state.chainOk) {
      $("balFrom").textContent = "Saldo: —";
      $("balTo").textContent = "Saldo: —";
      $("liqTokBal").textContent = "Saldo: —";
      $("liqBal").textContent = "Saldo: —";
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

    $("balFrom").textContent = fromBal !== null ? "Saldo: " + fmt(fromBal, 4, fromDec) : "Saldo: —";
    $("balTo").textContent = toBal !== null ? "Saldo: " + fmt(toBal, 4, toDec) : "Saldo: —";
    $("liqBal").textContent = polBal !== null ? "Saldo: " + fmt(polBal, 4, 18) + " POL" : "Saldo: —";
    $("liqTokBal").textContent =
      liqTok && liqTokBal !== null ? "Saldo: " + fmt(liqTokBal, 4, liqDec) + " " + liqTok.symbol : "Saldo: —";
  }

  async function refreshQuote() {
    const seq = ++state.quoteSeq;
    const box = $("quoteBox");
    const fromTok = tokenByKey($("fromToken").value);
    const toTok = tokenByKey($("toToken").value);
    const raw = $("amount").value;

    state.lastQuote = null;
    box.classList.remove("warn", "danger");

    if (!swapReady()) {
      box.textContent = "Contratos ainda não configurados no config.js.";
      box.classList.add("warn");
      return;
    }
    if (!fromTok || !toTok || fromTok.key === toTok.key || !String(raw).trim()) {
      box.textContent = "Informe um valor para ver a cotação ao vivo.";
      return;
    }

    const [fromDec, toDec] = await Promise.all([getDecimals(fromTok), getDecimals(toTok)]);
    if (seq !== state.quoteSeq) return;

    let amountIn;
    try {
      amountIn = parseAmount(raw, fromDec);
    } catch (_) {
      box.textContent = "Valor inválido.";
      box.classList.add("warn");
      return;
    }
    if (amountIn <= 0n) {
      box.textContent = "Informe um valor maior que zero.";
      return;
    }

    box.textContent = "Buscando cotação na Polygon…";
    const quote = await getQuoteDetails(fromTok, toTok, amountIn);
    if (seq !== state.quoteSeq) return;

    if (!quote || quote.out === 0n) {
      box.textContent = "Sem liquidez para este par. Adicione liquidez primeiro.";
      box.classList.add("warn");
      return;
    }

    state.lastQuote = { ...quote, fromTok, toTok, amountIn, fromDec, toDec };

    const bps = BigInt($("slippage").value);
    const minOut = (quote.out * (10000n - bps)) / 10000n;
    const inNum = Number(ethers.formatUnits(amountIn, fromDec));
    const outNum = Number(ethers.formatUnits(quote.out, toDec));
    const rate = inNum > 0 ? outNum / inNum : 0;

    const via = fromTok.native || toTok.native
      ? ""
      : quote.direct
        ? " (par direto)"
        : " (rota via POL)";

    const lines = [
      `≈ ${fmt(quote.out, 6, toDec)} ${toTok.symbol}${via}`,
      `1 ${fromTok.symbol} = ${rate.toLocaleString("pt-BR", { maximumFractionDigits: 6 })} ${toTok.symbol} · mínimo ${fmt(minOut, 4, toDec)} (${Number(bps) / 100}% slippage)`
    ];

    if (quote.priceImpactPct !== null) {
      const piStr = quote.priceImpactPct < 0.01
        ? "<0,01%"
        : quote.priceImpactPct.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "%";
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
  }

  const debouncedRefreshQuote = debounce(refreshQuote, 250);

  async function refreshAll() {
    await Promise.all([refreshBalances(), refreshPoolInfo()]);
    await refreshQuote();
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

    const [fromDec, toDec] = await Promise.all([getDecimals(fromTok), getDecimals(toTok)]);
    let amountIn;
    try {
      amountIn = parseAmount($("amount").value, fromDec);
    } catch (_) {
      setStatus("Informe um valor válido.", "err");
      return;
    }
    if (amountIn <= 0n) {
      setStatus("Informe um valor maior que zero.", "err");
      return;
    }

    const quote = await getQuoteDetails(fromTok, toTok, amountIn);
    if (!quote || quote.out === 0n) {
      setStatus("Sem liquidez para este par. Adicione liquidez primeiro.", "err");
      return;
    }

    if (quote.priceImpactPct !== null && quote.priceImpactPct >= 15) {
      const pi = quote.priceImpactPct.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
      const ok = window.confirm(
        `Atenção: esta troca tem impacto no preço de ${pi}%. Você receberá bem menos do que o preço de mercado. Deseja continuar mesmo assim?`
      );
      if (!ok) return;
    }

    const bps = BigInt($("slippage").value);
    const minOut = (quote.out * (10000n - bps)) / 10000n;
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);

    state.busy = true;
    const btn = $("swapBtn");
    btn.disabled = true;

    try {
      const router = new ethers.Contract(NET.router, ROUTER_ABI, state.signer);
      let tx;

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

      setStatus("Transação enviada, aguardando confirmação…");
      const receipt = await tx.wait();

      addHistory(
        `${fromTok.emoji} ${fmt(amountIn, 6, fromDec)} ${fromTok.symbol} → ${toTok.emoji} ≈ ${fmt(quote.out, 6, toDec)} ${toTok.symbol}`,
        receipt.hash
      );
      setStatus("Troca concluída!", "ok", NET.explorer + "/tx/" + receipt.hash);
      $("amount").value = "";
      await refreshAll();
    } catch (err) {
      setStatus(friendlyError(err), "err");
    } finally {
      state.busy = false;
      btn.disabled = false;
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
      getPairReserves(addr, NET.wmatic, true)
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

      const lines = [
        `Pool ${signo.symbol}/POL: ${fmt(info.reserveA, 2, decimals)} ${signo.symbol} + ${fmt(info.reserveB, 4, 18)} POL`,
        `Preço atual: 1 POL = ${price.toLocaleString("pt-BR", { maximumFractionDigits: 4 })} ${signo.symbol}`
      ];

      if (state.account && state.chainOk) {
        if (info.lpBalance > 0n && info.totalSupply > 0n) {
          const sharePct = (Number(info.lpBalance) / Number(info.totalSupply)) * 100;
          const myTok = (info.lpBalance * info.reserveA) / info.totalSupply;
          const myPol = (info.lpBalance * info.reserveB) / info.totalSupply;
          lines.push(
            `Sua posição: ${sharePct.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% (≈ ${fmt(myTok, 2, decimals)} ${signo.symbol} + ${fmt(myPol, 4, 18)} POL)`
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
      hint.textContent = `Preço inicial: 1 POL = ${(tokAmount / polAmount).toLocaleString("pt-BR", { maximumFractionDigits: 4 })} ${signo.symbol}`;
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

    const bps = BigInt($("slippage").value);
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
    const bps = BigInt($("slippage").value);
    const minTok = (estTok * (10000n - bps)) / 10000n;
    const minPol = (estPol * (10000n - bps)) / 10000n;

    preview.textContent = [
      `Você receberá ≈ ${fmt(estTok, 4, p.decimals)} ${p.signo.symbol} + ${fmt(estPol, 4, 18)} POL`,
      `Mínimo (${Number(bps) / 100}% slippage): ${fmt(minTok, 4, p.decimals)} ${p.signo.symbol} + ${fmt(minPol, 4, 18)} POL`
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
    const bps = BigInt($("slippage").value);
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
      refreshQuote();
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
      refreshQuote();
    });

    $("invertBtn").addEventListener("click", () => {
      const a = $("fromToken").value;
      const b = $("toToken").value;
      $("fromToken").value = b;
      $("toToken").value = a;
      state.prevFrom = b;
      state.prevTo = a;
      updateDesc();
      refreshBalances();
      refreshQuote();
    });

    $("amount").addEventListener("input", debouncedRefreshQuote);
    $("slippage").addEventListener("change", () => {
      refreshQuote();
      updateRemovePreview();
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
      $("amount").value = raw;
      refreshQuote();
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
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b === btn));
        const isSwap = btn.dataset.tab === "swap";
        state.activeTab = isSwap ? "swap" : "liq";
        $("panel-swap").hidden = !isSwap;
        $("panel-liq").hidden = isSwap;
        updateDesc();
        if (!isSwap) {
          refreshPoolInfo();
          refreshBalances();
        }
      });
    });

    document.querySelectorAll(".subtab").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".subtab").forEach((b) => b.classList.toggle("active", b === btn));
        const isAdd = btn.dataset.liqtab === "add";
        state.activeLiqTab = isAdd ? "add" : "remove";
        $("liq-add").hidden = !isAdd;
        $("liq-remove").hidden = isAdd;
        if (!isAdd) updateRemovePreview();
      });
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
