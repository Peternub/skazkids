export type MagicPlanTone = "standard" | "premium";
export type MagicPlanModel = "plus" | "premium";

export type MagicPlan = {
  billingPeriod: "month" | "once";
  code: string;
  name: string;
  priceMonthly: number;
  model: MagicPlanModel;
  subtitle: string;
  description: string;
  features: string[];
  tone: MagicPlanTone;
  highlight?: boolean;
  packageEpisodes?: number;
};

const existingPlans: MagicPlan[] = [
  {
    billingPeriod: "once",
    code: "starter-series-3",
    name: "Пробный сериал",
    priceMonthly: 39,
    model: "plus",
    subtitle: "Один раз",
    description: "Один персональный сериал из трёх связанных серий.",
    features: [
      "3 связанные серии",
      "Один профиль ребёнка",
      "Без подписки и продления"
    ],
    tone: "standard"
  },
  {
    billingPeriod: "month",
    code: "unlimited-plus",
    name: "Обычные серии",
    priceMonthly: 555,
    model: "plus",
    subtitle: "Без ограничений",
    description: "Создавайте сколько угодно серий с обычной моделью генерации.",
    features: [
      "Неограниченное количество серий",
      'Модель генерации "Plus"',
      "Все профили детей и сериалы в одном кабинете"
    ],
    tone: "standard"
  },
  {
    billingPeriod: "month",
    code: "unlimited-premium",
    name: "Премиум-серии",
    priceMonthly: 888,
    model: "premium",
    subtitle: "Максимальное качество",
    description: "Создавайте сколько угодно серий с премиальной моделью генерации.",
    features: [
      "Неограниченное количество премиум-серий",
      'Модель генерации "Premium"',
      "Более глубокий сюжет и проработка персонажей"
    ],
    tone: "premium",
    highlight: true
  }
];

const packagePrices = [
  [3, 43],
  [10, 131],
  [20, 224],
  [30, 280],
  [40, 368],
  [60, 536],
  [100, 840]
] as const;

const episodePackages = packagePrices.map(([count, price]): MagicPlan => {
  const name = count === 3 ? "3 серии" : `${count} серий`;
  return {
    billingPeriod: "once",
    code: `series-pack-${count}`,
    name,
    priceMonthly: price,
    model: "plus",
    subtitle: "Пакет серий",
    description: "Создавайте текстовые серии для любого детского профиля с общего баланса.",
    features: [`${name} на семейный баланс`, "Разовый платёж"],
    tone: count === 30 ? "premium" : "standard",
    packageEpisodes: count
  };
});

export const featuredPlans = [
  existingPlans[0],
  ...episodePackages.filter((plan) => plan.packageEpisodes === 10 || plan.packageEpisodes === 30),
];

export const additionalPlans = episodePackages.filter((plan) => !featuredPlans.includes(plan));

export function getMagicPlan(code: string) {
  return existingPlans.find((plan) => plan.code === code) ?? episodePackages.find((plan) => plan.code === code);
}

export function getCheckoutUrl(code: string) {
  return `/billing/checkout/${code}`;
}
