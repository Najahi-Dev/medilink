import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { BellIcon, CheckIcon, ChevronRightIcon, CopyIcon, LifeBuoyIcon, LogOutIcon, PencilIcon } from 'lucide-react';
import { PageContainer } from '../../components/patient/PageContainer';
import { Avatar, initialsOf } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { LinkButton } from '../../components/ui/LinkButton';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { branches } from '../../data/clinic';
import { useAuth } from '../../contexts/AuthContext';
import { usePatientData } from '../../contexts/PatientDataContext';
import { profileCompletion } from '../../utils/profile';
import { formatPatientId } from '../../utils/validation';

const timeLabels = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', any: 'Any time' };

export function ProfilePage() {
  const { patient, signOut } = useAuth();
  const { profile } = usePatientData();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const completion = profileCompletion(profile);
  const id = patient?.id ?? '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
    } catch {

      // Clipboard may be blocked in embedded previews.
    }setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const sections: {title: string;rows: [string, string][];}[] = [
  {
    title: 'Personal details',
    rows: [
    ['Full name', profile.name],
    ['Date of birth', profile.dob ? format(parseISO(profile.dob), 'd MMMM yyyy') : ''],
    ['Gender', profile.gender],
    ['NIC', profile.nic],
    ['Address', [profile.address, profile.city].filter(Boolean).join(', ')]]

  },
  {
    title: 'Contact',
    rows: [
    ['Mobile', profile.mobile],
    ['Email', profile.email],
    ['Alternative phone', profile.altPhone],
    ['Emergency contact', [profile.emergencyName, profile.emergencyPhone].filter(Boolean).join(' · ')]]

  },
  {
    title: 'Preferences',
    rows: [
    ['Preferred clinic', branches.find((b) => b.value === profile.preferredClinic)?.label ?? ''],
    ['Language', profile.language],
    ['Consultation type', profile.consultType === 'online' ? 'Online' : 'In-person'],
    ['Reminders by', profile.channels.map((c) => c === 'sms' ? 'SMS' : 'Email').join(' and ')],
    ['Time of day', timeLabels[profile.timeOfDay]]]

  }];


  return (
    <PageContainer width="narrow">
      <h1 className="sr-only">Profile</h1>
      <section className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6" aria-label="Account">
        <div className="flex items-center gap-4">
          <Avatar initials={initialsOf(profile.name)} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-ink-900">{profile.name}</p>
            <p className="truncate text-sm text-ink-600">{profile.email}</p>
          </div>
        </div>
        <div className="mt-5 flex items-center gap-3 rounded-lg border border-primary-200 bg-primary-50 px-4 py-3">
          <div className="flex-1">
            <p className="text-xs font-medium text-primary-800">Patient ID · read-only</p>
            <p className="text-xl font-semibold tabular-nums tracking-[0.12em] text-ink-900">{formatPatientId(id)}</p>
          </div>
          <Button variant="outline" size="sm" onClick={copy} leftIcon={copied ? <CheckIcon /> : <CopyIcon />}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <span className="sr-only" aria-live="polite">
            {copied ? 'Patient ID copied' : ''}
          </span>
        </div>
        {completion < 100 &&
        <div className="mt-5">
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="text-ink-700">Profile {completion}% complete</span>
              <Link to="/app/complete-profile?mode=edit" className="font-semibold text-primary-700 hover:underline">
                Finish
              </Link>
            </div>
            <ProgressBar value={completion} label="Profile completion" />
          </div>
        }
      </section>

      {sections.map((s) =>
      <section key={s.title} className="mt-5 rounded-card border border-line bg-white shadow-card" aria-label={s.title}>
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <h2 className="text-base font-semibold text-ink-900">{s.title}</h2>
            <LinkButton to="/app/complete-profile?mode=edit" variant="ghost" size="sm" leftIcon={<PencilIcon />}>
              Edit
            </LinkButton>
          </div>
          <dl className="divide-y divide-line">
            {s.rows.map(([k, v]) =>
          <div key={k} className="grid gap-0.5 px-5 py-3 text-sm sm:grid-cols-[170px_1fr] sm:gap-4">
                <dt className="text-ink-500">{k}</dt>
                <dd className={v ? 'font-medium text-ink-900' : 'text-ink-500'}>{v || 'Not added'}</dd>
              </div>
          )}
          </dl>
        </section>
      )}

      <nav aria-label="More" className="mt-5 overflow-hidden rounded-card border border-line bg-white shadow-card">
        {[
        { to: '/app/notifications', label: 'Notifications', icon: BellIcon },
        { to: '/app/support', label: 'Help & support', icon: LifeBuoyIcon }].
        map(({ to, label, icon: Icon }) =>
        <Link key={to} to={to} className="flex h-14 items-center gap-3 border-b border-line px-5 text-sm font-medium text-ink-800 hover:bg-canvas">
            <Icon className="h-[18px] w-[18px] text-ink-500" aria-hidden />
            <span className="flex-1">{label}</span>
            <ChevronRightIcon className="h-4 w-4 text-ink-400" aria-hidden />
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            signOut();
            navigate('/');
          }}
          className="flex h-14 w-full items-center gap-3 px-5 text-sm font-medium text-danger-700 hover:bg-danger-50">
          
          <LogOutIcon className="h-[18px] w-[18px]" aria-hidden />
          Log out
        </button>
      </nav>
    </PageContainer>);

}