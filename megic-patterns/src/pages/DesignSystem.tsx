import React from 'react';
import { Link } from 'react-router-dom';
import { DocsNav } from '../components/docs/DocsNav';
import { AppShellSection } from '../components/docs/sections/AppShellSection';
import { ChartsSection } from '../components/docs/sections/ChartsSection';
import { DataSection } from '../components/docs/sections/DataSection';
import { FeedbackSection } from '../components/docs/sections/FeedbackSection';
import { FormsSection } from '../components/docs/sections/FormsSection';
import { FoundationsSection } from '../components/docs/sections/FoundationsSection';
import { NavigationSection } from '../components/docs/sections/NavigationSection';
import { SchedulingSection } from '../components/docs/sections/SchedulingSection';
import { Logo } from '../components/shell/Logo';

export function DesignSystem() {
  return (
    <div className="min-h-screen w-full bg-canvas">
      <header className="sticky top-0 z-40 border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:px-8">
          <Logo />
          <span className="h-6 w-px bg-line" aria-hidden />
          <p className="text-sm font-semibold text-ink-700">Design System</p>
          <p className="ml-auto hidden text-sm text-ink-500 sm:block">v1.0 · 9 Nov 2026</p>
          <Link to="/" className="rounded-md px-2 py-1.5 text-sm font-semibold text-primary-700 hover:bg-primary-50">
            View app screens
          </Link>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px] gap-10 px-4 sm:px-6 lg:px-8">
        <aside className="hidden w-52 shrink-0 lg:block">
          <div className="sticky top-16 py-10">
            <DocsNav variant="sidebar" />
          </div>
        </aside>

        <main className="min-w-0 flex-1 pb-24 pt-10">
          <div className="mb-10 max-w-3xl">
            <h1 className="text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">MediLink design system</h1>
            <p className="mt-3 text-base text-ink-600 sm:text-lg">
              Shared tokens and components for the patient app and the Doctor, Reception, Clinic Admin and Super Admin dashboards
              across Riverside, Northgate and Harbour Point.
            </p>
          </div>
          <div className="sticky top-16 z-30 -mx-4 mb-4 border-b border-line bg-canvas px-4 py-3 sm:-mx-6 sm:px-6 lg:hidden">
            <DocsNav variant="chips" />
          </div>

          <FoundationsSection />
          <AppShellSection />
          <NavigationSection />
          <FormsSection />
          <SchedulingSection />
          <DataSection />
          <ChartsSection />
          <FeedbackSection />
        </main>
      </div>
    </div>);

}