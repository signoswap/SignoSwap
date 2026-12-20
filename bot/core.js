// Núcleo do Bot Guardião da SignoSwap (Telegram Bot API + Polygon On-Chain)
// Compatível com Cloudflare Workers (Webhook + Cron) e Node.js 18+ (Long Polling)

import {
  ALLOWED_DOMAINS,
  CONTRACTS,
  EXPLORER_URL,
  GITHUB_URL,
  MODERATION,
  NFT_NAMES,
  SCAM_PATTERNS,
  SITE_URL,
  TELEGRAM_URL,
  TOXIC_PATTERNS,
  X_URL
} from "./config.js";
import {
  fetchBurnAndVaultStats,
  fetchSingMarket,
  fetchZodiacBattle,
  scanOnChainEvents
} from "./polygon.js";

// ---------- Utilitários ----------

export function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtPt(num, maxFrac = 2) {
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("pt-BR", { maximumFractionDigits: maxFrac });
}

function shortAddr(addr) {
  if (!addr || addr.length < 12) return addr || "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function userMention(user) {
  const name = escapeHtml(user.first_name || user.username || "Membro");
  return `<a href="tg://user?id=${user.id}">${name}</a>`;
}

function parseAdminIds(env) {
  return new Set(
    String(env.ADMIN_IDS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

// ---------- Cliente Telegram Bot API ----------

export async function tgCall(token, method, body = {}) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const json = await res.json().catch(() => ({ ok: false, description: "Invalid JSON" }));
  return json;
}

const MAIN_BUTTONS = {
  inline_keyboard: [
    [
      { text: "🌐 Abrir DEX & Farm", url: `${SITE_URL}/` },
      { text: "🎴 NFTs (50% Burn)", url: `${SITE_URL}/nfts.html` }
    ],
    [
      { text: "🛡️ Cofres & Contratos", url: `${SITE_URL}/sobre.html` },
      { text: "🔍 Pool SING/POL", url: `${EXPLORER_URL}/address/${CONTRACTS.singPolPair}` }
    ],
    [
      { text: "🌊 OpenSea", url: `https://opensea.io/assets/matic/${CONTRACTS.nft}/0` },
      { text: "💻 GitHub", url: GITHUB_URL }
    ],
    [
      { text: "🐦 X @SignoSwap", url: X_URL },
      { text: "✈️ Canal @SignoSwap", url: TELEGRAM_URL }
    ]
  ]
};

// ---------- Verificação de Admin ----------

async function isChatAdmin(token, chatId, userId, env) {
  if (!userId) return false;
  if (parseAdminIds(env).has(String(userId))) return true;
  const r = await tgCall(token, "getChatMember", { chat_id: chatId, user_id: userId });
  const status = r?.result?.status;
  return status === "creator" || status === "administrator";
}

// ---------- Detecção Anti-Spam / Anti-Scam / Anti-Hater ----------

function extractUrls(msg) {
  const urls = [];
  const text = msg.text || msg.caption || "";
  const entities = msg.entities || msg.caption_entities || [];

  for (const e of entities) {
    if (e.type === "text_link" && e.url) urls.push(e.url);
    else if (e.type === "url") urls.push(text.slice(e.offset, e.offset + e.length));
  }
  const regex = /(?:https?:\/\/|t\.me\/|www\.)[^\s<>()]+/gi;
  let m;
  while ((m = regex.exec(text)) !== null) urls.push(m[0]);
  return urls;
}

function isUrlAllowed(rawUrl) {
  const lower = String(rawUrl || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "");
  return ALLOWED_DOMAINS.some((dom) => lower === dom || lower.startsWith(dom + "/") || lower.startsWith(dom + "?"));
}

function inspectMessage(msg) {
  const text = msg.text || msg.caption || "";
  if (!text) return null;

  const urls = extractUrls(msg);
  for (const u of urls) {
    if (!isUrlAllowed(u)) {
      return { reason: "link externo não autorizado", code: "link" };
    }
  }
  for (const rx of SCAM_PATTERNS) {
    if (rx.test(text)) {
      return { reason: "conteúdo suspeito / spam promocional", code: "scam" };
    }
  }
  for (const rx of TOXIC_PATTERNS) {
    if (rx.test(text)) {
      return { reason: "linguagem ofensiva ou ataque (FUD/hater)", code: "toxic" };
    }
  }
  return null;
}

// ---------- Strikes & Anti-Flood ----------

async function checkFlood(store, chatId, userId) {
  const key = `flood:${chatId}:${userId}`;
  const now = Date.now();
  const prev = (await store.get(key)) || [];
  const recent = prev.filter((ts) => now - ts <= MODERATION.floodWindowMs);
  recent.push(now);
  await store.put(key, recent, 60);
  return recent.length >= MODERATION.floodMaxMsgs;
}

async function applyStrike(token, store, chatId, user, reason) {
  const key = `strikes:${chatId}:${user.id}`;
  const count = ((await store.get(key)) || 0) + 1;
  await store.put(key, count, 86400 * 30);

  // Contabiliza estatística global do guardião
  const stats = (await store.get("stats:guardian")) || { blocked: 0, verified: 0 };
  stats.blocked += 1;
  await store.put("stats:guardian", stats);

  if (count >= MODERATION.maxStrikes) {
    await tgCall(token, "banChatMember", { chat_id: chatId, user_id: user.id });
    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      parse_mode: "HTML",
      text: `🛡️ <b>Guardião SignoSwap</b>\n🚫 ${userMention(user)} foi <b>banido</b> após atingir <b>${count}/${MODERATION.maxStrikes} avisos</b> (${escapeHtml(reason)}).`
    });
    return;
  }

  if (count === 2) {
    const until = Math.floor(Date.now() / 1000) + MODERATION.muteMinutesStrike2 * 60;
    await tgCall(token, "restrictChatMember", {
      chat_id: chatId,
      user_id: user.id,
      until_date: until,
      permissions: { can_send_messages: false }
    });
    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      parse_mode: "HTML",
      text: `🛡️ <b>Guardião SignoSwap</b>\n🔇 ${userMention(user)}, mensagem removida (${escapeHtml(reason)}).\n⚠️ <b>Aviso 2/${MODERATION.maxStrikes}</b> — silenciado por <b>${MODERATION.muteMinutesStrike2} minutos</b>. O próximo aviso resulta em banimento.`
    });
    return;
  }

  await tgCall(token, "sendMessage", {
    chat_id: chatId,
    parse_mode: "HTML",
    text: `🛡️ <b>Guardião SignoSwap</b>\n⚠️ ${userMention(user)}, sua mensagem foi removida (${escapeHtml(reason)}).\nAviso <b>1/${MODERATION.maxStrikes}</b> — mantenha o respeito e use apenas links oficiais da SignoSwap.`
  });
}

