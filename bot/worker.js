// Cloudflare Workers — Bot Guardião da SignoSwap (100% gratuito 24/7 via Webhook + Cron)
import { handleTelegramUpdate, runOnChainAnnouncer, tgCall } from "./core.js";

// Fallback em memória caso o KV opcional (GUARDIAN_KV) ainda não tenha sido criado
const memMap = new Map();

function createStore(env) {
  if (env.GUARDIAN_KV) {
    return {
      async get(key) {
        const raw = await env.GUARDIAN_KV.get(key);
        return raw ? JSON.parse(raw) : null;
      },
      async put(key, val, ttlSec) {
        const opts = ttlSec && ttlSec >= 60 ? { expirationTtl: ttlSec } : undefined;
        await env.GUARDIAN_KV.put(key, JSON.stringify(val), opts);
      }
    };
  }
  return {
    async get(key) {
      const entry = memMap.get(key);
      if (!entry) return null;
      if (entry.exp && Date.now() > entry.exp) {
        memMap.delete(key);
        return null;
      }
      return entry.val;
    },
    async put(key, val, ttlSec) {
      memMap.set(key, { val, exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 });
    }
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Healthcheck simples
    if (request.method === "GET" && url.pathname === "/") {
      return new Response("SignoSwap Guardian Bot — Online on Polygon PoS ✦", { status: 200 });
    }

    // Registra o webhook no Telegram em 1 clique: GET /setup-webhook?secret=SEU_WEBHOOK_SECRET
    if (request.method === "GET" && url.pathname === "/setup-webhook") {
      if (!env.WEBHOOK_SECRET || url.searchParams.get("secret") !== env.WEBHOOK_SECRET) {
        return new Response("Unauthorized", { status: 401 });
      }
      const webhookUrl = `${url.origin}/webhook`;
      const res = await tgCall(env.TELEGRAM_BOT_TOKEN, "setWebhook", {
        url: webhookUrl,
        secret_token: env.WEBHOOK_SECRET,
        allowed_updates: ["message", "callback_query", "chat_member"]
      });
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
      return new Response(JSON.stringify({ webhookUrl, telegram: res }, null, 2), {
        headers: { "content-type": "application/json" }
      });
    }

    // Endpoint oficial do Webhook do Telegram
    if (request.method === "POST" && url.pathname === "/webhook") {
      if (env.WEBHOOK_SECRET) {
        const hdr = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
        if (hdr !== env.WEBHOOK_SECRET) {
          return new Response("Forbidden", { status: 403 });
        }
      }
      const update = await request.json().catch(() => null);
      if (update) {
        const store = createStore(env);
        ctx.waitUntil(
          handleTelegramUpdate(update, env, store).catch((err) => console.error("Update error:", err))
        );
      }
      return new Response("OK", { status: 200 });
    }

    return new Response("Not Found", { status: 404 });
  },

  // Cron Trigger a cada 1 minuto: anuncia automaticamente novos NFTs (50% burn) e compras de $SING!
  async scheduled(_event, env, ctx) {
    const store = createStore(env);
    ctx.waitUntil(
      runOnChainAnnouncer(env, store).catch((err) => console.error("Announcer error:", err))
    );
  }
};
