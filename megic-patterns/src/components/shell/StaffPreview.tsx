import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PlusIcon } from 'lucide-react';
import { appointments } from '../../data/appointments';
import { roleMenus } from '../../data/navigation';
import { roleDashboards } from '../../data/roleDashboards';
import type { StaffRole } from '../../types/medilink';
import { EASE_OUT } from '../../utils/motion';
import { Avatar, initialsOf } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { StatCard } from '../ui/StatCard';
import { StatusBadge } from '../ui/StatusBadge';
import { Sidebar } from './Sidebar';
import { TopNavbar } from './TopNavbar';

export function StaffPreview({ role }: {role: StaffRole;}) {
  const [active, setActive] = useState(roleMenus[role][0].label);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const dash = roleDashboards[role];

  useEffect(() => {
    setActive(roleMenus[role][0].label);
    setDrawerOpen(false);
  }, [role]);

  const list = appointments.
  filter((a) => a.date.startsWith('Mon, 9 Nov') && (!dash.doctorFilter || a.doctor === dash.doctorFilter)).
  slice(0, 5);

  const navigate = (label: string) => {
    setActive(label);
    setDrawerOpen(false);
  };

  return (
    <div className="relative flex h-[680px] overflow-hidden rounded-card border border-line bg-canvas shadow-card">
      <Sidebar role={role} activeItem={active} onNavigate={navigate} className="hidden xl:flex" />

      <AnimatePresence>
        {drawerOpen &&
        <>
            <motion.div
            key="overlay"
            className="absolute inset-0 z-20 bg-ink-900/40 xl:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setDrawerOpen(false)}
            aria-hidden />
          
            <motion.div
            key="drawer"
            className="absolute inset-y-0 left-0 z-30 xl:hidden"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.26, ease: EASE_OUT }}>
            
              <Sidebar role={role} activeItem={active} onNavigate={navigate} onClose={() => setDrawerOpen(false)} className="shadow-pop" />
            </motion.div>
          </>
        }
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNavbar role={role} title={active} onMenuClick={() => setDrawerOpen(true)} menuButtonClassName="xl:hidden" />
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-xl font-semibold text-ink-900">{dash.greeting}</h3>
              <p className="text-sm text-ink-500">{dash.subtitle}</p>
            </div>
            {dash.cta &&
            <Button size="sm" leftIcon={<PlusIcon />}>
                {dash.cta}
              </Button>
            }
          </div>

          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-[1.3fr_1fr_1fr]">
            {dash.kpis.map((k, i) =>
            <div key={k.label} className={i === 0 ? 'sm:col-span-2 2xl:col-span-1' : undefined}>
                <StatCard {...k} featured={i === 0} />
              </div>
            )}
          </div>

          <section className="mt-5 rounded-card border border-line bg-white shadow-card" aria-label={dash.listTitle}>
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <h4 className="text-sm font-semibold text-ink-900">{dash.listTitle}</h4>
              <button type="button" className="rounded-md px-2 py-1 text-sm font-semibold text-primary-700 hover:bg-primary-50">
                View all
              </button>
            </div>
            <ul className="divide-y divide-line">
              {list.map((a) =>
              <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="w-12 shrink-0 text-sm font-semibold tabular-nums text-ink-900">{a.time}</span>
                  <Avatar initials={initialsOf(a.patient)} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink-900">{a.patient}</p>
                    <p className="truncate text-xs text-ink-500">
                      {a.service}
                      {!dash.doctorFilter && ` · ${a.doctor}`}
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                </li>
              )}
            </ul>
          </section>
        </div>
      </div>
    </div>);

}