import { describe, expect, test } from "bun:test";
import { getAuthReturnPath } from "@/lib/auth/return-path";
import { canCreateSeries } from "@/lib/billing/series-access";
import { additionalPlans, featuredPlans, getCheckoutUrl, getMagicPlan } from "./pricing";

describe("Пакеты серий", () => {
  test("главная витрина показывает пробный пакет и два согласованных варианта", () => {
    expect(featuredPlans.map(({ code, priceMonthly }) => [code, priceMonthly])).toEqual([
      ["starter-series-3", 39],
      ["series-pack-10", 131],
      ["series-pack-30", 280]
    ]);
    expect(additionalPlans.map(({ packageEpisodes, priceMonthly }) => [packageEpisodes, priceMonthly])).toEqual([
      [3, 43], [20, 224], [40, 368], [60, 536], [100, 840]
    ]);
  });

  test("пакет привязан к пути оформления, который используется после входа", () => {
    const code = "series-pack-30";
    expect(getMagicPlan(code)?.billingPeriod).toBe("once");
    expect(getAuthReturnPath(getCheckoutUrl(code))).toBe(getCheckoutUrl(code));
    expect(getAuthReturnPath(getCheckoutUrl("series-pack-99"))).toBe(undefined);
  });

  test("баланс пакета открывает создание серии и закрывает доступ после исчерпания", () => {
    const access = { hasActiveSubscription: false, starterOfferStatus: "used" } as const;
    expect(canCreateSeries({ ...access, episodePackBalance: 1 })).toBe(true);
    expect(canCreateSeries({ ...access, episodePackBalance: 0 })).toBe(false);
  });
});
