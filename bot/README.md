# 🛡️ Bot Guardião da SignoSwap (`@SignoSwapGuardiaoBot`)

Bot oficial de **recepção VIP, verificação anti-raid, escudo anti-spam/anti-golpe/anti-hater, programa de Embaixadores e dados ao vivo da Polygon** — zero dependências externas, pronto para rodar **100% grátis 24/7 no Cloudflare Workers** ou localmente via Node.js!

---

## ✨ O que o Bot Guardião faz

| Recurso | Descrição |
|---|---|
| 🤝 **Recepção VIP + Verificação Humana** | Restringe novos membros até clicarem em **`✦ Sou Humano`** (trava bots de raid/spam na porta) e expulsa bots invasores. |
| 🛡️ **Anti-Link, Anti-Golpe & Anti-Hater** | Apaga links externos não autorizados, spam de *"DM for listing"*, golpes de seed phrase e ataques com sistema de **3 avisos** (1º aviso, 2º mute 1h, 3º ban). |
| ⚡ **Anti-Flood** | Silencia automaticamente por 15 min quem disparar 5+ mensagens em 8 segundos. |
| 🚀 **Trazer Novos Membros (`/convidar`)** | Gera um link de convite pessoal para cada membro e monta o ranking `/topconvites` de Embaixadores reais! |
| 📈 **Comandos Polygon ao Vivo** | `/preco` (`$SING` + Chainlink POL/USD), `/queima` (NFT 50% burn + Cofre 90%), `/signos` (Batalha dos Signos & Elementos) e `/contratos` (19/19 verificados). |
| 🔥 **Anunciador On-Chain Automático** | A cada 1 minuto monitora a Polygon e anuncia no Canal cada **novo NFT cunhado (50% burn)** e **compras de `$SING` ≥ 10 POL**! |
| 👮 **Moderação Admin** | `/avisar`, `/silenciar [min]`, `/banir`, `/liberar` (respondendo à mensagem) e `/status`. |

---

## 🚀 Passo 1 — Criar o Bot no Telegram (30 segundos)

1. Abra o **`@BotFather`** no Telegram e envie `/newbot`.
2. Nome: **`SignoSwap Guardião`**
3. Username: **`SignoSwapGuardiaoBot`** (precisa terminar com `Bot`).
4. Copie o **Token** gerado.
5. **Importante (Group Privacy):** ainda no `@BotFather`, envie `/mybots` → clique no seu bot → **Bot Settings → Group Privacy → Turn OFF** (assim o bot consegue ler mensagens do grupo para bloquear spam e links!).
6. Adicione o bot como **Administrador** no seu **Canal** (permissão *Publicar mensagens*) e no **Grupo de Discussão** (permissões *Apagar mensagens*, *Banir usuários*, *Convidar usuários via link*).

---

## 🧪 Passo 2A — Testar na hora no seu PC (Node.js)

```powershell
Copy-Item bot\.env.example bot\.env
# Edite bot\.env e cole seu TELEGRAM_BOT_TOKEN (e CHANNEL_ID / GROUP_ID)
node bot/local-polling.js
```

---

## ☁️ Passo 2B — Colocar Online 24/7 GRÁTIS no Cloudflare Workers

O plano gratuito do **Cloudflare Workers** oferece **100.000 requisições/dia grátis** (sem precisar deixar o PC ligado!).

1. Crie sua conta gratuita em https://dash.cloudflare.com/sign-up/workers.
2. No terminal (pasta `bot/`):
   ```powershell
   cd bot
   npx wrangler login
   npx wrangler kv namespace create GUARDIAN_KV
   ```
   *(Cole o `id` gerado no `bot/wrangler.toml`, descomentando as 3 linhas de `[[kv_namespaces]]`.)*
3. Salve os segredos (nunca vão para o GitHub):
   ```powershell
   npx wrangler secret put TELEGRAM_BOT_TOKEN
   npx wrangler secret put WEBHOOK_SECRET
   npx wrangler secret put CHANNEL_ID
   npx wrangler secret put GROUP_ID
   ```
   *(Para `WEBHOOK_SECRET`, invente qualquer senha forte alfanumérica, ex.: `SignoGuard2026Seguro`.)*
4. Faça o deploy:
   ```powershell
   npx wrangler deploy
   ```
5. Ative o Webhook abrindo no navegador (1 única vez):
   ```text
   https://signoswap-guardian-bot.<seu-subdominio>.workers.dev/setup-webhook?secret=SEU_WEBHOOK_SECRET
   ```

Pronto! Seu **Bot Guardião** já está online **24/7 na nuvem de graça**, recepcionando novos membros, travando spam/haters e anunciando cada queima de `$SING` direto na Polygon! 🛡️🔥✦
