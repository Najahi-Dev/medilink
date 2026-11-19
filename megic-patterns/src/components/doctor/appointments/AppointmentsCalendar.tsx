import React from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, format, isSameDay } from 'date-fns';
import { ChevronLeftIcon, ChevronRightIcon, VideoIcon } from 'lucide-react';
import { TODAY } from '../../../data/clinic';
import { doctorPatients, weekdayNames } from '../../../data/doctorPortal';
import { statusMeta } from '../../../data/status';
import { useDoctorData } from '../../../contexts/DoctorDataContext';
import type { DoctorAppointmentsState } from '../../../hooks/useDoctorAppointments';
import { cn } from '../../../utils/cn';
import { endTime, isDateBlocked, toMinutes, weekDays } from '../../../utils/doctorSchedule';
import { Tabs } from '../../ui/Tabs';

const START = 8 * 60;
const END = 18 * 60;
const HOUR_PX = 64;
const hours = Array.from({ length: (END - START) / 60 }, (_, i) => 8 + i);
const y = (min: number) => (min - START) / 60 * HOUR_PX;

export function AppointmentsCalendar({ s }: {s: DoctorAppointmentsState;}) {
  const navigate = useNavigate();
  const { weekly, blocks } = useDoctorData();
  const days = s.mode === 'week' ? weekDays(s.anchor) : [s.anchor];
  const step = s.mode === 'week' ? 7 : 1;
  const label =
  s.mode === 'week' ? `${format(days[0], 'd MMM')} – ${format(days[6], 'd MMM yyyy')}` : format(s.anchor, 'EEEE, d MMMM yyyy');

  return (
    <section className="rounded-card border border-line bg-white shadow-card" aria-label="Appointments calendar">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="flex items-center gap-1">
          <button type="button" aria-label={`Previous ${s.mode}`} onClick={() => s.setAnchor(addDays(s.anchor, -step))} className="grid h-10 w-10 place-items-center rounded-lg text-ink-700 hover:bg-canvas">
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
          <button type="button" aria-label={`Next ${s.mode}`} onClick={() => s.setAnchor(addDays(s.anchor, step))} className="grid h-10 w-10 place-items-center rounded-lg text-ink-700 hover:bg-canvas">
            <ChevronRightIcon className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => s.setAnchor(TODAY)} className="ml-1 h-10 rounded-lg border border-line-strong px-3 text-sm font-semibold text-ink-800 hover:bg-canvas">
            Today
          </button>
        </div>
        <p className="text-base font-semibold text-ink-900" aria-live="polite">
          {label}
        </p>
        <Tabs
          className="ml-auto"
          variant="segmented"
          ariaLabel="Calendar range"
          value={s.mode}
          onChange={(v) => s.setMode(v as 'day' | 'week')}
          tabs={[
          { id: 'day', label: 'Day' },
          { id: 'week', label: 'Week' }]
          } />
        
      </div>

      <div className="overflow-x-auto">
        <div className={cn('flex', s.mode === 'week' && 'min-w-[860px]')}>
          <div className="w-16 shrink-0 border-r border-line">
            <div className="h-12 border-b border-line" />
            <div className="relative" style={{ height: hours.length * HOUR_PX }}>
              {hours.map((h) =>
              <span key={h} className="absolute right-2 -translate-y-2 text-xs tabular-nums text-ink-500" style={{ top: y(h * 60) }}>
                  {String(h).padStart(2, '0')}:00
                </span>
              )}
            </div>
          </div>

          {days.map((d) => {
            const key = format(d, 'yyyy-MM-dd');
            const schedule = weekly[(d.getDay() + 6) % 7];
            const block = isDateBlocked(d, blocks);
            const items = s.calendarRows.filter((a) => a.date === key);
            const today = isSameDay(d, TODAY);
            return (
              <div key={key} className="min-w-0 flex-1 border-r border-line last:border-r-0">
                <div className={cn('flex h-12 flex-col items-center justify-center border-b border-line', today && 'bg-primary-50')}>
                  <span className={cn('text-xs font-medium', today ? 'text-primary-700' : 'text-ink-500')}>{format(d, s.mode === 'week' ? 'EEE' : 'EEEE')}</span>
                  <span className={cn('text-sm font-semibold tabular-nums', today ? 'text-primary-700' : 'text-ink-900')}>{format(d, 'd MMM')}</span>
                </div>
                <div className="relative" style={{ height: hours.length * HOUR_PX }}>
                  {hours.map((h) =>
                  <div key={h} className="absolute inset-x-0 border-t border-line/70" style={{ top: y(h * 60) }} aria-hidden />
                  )}

                  {!schedule.enabled &&
                  <div className="absolute inset-0 grid place-items-center bg-canvas/80 text-xs font-medium text-ink-500">Not working · {weekdayNames[(d.getDay() + 6) % 7]}</div>
                  }
                  {schedule.enabled &&
                  <>
                      {toMinutes(schedule.start) > START && <div className="absolute inset-x-0 top-0 bg-canvas/80" style={{ height: y(toMinutes(schedule.start)) }} aria-hidden />}
                      {toMinutes(schedule.end) < END && <div className="absolute inset-x-0 bottom-0 bg-canvas/80" style={{ top: y(toMinutes(schedule.end)) }} aria-hidden />}
                      {schedule.breakStart &&
                    <div className="absolute inset-x-0 flex items-center justify-center bg-canvas text-[11px] font-medium text-ink-500" style={{ top: y(toMinutes(schedule.breakStart)), height: y(toMinutes(schedule.breakEnd)) - y(toMinutes(schedule.breakStart)) }}>
                          Break
                        </div>
                    }
                    </>
                  }

                  {block &&
                  <div
                    className="absolute inset-x-1 rounded-md border border-dashed border-cancelled-dot bg-cancelled-bg/70 px-2 py-1 text-xs font-semibold text-cancelled-fg"
                    style={block.allDay ? { top: 4, bottom: 4 } : { top: y(toMinutes(block.startTime)), height: y(toMinutes(block.endTime)) - y(toMinutes(block.startTime)) }}>
                    
                      Blocked · {block.reason}
                    </div>
                  }

                  {items.map((a) => {
                    const p = doctorPatients[a.patientId];
                    const top = y(toMinutes(a.time));
                    const height = Math.max(28, a.duration / 60 * HOUR_PX - 4);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => navigate(`/doctor/appointments/${a.id}`)}
                        className={cn(
                          'absolute inset-x-1 overflow-hidden rounded-md border-l-4 px-2 py-1 text-left text-xs shadow-sm transition-[box-shadow,transform] duration-150 hover:shadow-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/25',
                          statusMeta[a.status].badge,
                          a.status === 'cancelled' && 'line-through opacity-70'
                        )}
                        style={{ top: top + 2, height, borderLeftColor: statusMeta[a.status].hex }}
                        aria-label={`${p?.name}, ${a.time} to ${endTime(a)}, ${statusMeta[a.status].label}`}>
                        
                        <span className="flex items-center gap-1 font-semibold">
                          <span className="tabular-nums">{a.time}</span>
                          {a.type === 'online' && <VideoIcon className="h-3 w-3 shrink-0" aria-hidden />}
                          <span className="truncate">{p?.name}</span>
                        </span>
                        {height > 40 && <span className="block truncate opacity-80">{a.reason}</span>}
                      </button>);

                  })}
                </div>
              </div>);

          })}
        </div>
      </div>
    </section>);

}