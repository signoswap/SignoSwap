// Leitor on-chain da Polygon PoS (zero dependências externas — funciona no Cloudflare Workers e Node 18+)
import { CONTRACTS, PAIRS, RPC_URL } from "./config.js";

const SEL_GET_RESERVES = "0x0902f1ac";
const SEL_LATEST_ROUND = "0xfeaf968c";
const SEL_TOTAL_SUPPLY = "0x18160ddd";
const SEL_BALANCE_OF = "0x70a08231";

// Event topics verificados ao vivo na Polygon Mainnet
export const TOPIC_ZODIAC_MINTED = "0xa57e7fabe3beb86c5ed5d7998976c9ee3bf419a4d1f03fe00b063187bd5ae43a";
export const TOPIC_UNIV2_SWAP = "0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822";

const padAddr = (addr) => addr.slice(2).toLowerCase().padStart(64, "0");

export async function rpcBatch(calls, rpcUrl = RPC_URL) {
  const payload = calls.map((c, i) => ({ jsonrpc: "2.0", id: i, method: c.method, params: c.params }));
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const arr = await res.json();
  arr.sort((a, b) => a.id - b.id);
  return arr.map((item) => {
    if (item.error) throw new Error(item.error.message || "RPC error");
    return item.result;
  });
}

export async function rpcSingle(method, params, rpcUrl = RPC_URL) {
  const [out] = await rpcBatch([{ method, params }], rpcUrl);
  return out;
}

function decodeWord(hex, wordIdx) {
  const clean = (hex || "0x").replace(/^0x/, "");
  const slice = clean.slice(wordIdx * 64, (wordIdx + 1) * 64);
  if (!slice) return 0n;
  return BigInt("0x" + slice);
}

export function weiToNum(wei, decimals = 18) {
  const base = 10n ** BigInt(decimals);
  const whole = wei / base;
  const frac = wei % base;
  return Number(whole) + Number(frac) / Number(base);
}

/**
 * Busca preço ao vivo de POL/USD (Chainlink) + reservas e preço da pool SING/POL
 */
export async function fetchSingMarket(rpcUrl = RPC_URL) {
  const [resHex, roundHex] = await rpcBatch([
    { method: "eth_call", params: [{ to: CONTRACTS.singPolPair, data: SEL_GET_RESERVES }, "latest"] },
    { method: "eth_call", params: [{ to: CONTRACTS.polUsdFeed, data: SEL_LATEST_ROUND }, "latest"] }
  ], rpcUrl);

  // Todos os pares têm WPOL como token0
  const reservePol = weiToNum(decodeWord(resHex, 0), 18);
  const reserveSing = weiToNum(decodeWord(resHex, 1), 18);
  const polUsd = Number(decodeWord(roundHex, 1)) / 1e8;

  const singPricePol = reserveSing > 0 ? reservePol / reserveSing : 0;
  const singPriceUsd = singPricePol * polUsd;
  const tvlPol = reservePol * 2;
  const tvlUsd = tvlPol * polUsd;

  return { reservePol, reserveSing, polUsd, singPricePol, singPriceUsd, tvlPol, tvlUsd };
}

/**
 * Busca queima real de $SING pelos NFTs, supply atual e saldo trancado no Cofre (90%)
 */
export async function fetchBurnAndVaultStats(rpcUrl = RPC_URL) {
  const [totalSupplyHex, vaultBalHex, nftBurnedHex, vaultBurnedHex] = await rpcBatch([
    { method: "eth_call", params: [{ to: CONTRACTS.sing, data: SEL_TOTAL_SUPPLY }, "latest"] },
    { method: "eth_call", params: [{ to: CONTRACTS.sing, data: SEL_BALANCE_OF + padAddr(CONTRACTS.vault) }, "latest"] },
    { method: "eth_getStorageAt", params: [CONTRACTS.nft, "0x8", "latest"] },   // SignoZodiacNFT.totalSingBurned
    { method: "eth_getStorageAt", params: [CONTRACTS.vault, "0x6", "latest"] }  // SignoTreasuryVault.totalBurned
  ], rpcUrl);

  const initialSupply = 10_000_000_000;
  const currentSupply = weiToNum(BigInt(totalSupplyHex), 18);
  const lockedVault = weiToNum(BigInt(vaultBalHex), 18);
  const burnedByNft = weiToNum(BigInt(nftBurnedHex), 18);
  const burnedByVault = weiToNum(BigInt(vaultBurnedHex), 18);
  const totalBurnedOnChain = Math.max(0, initialSupply - currentSupply);

  return { initialSupply, currentSupply, lockedVault, burnedByNft, burnedByVault, totalBurnedOnChain };
}

