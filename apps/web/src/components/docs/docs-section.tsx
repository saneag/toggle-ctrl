import type { DocsSectionProps } from "./docs.types.js";

export function DocsSection({ id, title, children }: DocsSectionProps) {
  return (
    <section id={id} className="flex scroll-mt-8 flex-col gap-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
