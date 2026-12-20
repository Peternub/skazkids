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
  retired?: boolean;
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

function episodePackage(code: string, count: number, price: number, model: MagicPlanModel): MagicPlan {
  const name = count === 3 ? "3 серии" : `${count} серий`;
  return {
    billingPeriod: "once",
    code,
    name,
    priceMonthly: price,
    model,
    subtitle: model === "premium" ? "Премиум-генерация" : "Пакет серий",
    description: model === "premium"
      ? "Серии с премиальной моделью генерации для любого профиля ребёнка."
      : "Создавайте текстовые серии для любого детского профиля с общего баланса.",
    features: [`${name} на семейный баланс`, "Разовый платёж"],
    tone: "standard",
    packageEpisodes: count
  };
}

const retiredPlans = [
  ...existingPlans.slice(1).map((plan) => ({ ...plan, retired: true })),
  ...packagePrices.map(([count, price]) => ({
    ...episodePackage(`series-pack-${count}`, count, price, "plus"),
    retired: true
  }))
];

export function getFeaturedPlans(model: MagicPlanModel) {
  const isPremium = model === "premium";
  const quality = isPremium ? "premium" : "standard";
  const plans = [
    existingPlans[0],
    episodePackage(`series-${quality}-10`, 10, isPremium ? 199 : 139, model),
    episodePackage(`series-${quality}-30`, 30, isPremium ? 399 : 299, model),
    {
      ...existingPlans[isPremium ? 2 : 1],
      code: `series-unlimited-${quality}`,
      name: "Безлимит",
      priceMonthly: isPremium ? 666 : 399,
      subtitle: isPremium ? "Премиум-генерация" : "На месяц",
      features: ["Неограниченное количество серий", isPremium ? "Премиальная модель генерации" : "Для всех профилей детей"],
      tone: "premium",
      highlight: false
    }
  ] satisfies MagicPlan[];
  return plans.map((plan): MagicPlan => {
    const modelName = plan.code === "starter-series-3" || isPremium ? "GPT-6.2 Sol" : "GPT-6.1 Terra";
    return { ...plan, description: plan.description + " Модель — " + modelName + "." };
  });
}

const offeredPlans = [...getFeaturedPlans("plus"), ...getFeaturedPlans("premium").slice(1)];

export function getMagicPlan(code: string) {
  return offeredPlans.find((plan) => plan.code === code) ?? retiredPlans.find((plan) => plan.code === code);
}

export function getCheckoutUrl(code: string) {
  return `/billing/checkout/${code}`;
}
