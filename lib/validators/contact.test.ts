import { describe, expect, test } from "bun:test";
import { contactSchema } from "./contact";
import { allowContactRequest } from "./contact-limit";

const request = { contact: "user@example.org", message: "Помогите войти", website: "" };

describe("Защита формы обратной связи", () => {
  test("принимает почту, телефон и Telegram без обязательного имени", () => {
    for (const contact of [request.contact, "+7 (999) 123-45-67", "@parent_1", "https://t.me/parent_1"]) {
      expect(contactSchema.safeParse({ ...request, contact }).success).toBe(true);
    }
  });

  test("отклоняет отсутствующий и неверный контакт", () => {
    for (const contact of [null, undefined, "", "   ", "hello", "123", "https://spam.example"]) {
      expect(contactSchema.safeParse({ ...request, contact, message: "Hello" }).success).toBe(false);
    }
  });

  test("отклоняет пустые и слишком длинные сообщения", () => {
    for (const message of [null, "   ", "я".repeat(3001)]) {
      expect(contactSchema.safeParse({ ...request, message }).success).toBe(false);
    }
  });

  test("проверяет наличие и пустоту скрытого поля", () => {
    for (const website of [null, undefined, "https://spam.example"]) {
      expect(contactSchema.safeParse({ ...request, website }).success).toBe(false);
    }
  });

  test("ограничивает каждый адрес тремя отправками за последние десять минут", () => {
    for (const time of [0, 1000, 2000]) expect(allowContactRequest("a", time)).toBe(true);
    expect(allowContactRequest("a", 599999)).toBe(false);
    expect(allowContactRequest("b", 599999)).toBe(true);
    expect(allowContactRequest("a", 600000)).toBe(true);
    expect(allowContactRequest("a", 600001)).toBe(false);
  });
});
