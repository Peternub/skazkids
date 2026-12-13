import { describe, expect, test } from "bun:test";
import { getConfirmationUrl, getYooKassaCheckoutConfig, getYooKassaConfig, isExpectedPayment, YooKassaClient, type YooKassaPayment } from "./yookassa";

const id = "ac000000-0000-4000-8000-000000000001";
const providerId = "ac000000-0000-4000-8000-000000000002";
const config = { shopId: "12345", key: "fake-demo-key", site: "https://skazkids.ru", test: true };
const payment: YooKassaPayment = {
  id: providerId,
  status: "succeeded", paid: true, test: true, captured_at: "2026-12-12T10:00:00Z",
  amount: { value: "39.00", currency: "RUB" }, recipient: { account_id: config.shopId }, metadata: { checkout_id: id }
};

describe("приём платежей ЮKassa", () => {
  test("проверяет сумму, режим и принадлежность платежа перед выдачей доступа", () => {
    const expected = { id, amount: 39, test: true, providerId };
    expect(isExpectedPayment(payment, config, expected)).toBe(true);
    expect(isExpectedPayment(payment, config, { ...expected, amount: 555 })).toBe(false);
    expect(isExpectedPayment(payment, config, { ...expected, test: false })).toBe(false);
    expect(isExpectedPayment({ ...payment, paid: false }, config, expected)).toBe(false);
    expect(isExpectedPayment({ ...payment, recipient: { account_id: "999" } }, config, expected)).toBe(false);
    expect(isExpectedPayment(payment, config, { ...expected, providerId: id })).toBe(false);
  });

  test("создаёт платёж с постоянным ключом идемпотентности и адресом возврата", async () => {
    const client = new YooKassaClient(config, async (url, init) => {
      expect(url).toBe("https://api.yookassa.ru/v3/payments");
      expect(new Headers(init?.headers).get("Idempotence-Key")).toBe(id);
      const body = JSON.parse(String(init?.body));
      expect(body.amount.value).toBe("555.00");
      expect(body.metadata.checkout_id).toBe(id);
      expect(body.confirmation.return_url).toBe(`https://skazkids.ru/billing/return/${id}`);
      return Response.json(payment);
    });
    await client.create({ id, name: "Обычные серии", rubles: 555, returnPath: `/billing/return/${id}` });
  });

  test("разрешает только ссылки оплаты ЮKassa", () => {
    expect(getConfirmationUrl({ ...payment, confirmation: { confirmation_url: "https://yoomoney.ru/pay" } })).toBe("https://yoomoney.ru/pay");
    expect(getConfirmationUrl({ ...payment, confirmation: { confirmation_url: "https://yoomoney.ru.example/pay" } })).toBe(null);
    expect(getYooKassaConfig({ YOOKASSA_SHOP_ID: "12345", YOOKASSA_SECRET_KEY: "key" })).toBe(null);
  });

  test("ограничение пробного запуска действует при создании платежа, сохраняя проверку уведомлений", () => {
    const env = {
      YOOKASSA_ENABLED: "true", YOOKASSA_MODE: "live", YOOKASSA_SHOP_ID: "12345",
      YOOKASSA_SECRET_KEY: "fake-demo-key", BETTER_AUTH_URL: "https://skazkids.ru",
      YOOKASSA_CHECKOUT_EMAIL: "owner@example.com"
    };
    expect(getYooKassaCheckoutConfig("OWNER@example.com", env)?.shopId).toBe("12345");
    expect(getYooKassaCheckoutConfig("customer@example.com", env)).toBe(null);
    expect(getYooKassaCheckoutConfig(null, env)).toBe(null);
    expect(getYooKassaConfig(env)?.shopId).toBe("12345");
    expect(getYooKassaCheckoutConfig("customer@example.com", { ...env, YOOKASSA_CHECKOUT_EMAIL: "" })?.shopId).toBe("12345");
  });

  test("передаёт согласие на сохранение способа и использует сохранённый способ при продлении", async () => {
    const sent: Record<string, unknown>[] = [];
    const client = new YooKassaClient(config, async (_url, init) => {
      sent.push(JSON.parse(String(init?.body)));
      return Response.json(payment);
    });
    const attempt = { id, name: "Обычные серии", rubles: 555, returnPath: `/billing/return/${id}` };
    await client.create(attempt);
    await client.create({ ...attempt, saveMethod: true });
    await client.create({ ...attempt, savedMethod: "method-from-yookassa" });
    expect(sent[0].save_payment_method === undefined).toBe(true);
    expect(sent[1].save_payment_method).toBe(true);
    expect(sent[2].payment_method_id).toBe("method-from-yookassa");
    expect(sent[2].confirmation === undefined).toBe(true);
  });
});
