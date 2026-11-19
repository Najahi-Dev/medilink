import React from "react";
import { Link } from "react-router-dom";
import { BellRingIcon, Building2Icon, CalendarCheckIcon, KeyRoundIcon, LifeBuoyIcon, ScrollTextIcon, ShieldCheckIcon, TimerIcon, BoxIcon } from "lucide-react";
import { heroImage } from "../../data/publicDoctors";
import { cn } from "../../utils/cn";
import { Logo } from "../shell/Logo";
type Audience = 'patient' | 'staff' | 'admin';
interface AuthLayoutProps {
  audience: Audience;
  title?: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  below?: React.ReactNode;
  wide?: boolean;
}
const asideCopy: Record<Audience, {
  kicker: string;
  headline: string;
  points: {
    icon: BoxIcon;
    text: string;
  }[];
}> = {
  patient: {
    kicker: 'Patient portal',
    headline: 'Book trusted care across three MediLink clinics.',
    points: [{
      icon: KeyRoundIcon,
      text: 'No password to remember: your Patient ID plus a one-time code.'
    }, {
      icon: CalendarCheckIcon,
      text: 'Book, reschedule or cancel in a few taps.'
    }, {
      icon: BellRingIcon,
      text: 'Reminders by SMS and email before every visit.'
    }]
  },
  staff: {
    kicker: 'Staff portal',
    headline: "Everything for today's clinic, in one place.",
    points: [{
      icon: Building2Icon,
      text: 'Access is limited to your branch and role.'
    }, {
      icon: TimerIcon,
      text: 'Sessions lock after 30 minutes of inactivity.'
    }, {
      icon: LifeBuoyIcon,
      text: 'Locked out? Your clinic admin can reset your access.'
    }]
  },
  admin: {
    kicker: 'Super Admin console',
    headline: 'Network-wide control, protected by multi-factor sign-in.',
    points: [{
      icon: ShieldCheckIcon,
      text: 'An authenticator code is required on every sign-in.'
    }, {
      icon: ScrollTextIcon,
      text: 'Every admin action is written to the audit log.'
    }, {
      icon: KeyRoundIcon,
      text: 'Backup codes restore access if you lose your device.'
    }]
  }
};
const switchLink: Record<Audience, {
  to: string;
  label: string;
}> = {
  patient: {
    to: '/staff/login',
    label: 'Staff sign in'
  },
  staff: {
    to: '/login',
    label: 'Patient sign in'
  },
  admin: {
    to: '/',
    label: 'Back to home'
  }
};
export function AuthLayout({
  audience,
  title,
  description,
  children,
  below,
  wide = false
}: AuthLayoutProps) {
  const copy = asideCopy[audience];
  const link = switchLink[audience];
  return <div className="flex min-h-screen w-full bg-canvas">
      <aside className={cn('hidden w-[42%] max-w-[600px] shrink-0 flex-col p-10 text-white lg:flex xl:p-14', audience === 'admin' ? 'bg-ink-900' : 'bg-primary-800')}>
        <Link to="/" className="self-start rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30">
          <Logo tone="light" />
        </Link>
        <div className="my-auto py-10">
          <p className="text-sm font-semibold text-primary-200">{copy.kicker}</p>
          <h2 className="mt-3 max-w-md text-3xl font-semibold leading-tight tracking-tight">{copy.headline}</h2>
          <ul className="mt-8 space-y-4">
            {copy.points.map(({
            icon: Icon,
            text
          }) => <li key={text} className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10" aria-hidden>
                  <Icon className="h-[18px] w-[18px] text-primary-100" />
                </span>
                <span className="pt-2 text-sm leading-relaxed text-primary-50">{text}</span>
              </li>)}
          </ul>
          {audience === 'patient' && <img src={heroImage} alt="A MediLink doctor talking with a patient in a consultation room" className="mt-10 aspect-[16/9] w-full max-w-md rounded-card object-cover" />}
        </div>
        <p className="text-xs text-primary-200">© 2026 MediLink Health · Privacy · Terms</p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between px-4 sm:px-8">
          <Link to="/" className="rounded-lg lg:invisible">
            <Logo />
          </Link>
          <Link to={link.to} className="rounded-md px-2 py-1.5 text-sm font-semibold text-primary-700 hover:bg-primary-50">
            {link.label}
          </Link>
        </header>
        <main className="flex flex-1 items-start justify-center px-4 pb-12 pt-2 sm:items-center sm:px-8">
          <div className={cn('w-full', wide ? 'max-w-xl' : 'max-w-md')}>
            <div className="rounded-card border border-line bg-white p-5 shadow-card sm:p-8">
              {title && <div className="mb-6">
                  <h1 className="text-2xl font-semibold tracking-tight text-ink-900">{title}</h1>
                  {description && <p className="mt-1.5 text-sm leading-relaxed text-ink-600">{description}</p>}
                </div>}
              {children}
            </div>
            {below && <div className="mt-6 text-center text-sm text-ink-600">{below}</div>}
          </div>
        </main>
      </div>
    </div>;
}