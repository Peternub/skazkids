import { describe, expect, test } from "bun:test";
import { getAuthReturnPath } from "@/lib/auth/return-path";
import { canCreateSeries } from "@/lib/billing/series-access";
import { getFeaturedPlans, getCheckoutUrl, getMagicPlan } from "./pricing";

describe("Пакеты серий", () => {
  test("витрина показывает четыре цены для каждого режима", () => {
    expect(getFeaturedPlans("plus").map(({ priceMonthly }) => priceMonthly)).toEqual([39, 139, 299, 399]);
    expect(getFeaturedPlans("premium").map(({ priceMonthly }) => priceMonthly)).toEqual([39, 199, 399, 666]);
    expect(getFeaturedPlans("premium").map(({ billingPeriod }) => billingPeriod)).toEqual(["once", "once", "once", "month"]);
    expect(getMagicPlan("series-pack-30")?.retired).toBe(true);
  });

  test("пакет привязан к пути оформления, который используется после входа", () => {
    const code = "series-premium-30";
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
