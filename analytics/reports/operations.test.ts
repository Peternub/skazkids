import { describe, expect, test } from "bun:test";
import type { Operation } from "../collectors/operations";
import { getScheduledReportEnd } from "../periods";
import { renderOperationsReport } from "./operations";

const timezone = "Europe/Moscow";
const period = { from: "2026-12-11T15:00:00Z", to: "2026-12-12T15:00:00Z" };
const generation = { failed: 2, cost_usd: "0.01", unknown_cost: 1 };

function event(kind: Operation["kind"], detail: string | null = null, amount: number | null = null): Operation {
  return { kind, happened_at: new Date("2026-12-12T11:30:00Z"), account: "#acct0001 · al…@example.com", detail, amount };
}

describe("ежедневный отчёт о работе сайта", () => {
  test("показывает действия и время по Москве, в выручку включает только подтверждённые платежи", () => {
    const [report] = renderOperationsReport(period, timezone, {
      operations: [
        event("registration"), event("story", "2"), event("subscription", "Премиум"),
        event("order", null, 39), event("paid_order", null, 39), event("payment", "Премиум", 888)
      ],
      generation
    });
    expect(report).toContain("Выручка по подтверждённым платежам · 888 ₽");
    expect(report).toContain("Подтверждённые платежи · 1");
    expect(report).toContain("Регистрации · 1");
    expect(report).toContain("Готовые сказки · 1");
    expect(report).toContain("14:30 · #acct0001 · al…@example.com · серия 2");
    expect(report).toContain("Генераций без оценки стоимости · 1");
  });

  test("разбивает длинный отчёт на сообщения и сохраняет все записи", () => {
    const operations = Array.from({ length: 250 }, (_, index) => event("story", String(index + 1)));
    const messages = renderOperationsReport(period, timezone, { operations, generation });
    expect(messages.length > 1).toBe(true);
    expect(messages.every((part) => part.length <= 3900)).toBe(true);
    expect(messages.join("\n").match(/· серия \d+/g)?.length).toBe(250);
  });

  test("сохраняет границу отчёта в 18:00 при задержанном запуске", () => {
    expect(getScheduledReportEnd(new Date("2026-12-12T15:05:00Z")).toISOString()).toBe("2026-12-12T15:00:00.000Z");
    expect(getScheduledReportEnd(new Date("2026-12-12T14:59:59Z")).toISOString()).toBe("2026-12-11T15:00:00.000Z");
  });
});
