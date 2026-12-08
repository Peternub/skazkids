import { describe, expect, test } from "bun:test";
import {
  declineRussianName,
  StoryPseudonymizer,
  type NameForms,
  type PersonGender
} from "@/lib/ai/pseudonymization";
import { buildSeriesPrompt } from "@/lib/ai/story-prompt";

const cases: Array<[string, PersonGender, NameForms]> = [
  ["Миша", "male", { NOM: "Миша", GEN: "Миши", DAT: "Мише", ACC: "Мишу", INS: "Мишей", PREP: "Мише" }],
  ["Маша", "female", { NOM: "Маша", GEN: "Маши", DAT: "Маше", ACC: "Машу", INS: "Машей", PREP: "Маше" }],
  ["Саша", "male", { NOM: "Саша", GEN: "Саши", DAT: "Саше", ACC: "Сашу", INS: "Сашей", PREP: "Саше" }],
  ["Лёша", "male", { NOM: "Лёша", GEN: "Лёши", DAT: "Лёше", ACC: "Лёшу", INS: "Лёшей", PREP: "Лёше" }],
  ["Максим", "male", { NOM: "Максим", GEN: "Максима", DAT: "Максиму", ACC: "Максима", INS: "Максимом", PREP: "Максиме" }],
  ["Лев", "male", { NOM: "Лев", GEN: "Льва", DAT: "Льву", ACC: "Льва", INS: "Львом", PREP: "Льве" }],
  ["Пётр", "male", { NOM: "Пётр", GEN: "Петра", DAT: "Петру", ACC: "Петра", INS: "Петром", PREP: "Петре" }],
  ["Илья", "male", { NOM: "Илья", GEN: "Ильи", DAT: "Илье", ACC: "Илью", INS: "Ильёй", PREP: "Илье" }],
  ["Никита", "male", { NOM: "Никита", GEN: "Никиты", DAT: "Никите", ACC: "Никиту", INS: "Никитой", PREP: "Никите" }],
  ["Мария", "female", { NOM: "Мария", GEN: "Марии", DAT: "Марии", ACC: "Марию", INS: "Марией", PREP: "Марии" }],
  ["София", "female", { NOM: "София", GEN: "Софии", DAT: "Софии", ACC: "Софию", INS: "Софией", PREP: "Софии" }]
];

describe("склонение русских имён", () => {
  for (const [name, gender, expected] of cases) {
    test(`склоняет ${name} без замены формы имени`, () => {
      expect(declineRussianName(name, gender)).toEqual(expected);
    });
  }
});