// ---------- Comandos Públicos (On-Chain & Comunidade) ----------

async function replyWelcomeCard(token, chatId, replyTo) {
  const text =
    `✦ <b>Olá! Eu sou o Guardião da SignoSwap</b> 🛡️\n\n` +
    `A 1ª DEX 100% não custodial dos <b>12 Signos do Zodíaco + $SING</b> na Polygon Mainnet:\n` +
    `• 🔒 <b>90% do supply</b> (19,8 bi) travados em cofres auditáveis\n` +
    `• 🌾 <b>SignoFarm:</b> 1.000.000 $SING em 14 pools (0% taxa)\n` +
    `• 🎴 <b>Zodiac Guardians NFT:</b> 50% de $SING queimados em cada mint!\n\n` +
    `<b>📌 Comandos disponíveis:</b>\n` +
    `• /preco — Preço ao vivo do $SING e TVL na Polygon\n` +
    `• /queima — $SING queimados on-chain e saldo do Cofre\n` +
    `• /signos — Ranking ao vivo da Batalha dos Signos\n` +
    `• /contratos — Endereços oficiais verificados (19/19)\n` +
    `• /convidar — Crie seu link pessoal de Embaixador\n` +
    `• /topconvites — Ranking de quem mais trouxe membros`;

  await tgCall(token, "sendMessage", {
    chat_id: chatId,
    reply_to_message_id: replyTo,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    text,
    reply_markup: MAIN_BUTTONS
  });
}

