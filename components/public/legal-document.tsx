import type React from "react";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";

type LegalSection = { title: string; body: string[] };

function sectionId(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function LegalDocument({
  eyebrow,
  title,
  intro,
  effectiveDate,
  sections,
  highlights,
  preface,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  effectiveDate: string;
  sections: LegalSection[];
  highlights?: string[];
  preface?: React.ReactNode;
}) {
  return (
    <main className="editorial-shell min-h-screen bg-background">
      <Navbar />
      <header className="border-b editorial-rule px-4 pb-14 pt-32 sm:px-6 lg:px-8 lg:pb-20 lg:pt-40">
        <div className="mx-auto max-w-7xl">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-sidebar-primary">{eyebrow}</p>
          <h1 className="mt-5 max-w-4xl font-display text-4xl font-semibold tracking-[-0.04em] text-foreground sm:text-6xl">{title}</h1>
          <p className="mt-6 max-w-3xl text-base leading-8 text-muted-foreground sm:text-lg">{intro}</p>
          <p className="mt-6 font-mono text-xs text-muted-foreground">Effective date: {effectiveDate}</p>
        </div>
      </header>

      {highlights?.length ? (
        <div className="border-b editorial-rule">
          <div className="mx-auto grid max-w-7xl divide-y editorial-rule px-4 sm:px-6 md:grid-cols-3 md:divide-x md:divide-y-0 lg:px-8">
            {highlights.map((item) => <p key={item} className="py-6 text-sm font-semibold leading-6 md:px-6 md:first:pl-0">{item}</p>)}
          </div>
        </div>
      ) : null}

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[240px_1fr] lg:px-8 lg:py-20">
        <aside className="hidden lg:block">
          <nav aria-label={`${eyebrow} contents`} className="sticky top-28 border-l editorial-rule pl-5">
            <p className="mb-4 font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">Contents</p>
            <div className="space-y-2">
              {sections.map((section) => <a key={section.title} href={`#${sectionId(section.title)}`} className="block text-xs leading-5 text-muted-foreground transition-colors duration-200 hover:text-foreground">{section.title}</a>)}
            </div>
          </nav>
        </aside>
        <article className="min-w-0 max-w-3xl">
          {preface}
          <div className="divide-y editorial-rule border-y editorial-rule">
            {sections.map((section) => (
              <section key={section.title} id={sectionId(section.title)} className="scroll-mt-28 py-8 sm:py-10">
                <h2 className="font-display text-xl font-semibold tracking-[-0.025em] text-foreground sm:text-2xl">{section.title}</h2>
                <div className="mt-4 space-y-4 text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
                  {section.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                </div>
              </section>
            ))}
          </div>
        </article>
      </div>
      <Footer />
    </main>
  );
}
