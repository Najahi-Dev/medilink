import React from 'react';

interface DocSectionProps {
  id: string;
  title: string;
  description: string;
  children: React.ReactNode;
}

export function DocSection({ id, title, description, children }: DocSectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 border-t border-line py-14 first:border-t-0 first:pt-4">
      <h2 id={`${id}-title`} className="text-2xl font-semibold tracking-tight text-ink-900">
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-base text-ink-600">{description}</p>
      <div className="mt-8 space-y-10">{children}</div>
    </section>);

}