async function handlePreco(token, chatId, replyTo, env) {
  try {
    const m = await fetchSingMarket(env.RPC_URL);
    const priceUsdStr = m.singPriceUsd < 0.01 ? m.singPriceUsd.toFixed(6) : m.singPriceUsd.toFixed(4);
    const text =
      `✦ <b>MERCADO $SING AO VIVO (POLYGON)</b> 📈\n\n` +
      `💎 <b>Preço $SING:</b> <code>${m.singPricePol.toFixed(6)} POL</code> (≈ <b>US$ ${priceUsdStr}</b>)\n` +
      `🟣 <b>POL/USD (Chainlink):</b> US$ ${m.polUsd.toFixed(4)}\n\n` +
      `💧 <b>Pool SING/POL (SignoSwap V2):</b>\n` +
      `• Reserva POL: <b>${fmtPt(m.reservePol, 2)} POL</b>\n` +
      `• Reserva SING: <b>${fmtPt(m.reserveSing, 0)} SING</b>\n` +
      `• TVL da Pool: <b>${fmtPt(m.tvlPol, 1)} POL</b> (≈ US$ ${fmtPt(m.tvlUsd, 2)})`;

    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      reply_to_message_id: replyTo,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      text,
      reply_markup: {
        inline_keyboard: [[
          { text: "🔄 Comprar $SING", url: `${SITE_URL}/` },
          { text: "🔍 Pool no Polygonscan", url: `${EXPLORER_URL}/address/${CONTRACTS.singPolPair}` }
        ]]
      }
    });
  } catch (err) {
    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      reply_to_message_id: replyTo,
      text: `⚠️ Não consegui consultar a Polygon agora (${err.message}). Tente novamente em alguns segundos.`
    });
  }
}

async function handleQueima(token, chatId, replyTo, env) {
  try {
    const b = await fetchBurnAndVaultStats(env.RPC_URL);
    const text =
      `🔥 <b>DEFLAÇÃO & COFRE $SING AO VIVO</b> 🔒\n\n` +
      `🔥 <b>Total queimado para sempre:</b> <b>${fmtPt(b.totalBurnedOnChain, 0)} SING</b>\n` +
      `🎴 <b>Queimado pelos NFTs (50% burn):</b> ${fmtPt(b.burnedByNft, 0)} SING\n` +
      `🏦 <b>Queimado pelo Cofre (semestral):</b> ${fmtPt(b.burnedByVault, 0)} SING\n\n` +
      `📊 <b>Supply Atual $SING:</b> <code>${fmtPt(b.currentSupply, 0)}</code>\n` +
      `🔒 <b>Trancado no SignoTreasuryVault:</b> <b>${fmtPt(b.lockedVault, 0)} SING</b> (90%)\n` +
      `🔒 <b>Trancado nos 12 Signos (MultiVault):</b> <b>10.800.000.000 tokens</b> (90%)\n\n` +
      `<i>Todo mint de NFT Guardião queima 50% dos $SING automaticamente via SING.burn()!</i>`;

    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      reply_to_message_id: replyTo,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      text,
      reply_markup: {
        inline_keyboard: [[
          { text: "🎴 Cunhar NFT (Queimar $SING)", url: `${SITE_URL}/nfts.html` },
          { text: "🛡️ Ver Cofres ao vivo", url: `${SITE_URL}/sobre.html` }
        ]]
      }
    });
  } catch (err) {
    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      reply_to_message_id: replyTo,
      text: `⚠️ Erro ao ler os cofres na Polygon (${err.message}).`
    });
  }
}

async function handleSignos(token, chatId, replyTo, env) {
  try {
    const { ranked, elements } = await fetchZodiacBattle(env.RPC_URL);
    const medals = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣"];
    const topLines = ranked.slice(0, 5).map((s, i) =>
      `${medals[i]} ${s.emoji} <b>${s.name} ($${s.symbol})</b> — ${fmtPt(s.tvlPol, 1)} POL (US$ ${fmtPt(s.tvlUsd, 2)})`
    );

    const elemArr = [
      { label: "🔥 Fogo", val: elements.fire },
      { label: "🌍 Terra", val: elements.earth },
      { label: "💨 Ar", val: elements.air },
      { label: "💧 Água", val: elements.water }
    ].sort((a, b) => b.val - a.val);

    const elemLines = elemArr.map((e, i) => `${i + 1}. ${e.label}: <b>${fmtPt(e.val, 1)} POL</b>`);

    const text =
      `🏆 <b>BATALHA DOS SIGNOS — AO VIVO NA POLYGON</b> ✦\n\n` +
      `<b>Top 5 Signos por Liquidez (TVL):</b>\n` +
      `${topLines.join("\n")}\n\n` +
      `<b>⚡ Batalha dos Elementos:</b>\n` +
      `${elemLines.join("\n")}\n\n` +
      `<i>Quer colocar seu signo no #1? Adicione liquidez ou faça swap na SignoSwap!</i>`;

    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      reply_to_message_id: replyTo,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      text,
      reply_markup: {
        inline_keyboard: [[
          { text: "🏆 Ver Ranking Completo", url: `${SITE_URL}/` },
          { text: "🎴 NFT do meu Signo", url: `${SITE_URL}/nfts.html` }
        ]]
      }
    });
  } catch (err) {
    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      reply_to_message_id: replyTo,
      text: `⚠️ Erro ao carregar a Batalha dos Signos (${err.message}).`
    });
  }
}

