import { Client } from "pg";
import { getMagicPlan } from "../lib/config/pricing.ts";
import { getDatabaseConfig } from "../lib/db/config.ts";
import { getTelegramRequest } from "../lib/telegram/api.ts";

async function telegram(method, body) {
  const { url, headers } = getTelegramRequest(process.env.TELEGRAM_BOT_TOKEN.trim(), method);
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(7000)
  });
  if (!response.ok) throw new Error(`Telegram ответил кодом ${response.status}`);
  const payload = await response.json();
  if (!payload.ok) throw new Error("Telegram отклонил запрос");
  return payload.result;
}

function notificationText(event) {
  const date = new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "short", timeStyle: "short", timeZone: "Europe/Moscow"
  }).format(new Date(event.created_at));
  if (event.kind === "child_profile") {
    return `SkazKIDS · Создан профиль ребёнка\nВремя: ${date} МСК`;
  }
  const product = getMagicPlan(event.product_code)?.name ?? event.product_code;
  return `SkazKIDS · Подтверждена покупка\nПокупка: ${product}\nСумма: ${event.amount_rub} ₽\nВремя: ${date} МСК`;
}

const db = new Client({ ...getDatabaseConfig(), connectionTimeoutMillis: 5000 });
try {
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!process.env.TELEGRAM_BOT_TOKEN?.trim() || !chatId) throw new Error("Получатель Telegram не настроен");
  await db.connect();
  let botChecked = false;
  for (let count = 0; count < 10; count += 1) {
    await db.query("begin");
    const { rows: [event] } = await db.query(
      "select * from public.telegram_notifications order by id limit 1 for update skip locked"
    );
    if (!event) {
      await db.query("commit");
      break;
    }
    if (!botChecked) {
      const bot = await telegram("getMe", {});
      if (bot.username?.toLowerCase() !== "magicstory17bot") throw new Error("Настроен другой Telegram-бот");
      botChecked = true;
    }
    await telegram("sendMessage", { chat_id: chatId, text: notificationText(event) });
    await db.query("delete from public.telegram_notifications where id = $1", [event.id]);
    await db.query("commit");
  }
} catch (error) {
  console.error("Не удалось отправить уведомления SkazKIDS", error.cause?.code ?? error.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
