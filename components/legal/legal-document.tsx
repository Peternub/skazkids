import type { ReactNode } from "react";

type LegalDocumentProps = {
  title: string;
  intro?: ReactNode;
  sections: ReadonlyArray<{ title: string; paragraphs: readonly ReactNode[] }>;
};

export function LegalDocument({ title, intro, sections }: LegalDocumentProps) {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 sm:py-12">
      <article className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-primary)] p-5 text-[var(--text-soft)] sm:p-9">
        <h1 className="break-words font-display text-3xl leading-tight text-[var(--text-main)] sm:text-4xl">{title}</h1>
        {intro ? <p className="mt-4 leading-relaxed">{intro}</p> : null}
        {sections.map((section) => (
          <section key={section.title} className="mt-7 space-y-3">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">{section.title}</h2>
            {section.paragraphs.map((paragraph, index) => (
              <p key={index} className="leading-relaxed">{paragraph}</p>
            ))}
          </section>
        ))}
      </article>
    </main>
  );
}