async function handleContratos(token, chatId, replyTo) {
  const text =
    `🛡️ <b>CONTRATOS OFICIAIS — SIGNOSWAP (POLYGON 137)</b>\n` +
    `<i>Todos os 20/20 contratos são 100% verificados no Sourcify!</i>\n\n` +
    `✦ <b>Token $SING:</b>\n<code>${CONTRACTS.sing}</code>\n` +
    `🌾 <b>SignoFarm (14 Pools):</b>\n<code>${CONTRACTS.farm}</code>\n` +
    `🔒 <b>SignoTreasuryVault (90% SING):</b>\n<code>${CONTRACTS.vault}</code>\n` +
    `🔒 <b>SignoMultiVault (90% 12 Signos):</b>\n<code>${CONTRACTS.multiVault}</code>\n` +
    `🎴 <b>SignoZodiacNFT (ERC-1155):</b>\n<code>${CONTRACTS.nft}</code>\n` +
    `🔐 <b>SignoLocker (Timelock LP):</b>\n<code>${CONTRACTS.locker}</code>\n` +
    `🔄 <b>Router V2:</b>\n<code>${CONTRACTS.router}</code>\n` +
    `🏭 <b>Factory V2:</b>\n<code>${CONTRACTS.factory}</code>\n\n` +
    `⚠️ <b>Nunca confie em contratos enviados no privado!</b>`;

  await tgCall(token, "sendMessage", {
    chat_id: chatId,
    reply_to_message_id: replyTo,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    text,
    reply_markup: {
      inline_keyboard: [[
        { text: "🔍 $SING no Polygonscan", url: `${EXPLORER_URL}/token/${CONTRACTS.sing}` },
        { text: "💻 GitHub Open Source", url: GITHUB_URL }
      ]]
    }
  });
}

// ---------- Sistema de Embaixadores (/convidar e /topconvites) ----------

async function handleConvidar(token, store, msg, env) {
  const chatId = msg.chat.id;
  const user = msg.from;
  const targetChatId = env.GROUP_ID || (msg.chat.type !== "private" ? String(chatId) : "");

  if (!targetChatId) {
    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      reply_to_message_id: msg.message_id,
      text: "ℹ️ Use o comando /convidar dentro do grupo oficial da comunidade SignoSwap!"
    });
    return;
  }

  const linkKey = `ref_link:${targetChatId}:${user.id}`;
  let savedLink = await store.get(linkKey);

  if (!savedLink) {
    const label = `ref:${user.id}:${(user.username || user.first_name || "user").slice(0, 18)}`;
    const res = await tgCall(token, "createChatInviteLink", {
      chat_id: targetChatId,
      name: label
    });
    if (!res.ok || !res.result?.invite_link) {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        reply_to_message_id: msg.message_id,
        text: "⚠️ O bot precisa de permissão de administrador ('Convidar usuários via link') no grupo para gerar links de embaixador."
      });
      return;
    }
    savedLink = res.result.invite_link;
    await store.put(linkKey, savedLink);
  }

  const board = (await store.get(`ref_board:${targetChatId}`)) || {};
  const myCount = board[String(user.id)]?.count || 0;

  await tgCall(token, "sendMessage", {
    chat_id: chatId,
    reply_to_message_id: msg.message_id,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    text:
      `🚀 <b>PROGRAMA EMBAIXADOR SIGNOSWAP</b> ✦\n\n` +
      `${userMention(user)}, aqui está o seu <b>link exclusivo de convite</b>:\n` +
      `👉 <code>${escapeHtml(savedLink)}</code>\n\n` +
      `👥 <b>Membros reais trazidos por você:</b> <b>${myCount}</b>\n\n` +
      `Compartilhe no X, WhatsApp ou com amigos apaixonados por cripto e signos — acompanhe sua posição em /topconvites!`
  });
}

