import React, { useState } from 'react';
import { branches } from '../../data/clinic';
import { languageOptions } from '../../data/patientPortal';
import { usePatientData } from '../../contexts/PatientDataContext';
import type { NotifyChannel, PatientProfile, TimeOfDay } from '../../types/medilink';
import { profileCompletion } from '../../utils/profile';
import { isValidMobile } from '../../utils/validation';
import { wait } from '../../utils/wait';
import { ConsultTypeToggle } from '../booking/ConsultTypeToggle';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { Input } from '../ui/Input';
import { ProgressBar } from '../ui/ProgressBar';
import { SegmentedRadio } from '../ui/SegmentedRadio';
import { Select } from '../ui/Select';

type Errors = Partial<Record<keyof PatientProfile, string>>;

const genderOptions = ['Female', 'Male', 'Other', 'Prefer not to say'].map((g) => ({ value: g, label: g }));
const timeOptions: {value: TimeOfDay;label: string;}[] = [
{ value: 'morning', label: 'Morning' },
{ value: 'afternoon', label: 'Afternoon' },
{ value: 'evening', label: 'Evening' },
{ value: 'any', label: 'Any' }];


interface ProfileFormProps {
  mode: 'onboarding' | 'edit';
  onSaved: () => void;
  onCancel: () => void;
}

export function ProfileForm({ mode, onSaved, onCancel }: ProfileFormProps) {
  const { profile, updateProfile } = usePatientData();
  const [form, setForm] = useState<PatientProfile>(profile);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const completion = profileCompletion(form);

  const set = <K extends keyof PatientProfile,>(key: K, value: PatientProfile[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const toggleChannel = (c: NotifyChannel, on: boolean) => set('channels', on ? [...form.channels, c] : form.channels.filter((x) => x !== c));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Errors = {};
    if (form.name.trim().length < 3) found.name = 'Enter your full name.';
    if (!form.dob) found.dob = 'Enter your date of birth.';
    if (!form.mobile.trim()) found.mobile = 'Enter your mobile number.';else
    if (!isValidMobile(form.mobile)) found.mobile = 'Use a mobile number like 077 123 4567.';
    if (form.altPhone && !isValidMobile(form.altPhone)) found.altPhone = 'Use a number like 071 234 5678.';
    if (form.emergencyPhone && !isValidMobile(form.emergencyPhone)) found.emergencyPhone = 'Use a number like 071 234 5678.';
    if (form.channels.length === 0) found.channels = 'Choose at least one way to receive reminders.';
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(`field-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setSaving(true);
    await wait(700);
    updateProfile(form);
    setSaving(false);
    onSaved();
  };

  const section = 'rounded-card border border-line bg-white p-5 shadow-card sm:p-6';

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="rounded-card border border-line bg-white p-5 shadow-card">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium text-ink-800">Profile completion</span>
          <span className="font-semibold tabular-nums text-primary-700">{completion}%</span>
        </div>
        <ProgressBar value={completion} label="Profile completion" />
        <p className="mt-2 text-xs text-ink-500">A complete profile speeds up check-in and lets us reach someone in an emergency.</p>
      </div>

      <section className={section} aria-labelledby="personal-title">
        <h2 id="personal-title" className="text-lg font-semibold text-ink-900">
          Personal
        </h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input id="field-name" label="Full name" required value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} autoComplete="name" />
          </div>
          <Input id="field-dob" label="Date of birth" type="date" required max="2026-11-09" value={form.dob} onChange={(e) => set('dob', e.target.value)} error={errors.dob} />
          <Select label="Gender" options={genderOptions} value={form.gender} onChange={(v) => set('gender', v)} placeholder="Select" />
          <Input label="NIC number" value={form.nic} disabled hint="From your registration. Contact reception to change it." />
          <Input label="City" value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="e.g. Colombo" autoComplete="address-level2" />
          <div className="sm:col-span-2">
            <Input label="Address" value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="House number, street" autoComplete="street-address" />
          </div>
        </div>
      </section>

      <section className={section} aria-labelledby="contact-title">
        <h2 id="contact-title" className="text-lg font-semibold text-ink-900">
          Contact
        </h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Input id="field-mobile" label="Mobile number" type="tel" required value={form.mobile} onChange={(e) => set('mobile', e.target.value)} error={errors.mobile} autoComplete="tel" />
          <Input id="field-altPhone" label="Alternative phone" type="tel" value={form.altPhone} onChange={(e) => set('altPhone', e.target.value)} error={errors.altPhone} placeholder="Optional" />
          <Input label="Emergency contact name" value={form.emergencyName} onChange={(e) => set('emergencyName', e.target.value)} placeholder="e.g. Daniel Lim (spouse)" />
          <Input
            id="field-emergencyPhone"
            label="Emergency contact phone"
            type="tel"
            value={form.emergencyPhone}
            onChange={(e) => set('emergencyPhone', e.target.value)}
            error={errors.emergencyPhone}
            placeholder="071 234 5678" />
          
        </div>
      </section>

      <section className={section} aria-labelledby="prefs-title">
        <h2 id="prefs-title" className="text-lg font-semibold text-ink-900">
          Preferences
        </h2>
        <p className="mt-1 text-sm text-ink-600">We use these to pre-fill bookings and send reminders the way you like.</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Select label="Preferred clinic" options={branches} value={form.preferredClinic} onChange={(v) => set('preferredClinic', v)} placeholder="Select a clinic" />
          <Select label="Language" options={languageOptions} value={form.language} onChange={(v) => set('language', v)} placeholder="Select a language" />
          <ConsultTypeToggle value={form.consultType} onChange={(v) => set('consultType', v)} />
          <SegmentedRadio legend="Preferred time of day" options={timeOptions} value={form.timeOfDay} onChange={(v) => set('timeOfDay', v)} />
          <fieldset className="sm:col-span-2" id="field-channels" tabIndex={-1}>
            <legend className="mb-1 text-sm font-medium text-ink-800">Send reminders by</legend>
            <div className="flex flex-wrap gap-x-6">
              <Checkbox checked={form.channels.includes('sms')} onChange={(on) => toggleChannel('sms', on)} label="SMS" />
              <Checkbox checked={form.channels.includes('email')} onChange={(on) => toggleChannel('email', on)} label="Email" />
            </div>
            {errors.channels && <p className="mt-1 text-xs font-medium text-danger-700">{errors.channels}</p>}
          </fieldset>
        </div>
      </section>

      <div className="sticky bottom-0 z-10 -mx-4 flex gap-3 border-t border-line bg-white px-4 py-3 sm:mx-0 sm:justify-end sm:rounded-card sm:border sm:shadow-card">
        <Button variant="ghost" className="flex-1 sm:flex-none" onClick={onCancel} disabled={saving}>
          {mode === 'onboarding' ? 'Skip for now' : 'Cancel'}
        </Button>
        <Button type="submit" className="flex-1 sm:flex-none" loading={saving}>
          {mode === 'onboarding' ? 'Save and continue' : 'Save changes'}
        </Button>
      </div>
    </form>);

}