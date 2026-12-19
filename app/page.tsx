import type { Metadata } from "next";
import { ContactForm } from "@/components/site/contact-form";
import { LandingImage } from "@/components/site/landing-image";
import { PricingTabs } from "@/components/site/pricing-tabs";

export const metadata: Metadata = {
  title: "Сказки на ночь, где ваш ребёнок — главный герой | SkazKIDS",
  description: "Создайте сказку с именем ребёнка и его любимыми героями. Каждый вечер продолжайте приключение одной кнопкой. Одна серия — около пяти минут чтения.",
  alternates: { canonical: "/" }
};

const heroArtwork = {
  desktop: "/landing/hero-desktop.optimized.webp",
  mobile: "/landing/hero-mobile.optimized.webp"
} as const;

const storyScenes = [
  {
    text: "Вы пришли с работы, а ребенка уже надо укладывать спать.",
    desktop: "/landing/story-1-desktop.optimized.webp",
    mobile: "/landing/story-1-mobile.optimized.webp"
  },
  {
    text: "Ребенок хочет историю, где он главный герой.",
    desktop: "/landing/story-2-desktop.optimized.webp",
    mobile: "/landing/story-2-mobile.optimized.webp"
  },
  {
    text: "И вы вспоминаете про SkazKIDS...",
    desktop: "/landing/story-3-desktop.optimized.webp",
    mobile: "/landing/story-3-mobile.optimized.webp"
  },
  {
    text: "И одной кнопкой создаете новую серию его личного сериала.",
    desktop: "/landing/story-4-desktop.optimized.webp",
    mobile: "/landing/story-4-mobile.optimized.webp"
  }
] as const;

const howSteps = [
  {
    title: "Создайте профиль",
    text: "Расскажите, сколько ребёнку лет, что он любит и кто ему особенно дорог."
  },
  {
    title: "Задайте мир",
    text: "Выберите героев, место действия и настроение будущего сериала."
  },
  {
    title: "Нажмите одну кнопку",
    text: "Каждый вечер сервис продолжит историю с учётом прошлых событий."
  },
  {
    title: "Читайте вместе",
    text: "Получите новую спокойную серию примерно на пять минут чтения."
  }
] as const;

const reviews = [
  {
    src: "/landing/review-1.optimized.webp",
    alt: "Отзыв о том, что после работы стало проще укладывать сына"
  },
  {
    src: "/landing/review-2.optimized.webp",
    alt: "Отзыв о персональных историях для дочери"
  },
  {
    src: "/landing/review-3.optimized.webp",
    alt: "Отзыв о живых текстах и вечернем ритуале"
  }
] as const;

export default function HomePage() {
  return (
    <main className="landing-page">
      <section className="landing-hero landing-band landing-band--black">
        <LandingArtwork variant="hero" {...heroArtwork} />
        <div className="landing-hero__content">
          <h1 className="landing-hero__title">
            <span>Skaz</span><strong>KIDS</strong>
          </h1>
          <p className="landing-hero__description">
            <span aria-hidden="true">—</span>
            сказки на ночь, где ваш ребёнок — главный герой. Каждый вечер продолжайте историю одной кнопкой
          </p>
        </div>
        <span className="landing-scroll-hint" aria-hidden="true">Листайте вниз</span>
      </section>

      {storyScenes.map((scene, index) => (
        <section
          key={scene.text}
          className={`landing-story landing-band ${index % 2 === 0 ? "landing-band--gray" : "landing-band--dark"}`}
        >
          <LandingArtwork variant={`scene-${index + 1}`} desktop={scene.desktop} mobile={scene.mobile} />
          <div className="landing-story__content">
            <span className="landing-story__number">0{index + 2}</span>
            <h2>{scene.text}</h2>
          </div>
        </section>
      ))}

      <section id="how" className="landing-section landing-band landing-band--gray landing-shared-background">
        <div className="landing-container">
          <SectionHeading eyebrow="Как это устроено" title="Как работает наш сервис" />

          <div className="how-flow">
            <svg className="how-flow__arrows" viewBox="0 0 1200 360" aria-hidden="true">
              <defs>
                <marker id="flow-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" />
                </marker>
              </defs>
              <path d="M250 126 C282 62 314 188 352 126" />
              <path d="M548 126 C580 190 612 58 650 126" />
              <path d="M846 126 C880 66 912 188 952 126" />
              <path className="how-flow__return" d="M1064 236 C1010 342 214 350 136 236" />
            </svg>

            <div className="how-flow__grid">
              {howSteps.map((step, index) => (
                <article key={step.title} className="how-card">
                  <div className={`how-card__visual how-card__visual--${index + 1}`}>
                    <LandingImage
                      src={`/landing/how-${index + 1}.optimized.webp`}
                      fallbackSrc={`/landing/how-${index + 1}.fallback.jpg`}
                      alt=""
                      width={480}
                      height={270}
                    />
                    <strong aria-hidden="true">0{index + 1}</strong>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                  <span className="how-card__mobile-arrow" aria-hidden="true">↝</span>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="pricing" className="landing-section landing-band landing-band--dark landing-shared-background">
        <div className="landing-container">
          <SectionHeading eyebrow="Тарифы" title="Выберите пакет серий" />
          <div className="landing-section__body">
            <PricingTabs />
          </div>
        </div>
      </section>

      <section id="reviews" className="landing-section landing-band landing-band--gray landing-shared-background">
        <div className="landing-container">
          <SectionHeading eyebrow="Отзывы" title="Вечера, которые стали проще" />
          <div className="landing-reviews">
            {reviews.map((review) => (
              <article key={review.src} className="landing-review">
                <LandingImage
                  src={review.src}
                  fallbackSrc={review.src.replace(".optimized.webp", ".fallback.jpg")}
                  alt={review.alt}
                  width={720}
                  height={720}
                />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="landing-section landing-band landing-band--dark landing-shared-background">
        <div className="landing-container landing-contact">
          <div className="landing-contact__copy">
            <p className="section-heading__eyebrow">Связаться</p>
            <h2>Есть вопрос?<br />Напишите нам.</h2>
            <p>Обсудим сервис, тарифы или любые детали работы SkazKIDS.</p>
          </div>
          <ContactForm />
        </div>
      </section>
    </main>
  );
}

function LandingArtwork({
  desktop,
  mobile,
  variant
}: {
  desktop: string;
  mobile: string;
  variant: string;
}) {
  const isHero = variant === "hero";

  return (
    <picture className={`landing-artwork landing-artwork--${variant}`} aria-hidden="true">
      <source media="(max-width: 767px)" srcSet={mobile} />
      <img
        className="landing-artwork__image"
        src={desktop}
        alt=""
        loading={isHero ? "eager" : "lazy"}
        fetchPriority={isHero ? "high" : "auto"}
        decoding="async"
      />
    </picture>
  );
}

function SectionHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="section-heading">
      <p className="section-heading__eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
    </div>
  );
}
