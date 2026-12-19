export const metadata = {
  title: "Отзывы о SkazKIDS",
  description: "Родители и семейный психолог делятся впечатлениями о чтении персональных сказок перед сном.",
  alternates: { canonical: "/reviews" }
};

const reviews = [
  {
    name: "Анна, мама сына 5 лет",
    text: "Сервис помогает мягко обсудить сложные темы без прямого давления. Особенно хорошо работает перед сном."
  },
  {
    name: "Игорь, папа дочери 7 лет",
    text: "Понравилось, что история действительно учитывает интересы ребенка, а не выглядит случайным текстом."
  },
  {
    name: "Мария, мама двоих детей",
    text: "Удобно, что истории сохраняются в библиотеке. Это уже похоже на настоящий семейный инструмент, а не на разовую игрушку."
  },
  {
    name: "Елена, семейный психолог",
    text: "Как формат мягкого разговора и вечернего ритуала решение выглядит очень перспективно."
  }
];

export default function ReviewsPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col px-4 py-6 sm:px-10 sm:py-10">
      <section
        className="rounded-lg border border-[var(--border-soft)] bg-[var(--surface-primary)] p-5 sm:p-10"
        style={{ boxShadow: "var(--glow-shadow)" }}
      >
        <p className="text-sm uppercase tracking-[0.24em] text-[var(--logo-text)]">
          Отзывы
        </p>
        <h1 className="mt-4 font-display text-3xl text-[var(--text-main)] sm:text-4xl">
          Как выглядит ценность продукта глазами родителей
        </h1>
      </section>

      <section className="mt-10 grid gap-6 md:grid-cols-2">
        {reviews.map((review) => (
          <article
            key={review.name}
            className="rounded-lg border border-[var(--border-soft)] bg-[var(--surface-card)] p-5 sm:p-8"
            style={{ boxShadow: "var(--glow-shadow)" }}
          >
            <p className="text-sm leading-7 text-[var(--text-soft)]">"{review.text}"</p>
            <p className="mt-6 text-sm font-medium text-[var(--logo-text)]">{review.name}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
