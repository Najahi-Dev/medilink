import React from 'react';
import { Link } from 'react-router-dom';
import { MailIcon, MessageCircleIcon, PhoneIcon, SirenIcon } from 'lucide-react';
import { Logo } from '../shell/Logo';

const columns = [
{
  title: 'For patients',
  links: [
  { label: 'Register', to: '/register' },
  { label: 'Log in', to: '/login' },
  { label: 'Recover Patient ID', to: '/recover' }]

},
{
  title: 'For staff',
  links: [
  { label: 'Staff sign in', to: '/staff/login' },
  { label: 'Super Admin console', to: '/admin/login' },
  { label: 'Design system', to: '/design-system' }]

}];


export function PublicFooter() {
  return (
    <footer id="contact" className="scroll-mt-16 bg-ink-900 text-ink-300" aria-labelledby="contact-title">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo tone="light" />
            <h2 id="contact-title" className="mt-6 text-base font-semibold text-white">
              Contact us
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <a href="tel:+94112457800" className="inline-flex items-center gap-2.5 hover:text-white">
                  <PhoneIcon className="h-4 w-4 text-primary-300" aria-hidden />
                  +94 11 245 7800 · Hotline, 7am–9pm
                </a>
              </li>
              <li>
                <a href="mailto:care@medilink.health" className="inline-flex items-center gap-2.5 hover:text-white">
                  <MailIcon className="h-4 w-4 text-primary-300" aria-hidden />
                  care@medilink.health
                </a>
              </li>
              <li>
                <a href="https://wa.me/94771234500" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2.5 hover:text-white">
                  <MessageCircleIcon className="h-4 w-4 text-primary-300" aria-hidden />
                  WhatsApp +94 77 123 4500
                </a>
              </li>
            </ul>
            <p className="mt-5 inline-flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-sm text-ink-300">
              <SirenIcon className="h-4 w-4 text-danger-600" aria-hidden />
              In a medical emergency, call <a href="tel:1990" className="font-semibold text-white">1990</a>
            </p>
          </div>
          {columns.map((col) =>
          <nav key={col.title} aria-label={col.title}>
              <h2 className="text-base font-semibold text-white">{col.title}</h2>
              <ul className="mt-3 space-y-2.5 text-sm">
                {col.links.map((l) =>
              <li key={l.label}>
                    <Link to={l.to} className="hover:text-white">
                      {l.label}
                    </Link>
                  </li>
              )}
              </ul>
            </nav>
          )}
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-xs sm:flex-row sm:justify-between">
          <p>© 2026 MediLink Health (Pvt) Ltd. All rights reserved.</p>
          <p>Privacy policy · Terms of service · Patient rights</p>
        </div>
      </div>
    </footer>);

}