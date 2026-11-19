import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRoundIcon, PencilIcon } from 'lucide-react';
import { StaffPage } from '../../components/doctor/StaffPage';
import { PageHeader } from '../../components/patient/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Switch } from '../../components/ui/Switch';
import { Textarea } from '../../components/ui/Textarea';
import { useDoctorData } from '../../contexts/DoctorDataContext';
import type { DoctorAccount } from '../../types/doctor';
import { notify } from '../../utils/notify';
import { isValidMobile } from '../../utils/validation';
import { wait } from '../../utils/wait';

const prefLabels: {key: keyof DoctorAccount['prefs'];label: string;description: string;}[] = [
{ key: 'newBooking', label: 'New bookings', description: 'When a patient books or requests a slot.' },
{ key: 'cancellations', label: 'Cancellations and changes', description: 'When a patient cancels or reschedules.' },
{ key: 'dailySummary', label: 'Daily schedule email', description: 'Your appointments for the day, sent at 07:00.' },
{ key: 'sms', label: 'SMS for urgent changes', description: 'Same-day cancellations and reception requests.' }];


export function DoctorAccountPage() {
  const { account, updateAccount } = useDoctorData();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(account);
  const [phoneError, setPhoneError] = useState('');
  const [saving, setSaving] = useState(false);
  const card = 'rounded-card border border-line bg-white p-5 shadow-card sm:p-6';

  const save = async () => {
    if (!isValidMobile(form.phone)) {
      setPhoneError('Use a mobile number like 077 123 4567.');
      return;
    }
    setSaving(true);
    await wait(700);
    updateAccount(form);
    setSaving(false);
    setEditing(false);
    notify({ tone: 'success', title: 'Profile updated', description: 'Your public profile shows the new details.' });
  };

  const togglePref = (key: keyof DoctorAccount['prefs'], v: boolean) => {
    const next = { ...account, prefs: { ...account.prefs, [key]: v } };
    updateAccount(next);
    setForm((f) => ({ ...f, prefs: next.prefs }));
  };

  return (
    <StaffPage width="medium">
      <PageHeader title="Profile" subtitle="What patients see on your public profile, plus your account settings." />

      <section className={card} aria-label="Public profile">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <img src={account.photo} alt={`Portrait of ${account.name}`} className="h-24 w-24 shrink-0 rounded-card bg-canvas object-cover object-top" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-ink-900">{account.name}</h2>
                <p className="text-sm font-medium text-primary-700">{account.specialty}</p>
                <p className="text-sm text-ink-600">
                  {account.clinic} · {account.registration}
                </p>
              </div>
              {!editing &&
              <Button
                variant="outline"
                size="sm"
                leftIcon={<PencilIcon />}
                onClick={() => {
                  setForm(account);
                  setEditing(true);
                }}>
                
                  Edit
                </Button>
              }
            </div>

            {editing ?
            <div className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Mobile" type="tel" required value={form.phone} onChange={(e) => {setForm({ ...form, phone: e.target.value });setPhoneError('');}} error={phoneError} />
                  <Input label="Languages" value={form.languages.join(', ')} onChange={(e) => setForm({ ...form, languages: e.target.value.split(',').map((l) => l.trim()).filter(Boolean) })} hint="Separate with commas" />
                </div>
                <Textarea label="Bio" rows={4} maxLength={400} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setEditing(false)} disabled={saving}>
                    Cancel
                  </Button>
                  <Button onClick={save} loading={saving}>
                    Save changes
                  </Button>
                </div>
              </div> :

            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-ink-500">Email</dt>
                  <dd className="font-medium text-ink-900">{account.email}</dd>
                </div>
                <div>
                  <dt className="text-ink-500">Mobile</dt>
                  <dd className="font-medium text-ink-900">{account.phone}</dd>
                </div>
                <div>
                  <dt className="text-ink-500">Languages</dt>
                  <dd className="font-medium text-ink-900">{account.languages.join(', ')}</dd>
                </div>
                <div>
                  <dt className="text-ink-500">Fees</dt>
                  <dd className="font-medium text-ink-900">
                    In-person {account.fees.inPerson} · Online {account.fees.online}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-ink-500">Bio</dt>
                  <dd className="leading-relaxed text-ink-800">{account.bio}</dd>
                </div>
              </dl>
            }
          </div>
        </div>
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="text-sm font-semibold text-ink-900">Qualifications</h3>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {account.qualifications.map((q) =>
            <li key={q} className="flex gap-2.5 text-sm text-ink-700">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-500" aria-hidden />
                {q}
              </li>
            )}
          </ul>
          <p className="mt-3 text-xs text-ink-500">Qualifications, fees and registration are managed by your clinic admin, Priya Nair.</p>
        </div>
      </section>

      <section className={`${card} mt-5`} aria-labelledby="prefs-title">
        <h2 id="prefs-title" className="text-base font-semibold text-ink-900">
          Notification preferences
        </h2>
        <ul className="mt-4 space-y-4">
          {prefLabels.map((p) =>
          <li key={p.key}>
              <Switch checked={account.prefs[p.key]} onChange={(v) => togglePref(p.key, v)} label={p.label} description={p.description} />
            </li>
          )}
        </ul>
      </section>

      <section className={`${card} mt-5`} aria-labelledby="security-title">
        <h2 id="security-title" className="text-base font-semibold text-ink-900">
          Security
        </h2>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-600">Password last changed 12 Sep 2026. Signed in on this device.</p>
          <Link to="/staff/forgot-password" className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm font-semibold text-ink-800 hover:bg-canvas">
            <KeyRoundIcon className="h-4 w-4" aria-hidden />
            Change password
          </Link>
        </div>
      </section>
    </StaffPage>);

}