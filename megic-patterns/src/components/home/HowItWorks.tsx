import React from 'react';
import { howItWorksSteps } from '../../data/services';

export function HowItWorks() {
  return (
    <section className="bg-white py-16 lg:py-24" aria-labelledby="how-title">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 id="how-title" className="text-3xl font-semibold tracking-tight text-ink-900">
          How booking works
        </h2>
        <p className="mt-2 text-base text-ink-600">From search to a confirmed appointment in under a minute.</p>
        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
          {howItWorksSteps.map((step, i) =>
          <li key={step.title} className="relative">
              {i < howItWorksSteps.length - 1 && <span className="absolute left-14 right-0 top-5 hidden h-0.5 rounded-full bg-primary-100 md:block" aria-hidden />}
              <span className="relative grid h-10 w-10 place-items-center rounded-full bg-primary-600 text-base font-semibold text-white">{i + 1}</span>
              <h3 className="mt-5 text-lg font-semibold text-ink-900">{step.title}</h3>
              <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-ink-600">{step.body}</p>
            </li>
          )}
        </ol>
      </div>
    </section>);

}