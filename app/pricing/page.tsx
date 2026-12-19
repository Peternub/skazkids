import { PricingTabs } from "@/components/site/pricing-tabs";

export const metadata = {
  title: "Тарифы SkazKIDS — пакеты серий",
  description: "Сравните цены на пакеты сказок и выберите обычную или премиум-генерацию.",
  alternates: { canonical: "/pricing" }
};

export default function PricingPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-10">
      <h1 className="mb-8 text-center font-display text-4xl text-[var(--text-main)]">
        Тарифы SkazKIDS
      </h1>
      <PricingTabs />
    </main>
  );
}