async function handleTopConvites(token, store, msg, env) {
  const targetChatId = env.GROUP_ID || String(msg.chat.id);
  const board = (await store.get(`ref_board:${targetChatId}`)) || {};
  const list = Object.values(board).sort((a, b) => b.count - a.count).slice(0, 10);

  if (!list.length) {
    await tgCall(token, "sendMessage", {
      chat_id: msg.chat.id,
      reply_to_message_id: msg.message_id,
      parse_mode: "HTML",
      text: `🏆 <b>RANKING DE EMBAIXADORES SIGNOSWAP</b>\n\nAinda ninguém pontuou! Digite <b>/convidar</b> para pegar seu link exclusivo e sair na frente! 🚀`
    });
    return;
  }

  const medals = ["🥇", "🥈", "🥉"];
  const rows = list.map((it, i) => `${medals[i] || `${i + 1}.`} <b>${escapeHtml(it.name)}</b> — ${it.count} ${it.count === 1 ? "membro" : "membros"}`);
  await tgCall(token, "sendMessage", {
    chat_id: msg.chat.id,
    reply_to_message_id: msg.message_id,
    parse_mode: "HTML",
    text: `🏆 <b>TOP EMBAIXADORES SIGNOSWAP</b> 🚀\n\n${rows.join("\n")}\n\n<i>Use /convidar para gerar seu link pessoal!</i>`
  });
}

// ---------- Recepção VIP + Verificação Humana ----------

async function handleNewMember(token, store, chatId, newUser, addedBy, inviteLinkName) {
  if (!newUser) return;

  // Bloqueia bots invasores adicionados por não-admins
  if (newUser.is_bot) {
    if (addedBy && addedBy.id !== newUser.id) {
      await tgCall(token, "banChatMember", { chat_id: chatId, user_id: newUser.id });
    }
    return;
  }

  // Evita boas-vindas duplicadas quando o Telegram envia new_chat_members + chat_member juntos
  const dedupKey = `welcome_dedup:${chatId}:${newUser.id}`;
  if (await store.get(dedupKey)) return;
  await store.put(dedupKey, true, 120);

  // Atribuição de convite (/convidar) — conta apenas 1 vez por usuário único
  if (inviteLinkName && inviteLinkName.startsWith("ref:")) {
    const parts = inviteLinkName.split(":");
    const inviterId = parts[1];
    const inviterName = parts.slice(2).join(":") || "Embaixador";
    const countedKey = `ref_counted:${chatId}:${newUser.id}`;
    if (inviterId && inviterId !== String(newUser.id) && !(await store.get(countedKey))) {
      await store.put(countedKey, inviterId);
      const boardKey = `ref_board:${chatId}`;
      const board = (await store.get(boardKey)) || {};
      const cur = board[inviterId] || { name: inviterName, count: 0 };
      cur.count += 1;
      board[inviterId] = cur;
      await store.put(boardKey, board);
    }
  }

  // Restringe o novo membro até clicar em "Sou Humano" (trava bots de raid/spam!)
  await tgCall(token, "restrictChatMember", {
    chat_id: chatId,
    user_id: newUser.id,
    permissions: { can_send_messages: false }
  });

  const welcomeText =
    `✦ <b>Bem-vindo(a) à SignoSwap, ${userMention(newUser)}!</b> 🚀\n\n` +
    `Você entrou na comunidade oficial da DEX dos <b>12 Signos + $SING</b> na Polygon.\n` +
    `🛡️ Para proteger o grupo contra robôs de spam, clique no botão abaixo para liberar seu chat:`;

  await tgCall(token, "sendMessage", {
    chat_id: chatId,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    text: welcomeText,
    reply_markup: {
      inline_keyboard: [
        [{ text: "✦ Sou Humano — Liberar Chat", callback_data: `verify:${newUser.id}` }],
        [
          { text: "🌐 Abrir DEX", url: `${SITE_URL}/` },
          { text: "🎴 NFTs (50% Burn)", url: `${SITE_URL}/nfts.html` }
        ]
      ]
    }
  });
}

