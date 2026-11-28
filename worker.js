const TELEGRAM_API = "https://api.telegram.org";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return Response.json({ ok: true, service: "arome-telegram-worker" });
    }

    if (url.pathname === "/telegram" && request.method === "POST") {
      const suppliedSecret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
      if (!env.WEBHOOK_SECRET || suppliedSecret !== env.WEBHOOK_SECRET) {
        return new Response("Unauthorized", { status: 401 });
      }

      try {
        const update = await request.json();
        await handleTelegramUpdate(update, env);
        return new Response("OK");
      } catch (error) {
        console.error("Telegram update failed:", error);
        // Return 200 to avoid Telegram retry storms for an update we could not process.
        return new Response("OK");
      }
    }

    if (url.pathname === "/register" && request.method === "POST") {
      if (!env.SETUP_SECRET || !env.TELEGRAM_BOT_TOKEN || !env.WEBHOOK_SECRET) {
        return Response.json({ ok: false, error: "Cloudflare secrets are incomplete." }, { status: 500 });
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return Response.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
      }

      if (body.setupSecret !== env.SETUP_SECRET) {
        return Response.json({ ok: false, error: "Setup key is incorrect." }, { status: 401 });
      }

      const webhookUrl = `${url.origin}/telegram`;
      const result = await telegramRequest(env, "setWebhook", {
        url: webhookUrl,
        secret_token: env.WEBHOOK_SECRET,
        allowed_updates: ["message", "callback_query"],
        drop_pending_updates: true
      });

      if (!result.ok) {
        return Response.json({ ok: false, error: result.description || "Telegram rejected webhook setup." }, { status: 502 });
      }

      return Response.json({ ok: true, message: "Telegram webhook registered.", webhookUrl });
    }

    if (url.pathname === "/register" && request.method !== "POST") {
      return new Response("Use the setup page and submit the form.", { status: 405 });
    }

    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("Arôme is running.", { status: 200 });
  }
};

async function telegramRequest(env, method, payload) {
  const response = await fetch(`${TELEGRAM_API}/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  return await response.json();
}

async function sendMessage(env, chatId, text, replyMarkup) {
  const payload = { chat_id: chatId, text, disable_web_page_preview: true };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  return telegramRequest(env, "sendMessage", payload);
}

async function handleTelegramUpdate(update, env) {
  if (update.callback_query) {
    const query = update.callback_query;
    await telegramRequest(env, "answerCallbackQuery", { callback_query_id: query.id });
    const chatId = query.message?.chat?.id;
    if (!chatId) return;

    const parts = String(query.data || "").split(":");
    if (parts[0] === "mood" && parts[1]) {
      const mood = parts[1];
      const labels = {
        calm: "آرام و لطیف",
        fresh: "پرانرژی و شاداب",
        warm: "گرم و صمیمی",
        mysterious: "خاص و مرموز"
      };
      await sendMessage(env, chatId, `حال‌وهوای انتخابی: ${labels[mood] || "دلخواه"}\nحالا خانواده رایحه را انتخاب کن:`, {
        inline_keyboard: [
          [{ text: "گل‌دار", callback_data: `note:${mood}:floral` }, { text: "چوبی", callback_data: `note:${mood}:woody` }],
          [{ text: "مرکباتی", callback_data: `note:${mood}:citrus` }, { text: "گرم و ادویه‌ای", callback_data: `note:${mood}:spicy` }]
        ]
      });
      return;
    }

    if (parts[0] === "note" && parts[1] && parts[2]) {
      const moods = {
        calm: "آرام و لطیف", fresh: "پرانرژی و شاداب",
        warm: "گرم و صمیمی", mysterious: "خاص و مرموز"
      };
      const notes = {
        floral: "گل‌دار", woody: "چوبی",
        citrus: "مرکباتی", spicy: "گرم و ادویه‌ای"
      };
      const ideas = {
        floral: "یک ایده لطیف با محوریت گل‌ها و زمینه‌ای نرم",
        woody: "یک ایده عمیق با حس چوب و طبیعت",
        citrus: "یک ایده روشن و شاداب با حس مرکبات",
        spicy: "یک ایده گرم و ادویه‌ای با حال‌وهوایی دلنشین"
      };
      await sendMessage(
        env,
        chatId,
        `✨ ایده اولیه عطر تو\nحال‌وهوا: ${moods[parts[1]] || "انتخاب‌شده"}\nخانواده رایحه: ${notes[parts[2]] || "انتخاب‌شده"}\n\n${ideas[parts[2]] || "یک ترکیب متعادل"}.\n\nاین فقط پیشنهاد مفهومی است، نه فرمول واقعی عطر. برای شروع دوباره /start را بزن.`
      );
    }
    return;
  }

  const message = update.message;
  if (!message?.chat?.id) return;
  const chatId = message.chat.id;
  const text = (message.text || "").trim();

  if (text === "/start" || text === "/help") {
    await sendMessage(env, chatId,
      "به ربات Arôme خوش آمدی! ✨\nاینجا می‌توانی یک ایده اولیه برای عطر شخصی خودت بسازی.\n\nبرای شروع، حال‌وهوای عطرت را انتخاب کن:",
      {
        inline_keyboard: [
          [{ text: "آرام و لطیف", callback_data: "mood:calm" }, { text: "پرانرژی و شاداب", callback_data: "mood:fresh" }],
          [{ text: "گرم و صمیمی", callback_data: "mood:warm" }, { text: "خاص و مرموز", callback_data: "mood:mysterious" }]
        ]
      }
    );
    return;
  }

  await sendMessage(env, chatId, "برای ساخت ایده عطر، دستور /start را بزن و گزینه‌ها را انتخاب کن. 🌿");
}
