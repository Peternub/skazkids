import { describe, expect, test } from "bun:test";
import { canCreateEpisode, canCreateSeries } from "./series-access";

describe("доступ к продолжению сериала", () => {
  const empty = { monthly: false, starter: false, usesPack: true, balance: 0 };
  test("блокирует нулевой баланс и старые сериалы без списания", () => {
    expect(canCreateEpisode(empty)).toBe(false);
    expect(canCreateEpisode({ ...empty, usesPack: false, balance: 1 })).toBe(false);
  });
  test("учитывает оплаченный пакет, подписку и привязанный пробный сериал", () => {
    expect(canCreateEpisode({ ...empty, balance: 1 })).toBe(true);
    expect(canCreateEpisode({ ...empty, monthly: true })).toBe(true);
    expect(canCreateEpisode({ ...empty, usesPack: false, starter: true })).toBe(true);
  });
});

describe("доступ к созданию сериала", () => {
  test("разрешает активную подписку", () => {
    expect(canCreateSeries({
      hasActiveSubscription: true,
      starterOfferStatus: "available"
    })).toBe(true);
  });

  test("разрешает оплаченное спецпредложение", () => {
    expect(canCreateSeries({
      hasActiveSubscription: false,
      starterOfferStatus: "ready"
    })).toBe(true);
  });

  test("отправляет к тарифам без оплаченного доступа", () => {
    expect(canCreateSeries({
      hasActiveSubscription: false,
      starterOfferStatus: "available"
    })).toBe(false);
    expect(canCreateSeries({
      hasActiveSubscription: false,
      starterOfferStatus: "pending"
    })).toBe(false);
    expect(canCreateSeries({
      hasActiveSubscription: false,
      starterOfferStatus: "used"
    })).toBe(false);
  });
});