async function handleCallbackQuery(token, store, cq, env) {
  const data = cq.data || "";
  if (!data.startsWith("verify:")) return;

  const targetUserId = data.split(":")[1];
  const clickerId = String(cq.from.id);
  const chatId = cq.message?.chat?.id;
  if (!chatId) return;

  const isAdmin = await isChatAdmin(token, chatId, cq.from.id, env);
  if (clickerId !== targetUserId && !isAdmin) {
    await tgCall(token, "answerCallbackQuery", {
      callback_query_id: cq.id,
      text: "Esse botão pertence ao novo membro que acabou de entrar!",
      show_alert: true
    });
    return;
  }

  // Libera chat com segurança (sem permitir links de preview invasivos desnecessários)
  await tgCall(token, "restrictChatMember", {
    chat_id: chatId,
    user_id: Number(targetUserId),
    permissions: {
      can_send_messages: true,
      can_send_audios: true,
      can_send_documents: false,
      can_send_photos: true,
      can_send_videos: true,
      can_send_video_notes: true,
      can_send_voice_notes: true,
      can_send_polls: false,
      can_send_other_messages: true,
      can_add_web_page_previews: false
    }
  });

  const stats = (await store.get("stats:guardian")) || { blocked: 0, verified: 0 };
  stats.verified += 1;
  await store.put("stats:guardian", stats);

  await tgCall(token, "answerCallbackQuery", {
    callback_query_id: cq.id,
    text: "✅ Verificado! Bem-vindo(a) à SignoSwap!"
  });

  if (cq.message?.message_id) {
    await tgCall(token, "editMessageText", {
      chat_id: chatId,
      message_id: cq.message.message_id,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      text:
        `✅ <b>Acesso liberado para ${userMention(cq.from)}!</b> ✦\n` +
        `Digite <b>/preco</b>, <b>/queima</b>, <b>/signos</b> ou <b>/contratos</b> quando quiser consultar a Polygon ao vivo.`,
      reply_markup: {
        inline_keyboard: [[
          { text: "🌐 Abrir DEX", url: `${SITE_URL}/` },
          { text: "🎴 NFTs (50% Burn)", url: `${SITE_URL}/nfts.html` },
          { text: "🛡️ Cofres", url: `${SITE_URL}/sobre.html` }
        ]]
      }
    });
  }
}

// ---------- Comandos de Moderação (Somente Admins) ----------

async function handleAdminCommand(token, store, msg, cmd, argStr, env) {
  const chatId = msg.chat.id;
  if (!(await isChatAdmin(token, chatId, msg.from?.id, env))) {
    return; // Ignora silenciosamente se não for admin
  }

  if (cmd === "/status") {
    const stats = (await store.get("stats:guardian")) || { blocked: 0, verified: 0 };
    const lastBlock = (await store.get("polygon:lastBlock")) || "—";
    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      reply_to_message_id: msg.message_id,
      parse_mode: "HTML",
      text:
        `🛡️ <b>STATUS DO GUARDIÃO SIGNOSWAP</b>\n\n` +
        `✅ Online 24/7 na Polygon PoS\n` +
        `🚫 Spams/links/ataques bloqueados: <b>${stats.blocked}</b>\n` +
        `👤 Novos membros verificados: <b>${stats.verified}</b>\n` +
        `⛓️ Último bloco escaneado: <code>${lastBlock}</code>`
    });
    return;
  }

  const target = msg.reply_to_message?.from;
  if (!target) {
    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      reply_to_message_id: msg.message_id,
      text: `ℹ️ Responda (reply) à mensagem do usuário para usar ${cmd}.`
    });
    return;
  }

  if (cmd === "/avisar") {
    await applyStrike(token, store, chatId, target, argStr || "aviso da moderação");
  } else if (cmd === "/silenciar") {
    const mins = Math.max(1, Math.min(43200, parseInt(argStr, 10) || 60));
    const until = Math.floor(Date.now() / 1000) + mins * 60;
    await tgCall(token, "restrictChatMember", {
      chat_id: chatId,
      user_id: target.id,
      until_date: until,
      permissions: { can_send_messages: false }
    });
    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      parse_mode: "HTML",
      text: `🔇 ${userMention(target)} foi silenciado por <b>${mins} minutos</b> pela moderação.`
    });
  } else if (cmd === "/banir") {
    await tgCall(token, "banChatMember", { chat_id: chatId, user_id: target.id });
    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      parse_mode: "HTML",
      text: `🚫 ${userMention(target)} foi banido permanentemente pelo Guardião.`
    });
  } else if (cmd === "/liberar") {
    await store.put(`strikes:${chatId}:${target.id}`, 0, 60);
    await tgCall(token, "restrictChatMember", {
      chat_id: chatId,
      user_id: target.id,
      permissions: {
        can_send_messages: true,
        can_send_photos: true,
        can_send_videos: true,
        can_send_other_messages: true
      }
    });
    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      parse_mode: "HTML",
      text: `✅ ${userMention(target)} foi liberado e teve os avisos zerados.`
    });
  }
}