describe("StoryPseudonymizer", () => {
  test("отправляет только маркеры полного и короткого имени и восстанавливает нужный падеж", () => {
    const pseudonymizer = new StoryPseudonymizer({
      "{{CHILD_NOM}}": "Пётр",
      "{{CHILD_GEN}}": "Пётра"
    });
    const hasFormalChildName = pseudonymizer.registerChildName("Пётр", "male");
    pseudonymizer.scan("Друг Илья играет с Петей. Друг Пётра ждёт его.");

    const situation = pseudonymizer.mask("Друг Илья играет с Петей. Друг Пётра ждёт его.");
    expect(situation).toBe("Друг {{PERSON_1_NOM}} играет с {{CHILD_INS}}. Друг {{CHILD_FORMAL_GEN}} ждёт его.");

    const prompt = buildSeriesPrompt({
      child: { name: "{{CHILD_NOM}}", age: 7, gender: "boy" },
      request: { childId: "removed", storyMode: "adventure", durationMinutes: 5, situation, setting: "стадион", goal: "закончить игру" },
      episodeNumber: 2,
      plannedEpisodes: 8,
      seriesMemory: { characters: [], facts: [], open_threads: [], episode_summaries: [] },
      hasFormalChildName
    });
    expect(prompt).toContain("Обычное имя главного героя — {{CHILD_NOM}}");
    expect(prompt).toContain("{{CHILD_FORMAL_GEN}}");
    expect(prompt).toContain("передач {{CHILD_DAT}}");
    pseudonymizer.assertSafeOutbound(prompt);

    const restored = new StoryPseudonymizer(pseudonymizer.toJSON());
    expect(restored.restore("Друг {{CHILD_FORMAL_GEN}} ждал у ворот. {{CHILD_NOM}} сделал несколько точных передач {{PERSON_1_NOM}}. Друг {{PERSON_1_NOM}} улыбнулся.")).toBe(
      "Друг Петра ждал у ворот. Петя сделал несколько точных передач Илье. Друг Илья улыбнулся."
    );
  });

  test("обновляет склонение имени Пётр в словаре уже существующего второстепенного героя", () => {
    const pseudonymizer = new StoryPseudonymizer({
      "{{PERSON_1_NOM}}": "Пётр",
      "{{PERSON_1_GEN}}": "Пётра"
    });

    expect(pseudonymizer.mask("Позови Петра или Пётра")).toBe("Позови {{PERSON_1_GEN}} или {{PERSON_1_GEN}}");
    expect(pseudonymizer.restore("Друг {{PERSON_1_GEN}} встретил {{PERSON_1_NOM}}.")).toBe("Друг Петра встретил Пётр.");
  });

  test("сохраняет разные имена, если короткая форма уже принадлежит другому персонажу", () => {
    const pseudonymizer = new StoryPseudonymizer();
    expect(pseudonymizer.registerChildName("Пётр", "male", ["Петя"])).toBe(false);
    pseudonymizer.scan("друг Петя");
    expect(pseudonymizer.mask("Пётр встретил Петю.")).toBe("{{CHILD_NOM}} встретил {{PERSON_1_ACC}}.");
  });

  test("маскирует и восстанавливает падежи ребёнка и друзей", () => {
    const pseudonymizer = new StoryPseudonymizer();
    pseudonymizer.registerChildName("Миша", "male");
    pseudonymizer.scan("подруга София ждала Мишу");

    const masked = pseudonymizer.mask(
      "Миша открыл дверь. Бабушка улыбнулась Мише. Подарок для Миши. Подруга София ждала Мишу."
    );

    expect(masked).toContain("{{CHILD_NOM}} открыл дверь");
    expect(masked).toContain("{{CHILD_DAT}}");
    expect(masked).toContain("{{CHILD_GEN}}");
    expect(masked).toContain("{{PERSON_1_NOM}}");
    expect(masked).not.toContain("Миша");
    expect(masked).not.toContain("София");
    expect(pseudonymizer.restore(masked)).toBe(
      "Миша открыл дверь. Бабушка улыбнулась Мише. Подарок для Миши. Подруга София ждала Мишу."
    );
  });

  test("не регистрирует падежную форму ребёнка как нового персонажа", () => {
    const pseudonymizer = new StoryPseudonymizer();
    pseudonymizer.registerChildName("Захар", "male");
    pseudonymizer.scan("Мама Ольга встретила Захара");

    expect(Object.keys(pseudonymizer.toJSON()).filter((key) => key.startsWith("{{PERSON_")).length).toBe(6);
  });

  test("маскирует память сериала и восстанавливает её только в Москве", () => {
    const pseudonymizer = new StoryPseudonymizer();
    pseudonymizer.registerChildName("Мария", "female");
    const memory = {
      characters: ["Мария — главная героиня"],
      facts: ["У Марии есть фонарь"],
      open_threads: ["Письмо для Марии"],
      episode_summaries: ["Мария нашла ключ"]
    };
    pseudonymizer.scanMemory(memory);
    const masked = pseudonymizer.maskMemory(memory);

    expect(JSON.stringify(masked)).not.toContain("Мария");
    expect(JSON.stringify(masked)).not.toContain("Марии");
    expect(pseudonymizer.restoreMemory(masked)).toEqual(memory);
  });

  test("блокирует прямые идентификаторы перед gateway", () => {
    const pseudonymizer = new StoryPseudonymizer();
    let errorMessage = "";
    try {
      pseudonymizer.assertSafeOutbound("Написать test@example.com");
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : String(error);
    }
    expect(errorMessage).toBe("PERSONAL_IDENTIFIER_DETECTED");
  });

  test("не принимает часть обычного слова за раскрытое имя", () => {
    const pseudonymizer = new StoryPseudonymizer();
    pseudonymizer.registerChildName("Лев", "male");

    pseudonymizer.assertSafeOutbound("Слева горел левый фонарь.");

    let errorMessage = "";
    try {
      pseudonymizer.assertSafeOutbound("Лев увидел фонарь.");
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : String(error);
    }

    expect(errorMessage).toBe("UNMASKED_PRIVATE_NAME_DETECTED");
  });

  test("не регистрирует служебную метку события как персонажа", () => {
    const pseudonymizer = new StoryPseudonymizer();

    pseudonymizer.scan("Событие от родителя: друзья открывают обсерваторию.");

    expect(Object.keys(pseudonymizer.toJSON())).toEqual([]);
  });

  test("удаляет ранее сохранённую группу системного слова из aliases", () => {
    const pseudonymizer = new StoryPseudonymizer({
      "{{PERSON_1_NOM}}": "Завтра",
      "{{PERSON_1_GEN}}": "Завтры",
      "{{PERSON_1_DAT}}": "Завтре",
      "{{PERSON_1_ACC}}": "Завтру",
      "{{PERSON_1_INS}}": "Завтрой",
      "{{PERSON_1_PREP}}": "Завтре"
    });

    expect(pseudonymizer.toJSON()).toEqual({});
  });
});
