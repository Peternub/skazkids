export function getTelegramRequest(
  token: string,
  method: "getMe" | "getUpdates" | "sendMessage",
  relayUrl = process.env.TELEGRAM_RELAY_URL
) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const relay = relayUrl?.trim();
  if (!relay) return { url: `https://api.telegram.org/bot${token}/${method}`, headers };

  const url = new URL(method, `${relay.replace(/\/+$/, "")}/`);
  if (url.protocol !== "https:") throw new Error("Для Telegram-шлюза требуется HTTPS");

  headers["X-Telegram-Bot-Token"] = token;
  return { url: url.toString(), headers };
}
