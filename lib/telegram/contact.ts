import "server-only";
import { getTelegramRequest } from "./api";

type ContactMessage = {
  name: string;
  contact: string;
  message: string;
};

export async function sendContactMessageToTelegram(data: ContactMessage) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

  if (!token || !chatId) {
    throw new Error("TELEGRAM_NOT_CONFIGURED");
  }

  const { url, headers } = getTelegramRequest(token, "sendMessage");
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      chat_id: chatId,
      text: [
        "Новое сообщение:",
        "",
        `Имя - ${data.name}`,
        `Контакт - ${data.contact}`,
        `Сообщение - "${data.message}"`,
        "",
        "С уважением SkazKIDS"
      ].join("\n"),
      disable_web_page_preview: true
    }),
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`TELEGRAM_REQUEST_FAILED_${response.status}`);
  }
}
