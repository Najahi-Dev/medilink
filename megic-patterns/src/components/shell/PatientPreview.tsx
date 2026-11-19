import React, { useState } from 'react';
import { CalendarIcon, CalendarPlusIcon, ChevronRightIcon, MapPinIcon } from 'lucide-react';
import { patientAppointments } from '../../data/appointments';
import { Avatar, initialsOf } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/StatusBadge';
import { BottomTabBar } from './BottomTabBar';
import { TopNavbar } from './TopNavbar';

export function PatientPreview() {
  const [tab, setTab] = useState('Home');
  const [desktopTab, setDesktopTab] = useState('Home');
  const next = patientAppointments[0];
  const recent = patientAppointments.slice(2, 5);

  return (
    <div className="space-y-8">
      <div>
        <p className="mb-3 text-sm font-semibold text-ink-900">Desktop · 768px and up</p>
        <div className="overflow-hidden rounded-card border border-line shadow-card">
          <TopNavbar role="patient" activeItem={desktopTab} onNavigate={setDesktopTab} />
          <div className="bg-canvas px-5 py-6 text-sm text-ink-500">Tabs move into the top bar; content is centred at a 1120px max width.</div>
        </div>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[380px_1fr]">
        <div>
          <p className="mb-3 text-sm font-semibold text-ink-900">Mobile · 390px</p>
          <div className="mx-auto w-full max-w-[380px] rounded-[2.25rem] bg-ink-900 p-2.5 shadow-pop">
            <div className="relative flex h-[700px] flex-col overflow-hidden rounded-[1.75rem] bg-canvas">
              <TopNavbar role="patient" compact />
              <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5">
                <div>
                  <p className="text-sm text-ink-500">Monday, 9 November</p>
                  <h3 className="text-2xl font-semibold text-ink-900">Good morning, Hannah</h3>
                </div>

                <section className="rounded-card border border-line bg-white p-4 shadow-card" aria-label="Next appointment">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-ink-600">Next appointment</p>
                    <StatusBadge status={next.status} />
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <Avatar initials={initialsOf(next.doctor)} size="lg" />
                    <div>
                      <p className="text-base font-semibold text-ink-900">{next.doctor}</p>
                      <p className="text-sm text-ink-600">
                        {next.service} · {next.specialty}
                      </p>
                    </div>
                  </div>
                  <dl className="mt-4 space-y-2 text-sm">
                    <div className="flex items-center gap-2.5 text-ink-800">
                      <CalendarIcon className="h-4 w-4 text-primary-600" aria-hidden />
                      <dt className="sr-only">When</dt>
                      <dd className="font-semibold">Wed, 11 Nov · {next.time}</dd>
                    </div>
                    <div className="flex items-center gap-2.5 text-ink-700">
                      <MapPinIcon className="h-4 w-4 text-primary-600" aria-hidden />
                      <dt className="sr-only">Where</dt>
                      <dd>MediLink Riverside, 14 Riverside Ave</dd>
                    </div>
                  </dl>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Button variant="outline">Reschedule</Button>
                    <Button variant="secondary">Directions</Button>
                  </div>
                </section>

                <Button size="lg" fullWidth leftIcon={<CalendarPlusIcon />}>
                  Book an appointment
                </Button>

                <section aria-label="Recent visits">
                  <h4 className="mb-2 text-sm font-semibold text-ink-900">Recent visits</h4>
                  <ul className="divide-y divide-line rounded-card border border-line bg-white">
                    {recent.map((a) =>
                    <li key={a.id}>
                        <button type="button" className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-canvas">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-ink-900">{a.service}</p>
                            <p className="truncate text-xs text-ink-500">
                              {a.doctor} · {a.date.replace(' 2026', '')}
                            </p>
                          </div>
                          <StatusBadge status={a.status} />
                          <ChevronRightIcon className="h-4 w-4 shrink-0 text-ink-400" aria-hidden />
                        </button>
                      </li>
                    )}
                  </ul>
                </section>
              </div>
              <BottomTabBar active={tab} onChange={setTab} />
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:pt-8">
          <h4 className="text-base font-semibold text-ink-900">Patient layout rules</h4>
          <dl className="divide-y divide-line rounded-card border border-line bg-white text-sm shadow-card">
            {[
            ['Bottom tab bar', 'Five destinations, 60px tall targets, icon + label always visible. Badge shows upcoming appointments.'],
            ['Primary action', 'One full-width "Book an appointment" button (48px) per screen, never more.'],
            ['Next appointment first', 'The closest confirmed or pending visit leads the home screen with its status badge.'],
            ['Top bar', 'Logo, notification bell with unread count, and avatar menu (Profile, Logout).'],
            ['Desktop', 'From 768px the tab bar is removed and the same five items sit in the top navbar.']].
            map(([term, detail]) =>
            <div key={term} className="grid gap-1 px-5 py-4 sm:grid-cols-[180px_1fr] sm:gap-4">
                <dt className="font-semibold text-ink-900">{term}</dt>
                <dd className="text-ink-600">{detail}</dd>
              </div>
            )}
          </dl>
        </div>
      </div>
    </div>);

}