/**
 * Busca ranking ao vivo da Batalha dos Signos & Elementos (1 única chamada batch RPC!)
 */
export async function fetchZodiacBattle(rpcUrl = RPC_URL) {
  const calls = [
    { method: "eth_call", params: [{ to: CONTRACTS.polUsdFeed, data: SEL_LATEST_ROUND }, "latest"] },
    ...PAIRS.map((p) => ({
      method: "eth_call",
      params: [{ to: p.pair, data: SEL_GET_RESERVES }, "latest"]
    }))
  ];
  const results = await rpcBatch(calls, rpcUrl);
  const polUsd = Number(decodeWord(results[0], 1)) / 1e8;

  const elements = { fire: 0, earth: 0, air: 0, water: 0 };
  const ranked = PAIRS.map((p, idx) => {
    const hex = results[idx + 1];
    const rPol = weiToNum(decodeWord(hex, 0), 18);
    const rTok = weiToNum(decodeWord(hex, 1), 18);
    const tvlPol = rPol * 2;
    elements[p.elem] += tvlPol;
    return { ...p, reservePol: rPol, reserveToken: rTok, tvlPol, tvlUsd: tvlPol * polUsd };
  });

  ranked.sort((a, b) => b.tvlPol - a.tvlPol);
  return { polUsd, ranked, elements };
}

/**
 * Escaneia novos blocos para detectar:
 * 1) Novos NFTs cunhados (ZodiacMinted — 50% burn de $SING!)
 * 2) Compras de $SING na pool SING/POL
 */
export async function scanOnChainEvents(lastBlock, minBuyPol = 10, rpcUrl = RPC_URL) {
  const latestHex = await rpcSingle("eth_blockNumber", [], rpcUrl);
  const latest = parseInt(latestHex, 16);

  // Primeira execução: posiciona no bloco atual para não spammar histórico antigo
  if (!lastBlock || lastBlock >= latest) {
    return { latestBlock: latest, nftMints: [], singBuys: [] };
  }

  // Limita janela para no máximo 250 blocos (~8 min na Polygon) por ciclo
  const from = Math.max(lastBlock + 1, latest - 250);
  const fromHex = "0x" + from.toString(16);
  const toHex = "0x" + latest.toString(16);

  const [nftLogs, swapLogs] = await rpcBatch([
    {
      method: "eth_getLogs",
      params: [{ address: CONTRACTS.nft, topics: [TOPIC_ZODIAC_MINTED], fromBlock: fromHex, toBlock: toHex }]
    },
    {
      method: "eth_getLogs",
      params: [{ address: CONTRACTS.singPolPair, topics: [TOPIC_UNIV2_SWAP], fromBlock: fromHex, toBlock: toHex }]
    }
  ], rpcUrl);

  const nftMints = (nftLogs || []).map((log) => ({
    txHash: log.transactionHash,
    buyer: "0x" + (log.topics[1] || "").slice(-40),
    id: Number(BigInt(log.topics[2] || "0x0")),
    qty: Number(decodeWord(log.data, 0)),
    singBurned: weiToNum(decodeWord(log.data, 1), 18),
    singTreasury: weiToNum(decodeWord(log.data, 2), 18)
  }));

  const singBuys = [];
  for (const log of (swapLogs || [])) {
    // WPOL = token0, SING = token1 -> Compra de SING: amount0In > 0 e amount1Out > 0
    const amount0In = weiToNum(decodeWord(log.data, 0), 18);
    const amount1Out = weiToNum(decodeWord(log.data, 3), 18);
    if (amount0In >= minBuyPol && amount1Out > 0) {
      singBuys.push({
        txHash: log.transactionHash,
        buyer: "0x" + (log.topics[2] || "").slice(-40),
        polSpent: amount0In,
        singBought: amount1Out
      });
    }
  }

  return { latestBlock: latest, nftMints, singBuys };
}
