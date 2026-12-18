// Runner local Node.js (zero dependências externas!) para testar o Bot Guardião em 10 segundos.
// Uso:
//   1) Copie bot/.env.example para bot/.env e cole seu TELEGRAM_BOT_TOKEN
//   2) Rode: node bot/local-polling.js

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleTelegramUpdate, runOnChainAnnouncer, tgCall } from "./core.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, ".env");
const statePath = path.join(__dirname, ".bot-state.json");

// Carrega bot/.env sem precisar do pacote dotenv
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

const env = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || "",
  CHANNEL_ID: process.env.CHANNEL_ID || "",
  GROUP_ID: process.env.GROUP_ID || "",
  ADMIN_IDS: process.env.ADMIN_IDS || "",
  MIN_BUY_ALERT_POL: process.env.MIN_BUY_ALERT_POL || "10",
  RPC_URL: process.env.RPC_URL || undefined
};

if (!env.TELEGRAM_BOT_TOKEN) {
  console.error("❌ TELEGRAM_BOT_TOKEN não configurado! Crie bot/.env a partir de bot/.env.example.");
  process.exit(1);
}

// Persistência local simples em bot/.bot-state.json (gitignored)
let stateObj = {};
if (fs.existsSync(statePath)) {
  try {
    stateObj = JSON.parse(fs.readFileSync(statePath, "utf8"));
  } catch (_) {}
}

const store = {
  async get(key) {
    const entry = stateObj[key];
    if (!entry) return null;
    if (entry.exp && Date.now() > entry.exp) {
      delete stateObj[key];
      return null;
    }
    return entry.val;
  },
  async put(key, val, ttlSec) {
    stateObj[key] = { val, exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 };
    fs.writeFileSync(statePath, JSON.stringify(stateObj, null, 2), "utf8");
  }
};

async function start() {
  // Remove qualquer webhook antigo para usar long-polling local
  await tgCall(env.TELEGRAM_BOT_TOKEN, "deleteWebhook", { drop_pending_updates: false });
  const me = await tgCall(env.TELEGRAM_BOT_TOKEN, "getMe");
  if (!me.ok) {
    console.error("❌ Token inválido ou erro no Telegram:", me.description);
    process.exit(1);
  }
  console.log(`🛡️ Bot Guardião SignoSwap ONLINE como @${me.result.username}!`);

  // Registra menu de comandos oficial
  await tgCall(env.TELEGRAM_BOT_TOKEN, "setMyCommands", {
    commands: [
      { command: "preco", description: "Preço ao vivo do $SING e TVL na Polygon" },
      { command: "queima", description: "$SING queimados nos NFTs e Cofres (90%)" },
      { command: "signos", description: "Ranking ao vivo da Batalha dos Signos" },
      { command: "contratos", description: "Contratos oficiais verificados (19/19)" },
      { command: "convidar", description: "Gerar seu link pessoal de Embaixador" },
      { command: "topconvites", description: "Ranking de Embaixadores da SignoSwap" },
      { command: "ajuda", description: "Menu principal e links oficiais" }
    ]
  });

  // Loop do anunciador on-chain (a cada 60s) se CHANNEL_ID ou GROUP_ID estiverem preenchidos
  if (env.CHANNEL_ID || env.GROUP_ID) {
    console.log("📡 Anunciador on-chain (NFT Burn + Compras $SING) ATIVO a cada 60s.");
    setInterval(() => {
      runOnChainAnnouncer(env, store).catch((e) => console.error("Announcer error:", e.message));
    }, 60_000);
    runOnChainAnnouncer(env, store).catch((e) => console.error("Announcer init:", e.message));
  }

  // Long polling infinito do Telegram
  let offset = 0;
  while (true) {
    try {
      const res = await tgCall(env.TELEGRAM_BOT_TOKEN, "getUpdates", {
        offset,
        timeout: 25,
        allowed_updates: ["message", "callback_query", "chat_member"]
      });
      if (res.ok && Array.isArray(res.result)) {
        for (const upd of res.result) {
          offset = upd.update_id + 1;
          await handleTelegramUpdate(upd, env, store).catch((e) =>
            console.error("Update error:", e.message)
          );
        }
      }
    } catch (err) {
      console.error("Polling error:", err.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

start();
