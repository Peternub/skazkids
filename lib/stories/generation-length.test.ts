import { expect, test } from "bun:test";
import { finaleMinimumWords, isShortFinale } from "./generation-length";

test("отклоняет короткий финал пробного сериала", () => {
  expect(isShortFinale("И все отправились домой.", 3, 3)).toBe(true);
  expect(isShortFinale("И все отправились домой.", 2, 3)).toBe(false);
});

test("считает русские слова с дефисом одним словом и игнорирует знаки препинания", () => {
  const text = "Кто-то вышел!\n\n".repeat(finaleMinimumWords / 2 - 1);
  expect(isShortFinale(`${text}Пора! …`, 8, 8)).toBe(true);
  expect(isShortFinale(`${text}Пора домой!`, 8, 8)).toBe(false);
});
