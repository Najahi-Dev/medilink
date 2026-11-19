import React from 'react';
import { neutralTokens, primaryScale, spacingScale, typeScale } from '../../../data/foundations';
import { statusMeta, statusOrder } from '../../../data/status';
import { cn } from '../../../utils/cn';
import { StatusBadge } from '../../ui/StatusBadge';
import { DocSection } from '../DocSection';
import { Specimen } from '../Specimen';

export function FoundationsSection() {
  return (
    <DocSection
      id="foundations"
      title="Foundations"
      description="Colour, type, radius, elevation and spacing tokens. Every component on this page is built only from these values.">
      
      <Specimen title="Primary · Teal" description="600 is the brand and action colour (5.6:1 on white). 50–100 for selected and hover fills, 700+ for pressed and text on tint.">
        <div className="grid grid-cols-5 gap-3 sm:grid-cols-10">
          {primaryScale.map((c) =>
          <div key={c.name}>
              <div
              className={cn('h-14 rounded-lg', c.name === '600' && 'ring-2 ring-ink-900 ring-offset-2')}
              style={{ backgroundColor: c.hex }} />
            
              <p className="mt-2 text-xs font-semibold text-ink-900">{c.name}</p>
              <p className="text-[11px] uppercase tabular-nums text-ink-500">{c.hex}</p>
            </div>
          )}
        </div>
      </Specimen>

      <div className="grid gap-10 xl:grid-cols-2">
        <Specimen title="Neutrals & surfaces" description="Light grey canvas behind white cards keeps content blocks distinct without heavy borders.">
          <ul className="divide-y divide-line">
            {neutralTokens.map((t) =>
            <li key={t.name} className="flex items-center gap-4 py-2.5 first:pt-0 last:pb-0">
                <span className="h-9 w-9 shrink-0 rounded-lg border border-line" style={{ backgroundColor: t.hex }} aria-hidden />
                <span className="w-24 shrink-0 text-sm font-semibold text-ink-900">{t.name}</span>
                <span className="flex-1 text-sm text-ink-600">{t.usage}</span>
                <span className="hidden text-xs uppercase tabular-nums text-ink-500 sm:block">{t.hex}</span>
              </li>
            )}
          </ul>
        </Specimen>

        <Specimen title="Appointment status" description="Fixed mapping, used identically in tables, cards, calendars, charts and notifications. Always pair colour with the text label.">
          <ul className="divide-y divide-line">
            {statusOrder.map((s) =>
            <li key={s} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                <span className="w-28 shrink-0">
                  <StatusBadge status={s} />
                </span>
                <span className="flex-1 text-sm text-ink-600">{statusMeta[s].usage}</span>
              </li>
            )}
          </ul>
        </Specimen>
      </div>

      <Specimen title="Typography · Inter" description="Tabular numerals for times, prices and counts. Body text never below 14px; 12px only for captions and meta.">
        <ul className="divide-y divide-line">
          {typeScale.map((t) =>
          <li key={t.name} className="grid gap-1 py-4 first:pt-0 last:pb-0 md:grid-cols-[160px_1fr] md:items-baseline md:gap-6">
              <div>
                <p className="text-sm font-semibold text-ink-900">{t.name}</p>
                <p className="text-xs text-ink-500">{t.spec}</p>
              </div>
              <p className={cn('text-ink-900', t.className)}>{t.sample}</p>
            </li>
          )}
        </ul>
      </Specimen>

      <div className="grid gap-10 lg:grid-cols-3">
        <Specimen title="Radius">
          <div className="flex items-end gap-5">
            {[
            { label: '8px', sub: 'Controls', cls: 'rounded-lg' },
            { label: '12px', sub: 'Cards, modals', cls: 'rounded-card' },
            { label: 'Full', sub: 'Badges, avatars', cls: 'rounded-full' }].
            map((r) =>
            <div key={r.label} className="text-center">
                <div className={cn('h-16 w-16 border-2 border-primary-600 bg-primary-50', r.cls)} />
                <p className="mt-2 text-xs font-semibold text-ink-900">{r.label}</p>
                <p className="text-[11px] text-ink-500">{r.sub}</p>
              </div>
            )}
          </div>
        </Specimen>
        <Specimen title="Elevation">
          <div className="flex gap-5 rounded-lg bg-canvas p-4">
            <div className="flex-1">
              <div className="h-16 rounded-card border border-line bg-white shadow-card" />
              <p className="mt-2 text-xs font-semibold text-ink-900">Card</p>
              <p className="text-[11px] text-ink-500">Resting surfaces</p>
            </div>
            <div className="flex-1">
              <div className="h-16 rounded-card border border-line bg-white shadow-pop" />
              <p className="mt-2 text-xs font-semibold text-ink-900">Overlay</p>
              <p className="text-[11px] text-ink-500">Menus, modals, toasts</p>
            </div>
          </div>
        </Specimen>
        <Specimen title="Spacing · 4px base">
          <ul className="space-y-2">
            {spacingScale.map((s) =>
            <li key={s} className="flex items-center gap-3">
                <span className="w-8 text-right text-xs tabular-nums text-ink-500">{s}</span>
                <span className="h-2.5 rounded-sm bg-primary-300" style={{ width: s * 3 }} aria-hidden />
              </li>
            )}
          </ul>
          <p className="mt-4 text-xs text-ink-500">Minimum touch target 44 × 44px.</p>
        </Specimen>
      </div>
    </DocSection>);

}