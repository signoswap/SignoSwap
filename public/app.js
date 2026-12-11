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

  const ROUTER_ABI = [
    "function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)",
    "function swapExactETHForTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable returns (uint256[] amounts)",
    "function swapExactTokensForETH(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
    "function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
    "function addLiquidityETH(address token, uint256 amountTokenDesired, uint256 amountTokenMin, uint256 amountETHMin, address to, uint256 deadline) payable returns (uint256 amountToken, uint256 amountETH, uint256 liquidity)"
  ];

  const NATIVE = { key: "pol", nome: "POL", symbol: "POL", emoji: "◈", native: true };
  const HISTORY_KEY = "signoswap_history_v1";

  const state = {
    provider: null,
    signer: null,
    account: null,
    chainOk: false,
    busy: false
  };

  const $ = (id) => document.getElementById(id);

  function fmt(value, maxFrac = 4) {
    try {
      const n = Number(ethers.formatUnits(value, 18));
      if (!Number.isFinite(n)) return "0";
      return n.toLocaleString("pt-BR", { maximumFractionDigits: maxFrac });
    } catch (_) {
      return "0";
    }
  }

  function shortAddr(a) {
    return a.slice(0, 6) + "…" + a.slice(-4);
  }

  function signoByKey(key) {
    return CFG.signos.find((s) => s.key === key);
  }

  function configuredTokens() {
    const list = [NATIVE];
    for (const s of CFG.signos) {
      if (NET.tokens[s.key]) {
        list.push({ key: s.key, nome: s.nome, symbol: s.symbol, emoji: s.emoji, address: NET.tokens[s.key] });
      }
    }
    return list;
  }

  function tokenByKey(key) {
    return configuredTokens().find((t) => t.key === key);
  }

  function swapReady() {
    return Boolean(NET.router) && configuredTokens().length > 1;
  }

  function setStatus(msg, kind, link) {
    const el = $("status");
    el.className = "status" + (kind ? " " + kind : "");
    el.textContent = "";
    el.appendChild(document.createTextNode(msg));
    if (link) {
      el.appendChild(document.createTextNode(" "));
      const a = document.createElement("a");
      a.href = link;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "ver na explorer";
      el.appendChild(a);
    }
  }

  function friendlyError(err) {
    if (!err) return "Erro desconhecido.";
    if (err.code === 4001 || err.code === "ACTION_REJECTED") return "Transação cancelada na MetaMask.";
    if (err.shortMessage) return err.shortMessage;
    const msg = String(err.message || err);
    if (/INSUFFICIENT_OUTPUT_AMOUNT|UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT/i.test(msg)) {
      return "Preço mudou além do slippage. Tente de novo ou aumente o slippage.";
    }
    if (/INSUFFICIENT_LIQUIDITY|reverted/i.test(msg)) return "Sem liquidez suficiente para este par.";
    return msg.length > 140 ? msg.slice(0, 140) + "…" : msg;
  }

  // ---------- Carteira ----------

  async function connectWallet() {
    if (!window.ethereum) {
      setStatus("MetaMask não encontrada. Instale em metamask.io e recarregue a página.", "err");
      return;
    }
    try {
      state.provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      state.account = accounts[0];
      await checkNetwork();
      state.provider = new ethers.BrowserProvider(window.ethereum);
      state.signer = await state.provider.getSigner();

      $("connectBtn").textContent = shortAddr(state.account);
      $("connectBtn").classList.add("connected");
      await refreshAll();
      setStatus("");
    } catch (err) {
      setStatus(friendlyError(err), "err");
    }
  }

  async function checkNetwork() {
    const net = await state.provider.getNetwork();
    state.chainOk = Number(net.chainId) === NET.chainId;
    const badge = $("networkBadge");
    badge.textContent = state.chainOk ? NET.name : "rede errada";
    badge.classList.toggle("warn", !state.chainOk);
  }

  async function switchNetwork() {
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: NET.chainIdHex }]
      });
    } catch (err) {
      if (err.code === 4902 || /Unrecognized chain/i.test(err.message || "")) {
        await window.ethereum.request({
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

  // ---------- Leituras ----------

  async function balanceOf(tok) {
    if (!state.provider || !state.account) return 0n;
    try {
      if (tok.native) return await state.provider.getBalance(state.account);
      const c = new ethers.Contract(tok.address, ERC20_ABI, state.provider);
      return await c.balanceOf(state.account);
    } catch (_) {
      return 0n;
    }
  }

  function buildPath(fromTok, toTok) {
    const w = NET.wmatic;
    if (fromTok.native) return [w, toTok.address];
    if (toTok.native) return [fromTok.address, w];
    return [fromTok.address, w, toTok.address];
  }

  async function getQuote(fromTok, toTok, amountIn) {
    if (!swapReady() || !state.provider) return null;
    try {
      const router = new ethers.Contract(NET.router, ROUTER_ABI, state.provider);
      const amounts = await router.getAmountsOut(amountIn, buildPath(fromTok, toTok));
      return amounts[amounts.length - 1];
    } catch (_) {
      return null;
    }
  }

  async function refreshBalances() {
    const fromTok = tokenByKey($("fromToken").value);
    const toTok = tokenByKey($("toToken").value);
    if (fromTok) $("balFrom").textContent = "Saldo: " + fmt(await balanceOf(fromTok));
    if (toTok) $("balTo").textContent = "Saldo: " + fmt(await balanceOf(toTok));
  }

  async function refreshQuote() {
    const box = $("quoteBox");
    const fromTok = tokenByKey($("fromToken").value);
    const toTok = tokenByKey($("toToken").value);
    const raw = $("amount").value;

    if (!swapReady()) {
      box.textContent = "Contratos ainda não configurados no config.js.";
      box.classList.add("warn");
      return;
    }
    if (!state.account) {
      box.textContent = "Conecte a carteira para ver a cotação.";
      box.classList.remove("warn");
      return;
    }
    if (!fromTok || !toTok || fromTok.key === toTok.key || !raw) {
      box.textContent = "Informe um valor para cotar.";
      box.classList.remove("warn");
      return;
    }

    let amountIn;
    try {
      amountIn = ethers.parseUnits(raw, 18);
    } catch (_) {
      box.textContent = "Valor inválido.";
      box.classList.add("warn");
      return;
    }

    const out = await getQuote(fromTok, toTok, amountIn);
    if (out === null) {
      box.textContent = "Sem liquidez para este par. Adicione liquidez primeiro.";
      box.classList.add("warn");
      return;
    }

    const bps = BigInt($("slippage").value);
    const minOut = (out * (10000n - bps)) / 10000n;
    const via = fromTok.native || toTok.native ? "" : " (rota via POL)";
    box.textContent = `≈ ${fmt(out)} ${toTok.symbol}${via} · mínimo ${fmt(minOut)} com slippage ${Number(bps) / 100}%`;
    box.classList.remove("warn");
  }

  async function refreshAll() {
    await refreshBalances();
    await refreshQuote();
    $("liqBal").textContent = state.account
      ? "POL disponível: " + fmt(await balanceOf(NATIVE))
      : "";
  }

  // ---------- Troca ----------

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
    if (!state.chainOk) {
      try {
        setStatus("Pedindo para trocar a rede da MetaMask…");
        await switchNetwork();
        await checkNetwork();
        state.provider = new ethers.BrowserProvider(window.ethereum);
        state.signer = await state.provider.getSigner();
        if (!state.chainOk) throw new Error("Rede não alterada.");
      } catch (err) {
        setStatus(friendlyError(err), "err");
        return;
      }
    }

    const fromTok = tokenByKey($("fromToken").value);
    const toTok = tokenByKey($("toToken").value);
    if (!fromTok || !toTok || fromTok.key === toTok.key) {
      setStatus("Selecione signos diferentes para trocar.", "err");
      return;
    }

    let amountIn;
    try {
      amountIn = ethers.parseUnits($("amount").value, 18);
    } catch (_) {
      setStatus("Informe um valor válido.", "err");
      return;
    }
    if (amountIn <= 0n) {
      setStatus("Informe um valor maior que zero.", "err");
      return;
    }

    const out = await getQuote(fromTok, toTok, amountIn);
    if (out === null || out === 0n) {
      setStatus("Sem liquidez para este par. Adicione liquidez primeiro.", "err");
      return;
    }

    const bps = BigInt($("slippage").value);
    const minOut = (out * (10000n - bps)) / 10000n;
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);
    const path = buildPath(fromTok, toTok);

    state.busy = true;
    const btn = $("swapBtn");
    btn.disabled = true;

    try {
      const router = new ethers.Contract(NET.router, ROUTER_ABI, state.signer);
      let tx;

      if (fromTok.native) {
        setStatus("Confirme a troca na MetaMask…");
        tx = await router.swapExactETHForTokens(minOut, path, state.account, deadline, { value: amountIn });
      } else {
        const token = new ethers.Contract(fromTok.address, ERC20_ABI, state.signer);
        const allowance = await token.allowance(state.account, NET.router);
        if (allowance < amountIn) {
          setStatus("Aprovando " + fromTok.symbol + " na MetaMask…");
          const approveTx = await token.approve(NET.router, ethers.MaxUint256);
          await approveTx.wait();
        }
        setStatus("Confirme a troca na MetaMask…");
        tx = toTok.native
          ? await router.swapExactTokensForETH(amountIn, minOut, path, state.account, deadline)
          : await router.swapExactTokensForTokens(amountIn, minOut, path, state.account, deadline);
      }

      setStatus("Transação enviada, aguardando confirmação…");
      const receipt = await tx.wait();

      addHistory(
        `${fromTok.emoji} ${fmt(amountIn, 6)} ${fromTok.symbol} → ${toTok.emoji} ≈ ${fmt(out, 6)} ${toTok.symbol}`,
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

  // ---------- Liquidez ----------

  function updateLiqPrice() {
    const tokAmount = Number($("liqTokenAmount").value);
    const polAmount = Number($("liqPolAmount").value);
    const hint = $("liqPriceHint");
    if (tokAmount > 0 && polAmount > 0) {
      hint.textContent = `Preço inicial: 1 POL = ${(tokAmount / polAmount).toLocaleString("pt-BR")} ${signoByKey($("liqToken").value).symbol}`;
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
    const key = $("liqToken").value;
    const addr = NET.tokens[key];
    const signo = signoByKey(key);
    if (!NET.router || !addr) {
      setStatus("Configure os endereços dos contratos e dos tokens no config.js.", "err");
      return;
    }

    let tokenAmount, polAmount;
    try {
      tokenAmount = ethers.parseUnits($("liqTokenAmount").value, 18);
      polAmount = ethers.parseUnits($("liqPolAmount").value, 18);
    } catch (_) {
      setStatus("Informe os dois valores.", "err");
      return;
    }
    if (tokenAmount <= 0n || polAmount <= 0n) {
      setStatus("Informe os dois valores.", "err");
      return;
    }

    const tokenMin = (tokenAmount * 9950n) / 10000n;
    const polMin = (polAmount * 9950n) / 10000n;
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);

    state.busy = true;
    $("addLiqBtn").disabled = true;
    try {
      const token = new ethers.Contract(addr, ERC20_ABI, state.signer);
      const allowance = await token.allowance(state.account, NET.router);
      if (allowance < tokenAmount) {
        setStatus("Aprovando " + signo.symbol + " na MetaMask…");
        const approveTx = await token.approve(NET.router, ethers.MaxUint256);
        await approveTx.wait();
      }

      setStatus("Confirme a liquidez na MetaMask…");
      const router = new ethers.Contract(NET.router, ROUTER_ABI, state.signer);
      const tx = await router.addLiquidityETH(
        addr, tokenAmount, tokenMin, polMin, state.account, deadline, { value: polAmount }
      );
      setStatus("Transação enviada, aguardando confirmação…");
      const receipt = await tx.wait();

      addHistory(`💧 Liquidez: ${fmt(tokenAmount, 4)} ${signo.symbol} + ${fmt(polAmount, 4)} POL`, receipt.hash);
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
      p.innerHTML = "<em>Histórico de swaps aparecerá aqui...</em>";
      box.appendChild(p);
      return;
    }
    for (const item of list) {
      const p = document.createElement("p");
      const when = new Date(item.when).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      p.textContent = `${when} · ${item.text} `;
      if (item.hash) {
        const a = document.createElement("a");
        a.href = NET.explorer + "/tx/" + item.hash;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "ver";
        p.appendChild(a);
      }
      box.appendChild(p);
    }
  }

  // ---------- Interface ----------

  function fillSelect(select, selectedKey) {
    select.textContent = "";
    for (const tok of configuredTokens()) {
      const opt = document.createElement("option");
      opt.value = tok.key;
      opt.textContent = `${tok.emoji} ${tok.nome} (${tok.symbol})`;
      select.appendChild(opt);
    }
    if (selectedKey) select.value = selectedKey;
  }

  function updateDesc() {
    const key = $("fromToken").value;
    const signo = signoByKey(key);
    $("descSigno").textContent = signo
      ? signo.desc
      : "POL é o combustível da rede Polygon — usado aqui como moeda de troca.";
  }

  function initSetup() {
    fillSelect($("fromToken"), "pol");
    fillSelect($("toToken"), CFG.signos[0].key);
    fillSelect($("liqToken"), CFG.signos[0].key);

    $("networkBadge").textContent = NET.name;
    $("networkBadge").classList.remove("warn");

    const warn = $("setupWarn");
    if (!swapReady()) {
      warn.hidden = false;
      warn.textContent =
        "⚠ Contratos ainda não configurados no public/config.js. Deploy na " + NET.name +
        " e cole os endereços (veja README.md).";
    } else {
      warn.hidden = true;
    }

    const liqOptions = CFG.signos.filter((s) => NET.tokens[s.key]);
    $("panel-liq").querySelector(".liq-empty").hidden = liqOptions.length > 0;

    renderHistory();
    updateDesc();
    updateLiqPrice();
  }

  function bindEvents() {
    $("connectBtn").addEventListener("click", connectWallet);
    $("swapBtn").addEventListener("click", doSwap);
    $("addLiqBtn").addEventListener("click", addLiquidity);

    $("fromToken").addEventListener("change", () => {
      updateDesc();
      refreshBalances();
      refreshQuote();
    });
    $("toToken").addEventListener("change", () => {
      refreshBalances();
      refreshQuote();
    });
    $("amount").addEventListener("input", () => {
      refreshQuote();
    });
    $("slippage").addEventListener("change", refreshQuote);

    $("maxBtn").addEventListener("click", async () => {
      const tok = tokenByKey($("fromToken").value);
      if (!tok || !state.account) return;
      const bal = await balanceOf(tok);
      let raw = ethers.formatUnits(bal, 18);
      if (tok.native) {
        const n = Number(raw);
        const keep = Math.max(0, n - 0.05);
        raw = String(Math.floor(keep * 1e6) / 1e6);
      }
      $("amount").value = raw;
      refreshQuote();
    });

    $("liqTokenAmount").addEventListener("input", updateLiqPrice);
    $("liqPolAmount").addEventListener("input", updateLiqPrice);

    document.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b === btn));
        const isSwap = btn.dataset.tab === "swap";
        $("panel-swap").hidden = !isSwap;
        $("panel-liq").hidden = isSwap;
      });
    });

    if (window.ethereum) {
      window.ethereum.on("accountsChanged", () => window.location.reload());
      window.ethereum.on("chainChanged", () => window.location.reload());
    }
  }

  // ---------- Fundo estelar ----------

  function startStars() {
    const canvas = $("backgroundCanvas");
    const ctx = canvas.getContext("2d");
    let width, height;

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    }
    window.addEventListener("resize", resize);
    resize();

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
        if (this.x < 0) this.x = width;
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

  initSetup();
  bindEvents();
  startStars();
})();