// ---------- Roteador Principal de Updates do Telegram ----------

export async function handleTelegramUpdate(update, env, store) {
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN ausente");

  // 1) Clique no botão "Sou Humano"
  if (update.callback_query) {
    await handleCallbackQuery(token, store, update.callback_query, env);
    return;
  }

  // 2) Entrada de membro com rastreamento de link de convite (/convidar)
  if (update.chat_member) {
    const cm = update.chat_member;
    const oldSt = cm.old_chat_member?.status;
    const newSt = cm.new_chat_member?.status;
    if ((oldSt === "left" || oldSt === "kicked") && newSt === "member") {
      await handleNewMember(
        token,
        store,
        cm.chat.id,
        cm.new_chat_member.user,
        cm.from,
        cm.invite_link?.name || ""
      );
    }
    return;
  }

  const msg = update.message;
  if (!msg) return;
  const chatId = msg.chat.id;
  const isGroup = msg.chat.type === "group" || msg.chat.type === "supergroup";

  // 3) Fallback para entrada de novos membros via message.new_chat_members
  if (Array.isArray(msg.new_chat_members) && msg.new_chat_members.length) {
    for (const member of msg.new_chat_members) {
      await handleNewMember(token, store, chatId, member, msg.from, "");
    }
    return;
  }

  // 4) Proteção automática no Grupo (ignora admins e mensagens oficiais postadas como o Canal/Grupo!)
  if (isGroup && msg.from && !msg.sender_chat) {
    const admin = await isChatAdmin(token, chatId, msg.from.id, env);
    if (!admin) {
      // Anti-flood
      if (await checkFlood(store, chatId, msg.from.id)) {
        await tgCall(token, "deleteMessage", { chat_id: chatId, message_id: msg.message_id });
        const until = Math.floor(Date.now() / 1000) + MODERATION.floodMuteMinutes * 60;
        await tgCall(token, "restrictChatMember", {
          chat_id: chatId,
          user_id: msg.from.id,
          until_date: until,
          permissions: { can_send_messages: false }
        });
        await tgCall(token, "sendMessage", {
          chat_id: chatId,
          parse_mode: "HTML",
          text: `🛡️ <b>Anti-Flood ativado:</b> ${userMention(msg.from)} foi silenciado por <b>${MODERATION.floodMuteMinutes} min</b> por excesso de mensagens seguidas.`
        });
        return;
      }

      // Anti-link / Anti-scam / Anti-hater
      const violation = inspectMessage(msg);
      if (violation) {
        await tgCall(token, "deleteMessage", { chat_id: chatId, message_id: msg.message_id });
        await applyStrike(token, store, chatId, msg.from, violation.reason);
        return;
      }
    }
  }

  // 5) Comandos (/preco, /queima, /signos, /contratos, /convidar, etc.)
  const rawText = (msg.text || "").trim();
  if (!rawText.startsWith("/")) return;

  const [firstToken, ...rest] = rawText.split(/\s+/);
  const cmd = firstToken.split("@")[0].toLowerCase();
  const argStr = rest.join(" ");

  if (cmd === "/start" || cmd === "/ajuda" || cmd === "/help" || cmd === "/links") {
    await replyWelcomeCard(token, chatId, msg.message_id);
  } else if (cmd === "/preco" || cmd === "/price") {
    await handlePreco(token, chatId, msg.message_id, env);
  } else if (cmd === "/queima" || cmd === "/burn") {
    await handleQueima(token, chatId, msg.message_id, env);
  } else if (cmd === "/signos" || cmd === "/batalha") {
    await handleSignos(token, chatId, msg.message_id, env);
  } else if (cmd === "/contratos" || cmd === "/contracts") {
    await handleContratos(token, chatId, msg.message_id);
  } else if (cmd === "/convidar" || cmd === "/invite") {
    await handleConvidar(token, store, msg, env);
  } else if (cmd === "/topconvites" || cmd === "/ranking") {
    await handleTopConvites(token, store, msg, env);
  } else if (["/avisar", "/silenciar", "/banir", "/liberar", "/status"].includes(cmd)) {
    await handleAdminCommand(token, store, msg, cmd, argStr, env);
  }
}

