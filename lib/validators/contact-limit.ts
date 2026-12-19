const interval = 10 * 60 * 1000;
const attempts = new Map<string, number[]>();

export function allowContactRequest(ip: string, now = Date.now()) {
  const recent = (attempts.get(ip) ?? []).filter(time => time > now - interval);
  if (recent.length >= 3) return false;

  // Записи упорядочены по времени последней отправки.
  attempts.delete(ip);
  for (const [key, times] of attempts) {
    if (times[times.length - 1] > now - interval && attempts.size < 10000) break;
    attempts.delete(key);
  }
  attempts.set(ip, [...recent, now]);
  return true;
}
