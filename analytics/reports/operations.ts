import type { collectOperations, Operation, OperationKind } from "../collectors/operations";
import type { AnalyticsPeriods } from "../types";

const rubles = new Intl.NumberFormat("ru-RU");
const dollars = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 6 });

function paginate(lines: string[]) {
  const messages: string[] = [];
  let page = "";
  for (const line of lines) {
    if (page.length + line.length + 1 > 3900) {
      messages.push(page);
      page = "📊 SkazKIDS · продолжение";
    }
    page = page ? `${page}\n${line}` : line;
  }
  if (page) messages.push(page);
  return messages;
}

function singleLine(value: string) {
  return value.replace(/[\u0000-\u0020\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]+/gu, " ").trim().slice(0, 320);
}

export function renderOperationsReport(
  period: AnalyticsPeriods["current"],
  timezone: string,
  data: Awaited<ReturnType<typeof collectOperations>>
) {
  const date = new Intl.DateTimeFormat("ru-RU", {
    timeZone: timezone, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit"
  });
  const time = new Intl.DateTimeFormat("ru-RU", {
    timeZone: timezone, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
  });
  const entries = Map.groupBy(data.operations, (event) => event.kind);
  const rows = (kind: OperationKind): Operation[] => entries.get(kind) ?? [];
  const rub = (amount: number) => `${rubles.format(amount)} ₽`;
  const revenue = rows("payment").reduce((total, entry) => total + (entry.amount ?? 0), 0);
  const periodLabel = `${date.format(new Date(period.from))} → ${date.format(new Date(period.to))}`;

  function section(title: string, kind: OperationKind, detail: (event: Operation) => string | null = (event) => event.detail) {
    const events = rows(kind);
    return ["", `${title} · ${events.length}`, ...events.map((event) => {
      const suffix = detail(event);
      return `• ${time.format(event.happened_at)} · ${singleLine(event.account)}${suffix ? ` · ${singleLine(suffix)}` : ""}`;
    })];
  }

  return paginate([
    "📊 SkazKIDS · ежедневный отчёт",
    `${periodLabel} (${timezone === "Europe/Moscow" ? "МСК" : timezone})`,
    "",
    `💰 Выручка по подтверждённым платежам · ${rub(revenue)}`,
    "Чистая прибыль: нет полных данных о комиссиях, возвратах, налогах и расходах.",
    `Неудачные попытки генерации · ${data.generation.failed}`,
    ...(data.generation.cost_usd === null ? [] : [
      `Известные расходы на генерации · ${dollars.format(Number(data.generation.cost_usd))} USD`
    ]),
    ...(data.generation.unknown_cost ? [`Генераций без оценки стоимости · ${data.generation.unknown_cost}`] : []),
    ...section("🧾 Подтверждённые платежи", "payment", (event) => `${event.detail} · ${rub(event.amount ?? 0)}`),
    ...section("⭐ Активированные подписки", "subscription"),
    ...section("🛒 Заявки на пробный сериал", "order"),
    ...section("🎟 Пробные сериалы с отметкой об оплате", "paid_order", (event) => rub(event.amount ?? 0)),
    ...section("👤 Регистрации", "registration"),
    ...section("🧸 Созданные профили детей", "child"),
    ...section("🎬 Созданные сериалы", "series"),
    ...section("📚 Готовые сказки", "story", (event) => event.detail ? `серия ${event.detail}` : null)
  ]);
}