// ---------- Anunciador Ao Vivo On-Chain (Mints NFT + 50% Burn & Compras de $SING) ----------

export async function runOnChainAnnouncer(env, store) {
  const token = env.TELEGRAM_BOT_TOKEN;
  const targets = [env.CHANNEL_ID, env.GROUP_ID].filter(Boolean);
  if (!token || !targets.length) return { skipped: true };

  const lastBlock = await store.get("polygon:lastBlock");
  const minPol = Number(env.MIN_BUY_ALERT_POL || MODERATION.minBuyAlertPol);
  const { latestBlock, nftMints, singBuys } = await scanOnChainEvents(lastBlock, minPol, env.RPC_URL);
  await store.put("polygon:lastBlock", latestBlock);

  // Alerta 1: Novo NFT Guardião cunhado + 50% de $SING QUEIMADO!
  for (const m of nftMints) {
    const nftTitle = NFT_NAMES[m.id] || `Guardião #${m.id}`;
    const text =
      `🔥 <b>NOVO NFT CUNHADO & $SING QUEIMADO NA POLYGON!</b> 🎴\n\n` +
      `👑 <b>NFT:</b> ${escapeHtml(nftTitle)} (x${m.qty})\n` +
      `🔥 <b>Queimado para sempre:</b> <b>${fmtPt(m.singBurned, 0)} SING</b>\n` +
      `👛 <b>Colecionador:</b> <code>${shortAddr(m.buyer)}</code>\n\n` +
      `<i>A cada NFT cunhado, 50% dos $SING desaparecem do supply para sempre via SING.burn()!</i>`;

    for (const chatId of targets) {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        text,
        reply_markup: {
          inline_keyboard: [[
            { text: "🎴 Cunhar o meu NFT", url: `${SITE_URL}/nfts.html` },
            { text: "🌊 Ver no OpenSea", url: `https://opensea.io/assets/matic/${CONTRACTS.nft}/${m.id}` }
          ], [
            { text: "🔍 Ver Transação no Polygonscan", url: `${EXPLORER_URL}/tx/${m.txHash}` }
          ]]
        }
      });
    }
  }

  // Alerta 2: Nova compra de $SING na DEX!
  if (singBuys.length) {
    const mkt = await fetchSingMarket(env.RPC_URL).catch(() => null);
    for (const b of singBuys) {
      const usdSpent = mkt ? ` (≈ US$ ${fmtPt(b.polSpent * mkt.polUsd, 2)})` : "";
      const text =
        `🟢 <b>NOVA COMPRA DE $SING NA SIGNOSWAP!</b> 🚀\n\n` +
        `💰 <b>Comprou:</b> <b>${fmtPt(b.singBought, 0)} SING</b>\n` +
        `🟣 <b>Pagou:</b> <b>${fmtPt(b.polSpent, 2)} POL</b>${usdSpent}\n` +
        `👛 <b>Carteira:</b> <code>${shortAddr(b.buyer)}</code>` +
        (mkt ? `\n📈 <b>TVL Pool SING/POL:</b> ${fmtPt(mkt.tvlPol, 1)} POL` : "");

      for (const chatId of targets) {
        await tgCall(token, "sendMessage", {
          chat_id: chatId,
          parse_mode: "HTML",
          disable_web_page_preview: true,
          text,
          reply_markup: {
            inline_keyboard: [[
              { text: "🔄 Comprar $SING", url: `${SITE_URL}/` },
              { text: "🔍 Ver Tx (Polygonscan)", url: `${EXPLORER_URL}/tx/${b.txHash}` }
            ]]
          }
        });
      }
    }
  }

  return { latestBlock, nftMints: nftMints.length, singBuys: singBuys.length };
}
