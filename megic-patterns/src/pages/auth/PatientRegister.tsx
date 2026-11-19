import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogInIcon, SearchIcon } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { BookingIntentBanner } from '../../components/auth/BookingIntentBanner';
import { DemoHint } from '../../components/auth/DemoHint';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useAuth } from '../../contexts/AuthContext';
import type { DuplicateField } from '../../types/medilink';
import { isValidEmail, isValidMobile, isValidNic, normalizeMobile } from '../../utils/validation';
import { wait } from '../../utils/wait';

interface RegisterForm {
  name: string;
  email: string;
  nic: string;
  mobile: string;
  dob: string;
  gender: string;
  terms: boolean;
}

type Errors = Partial<Record<keyof RegisterForm, string>>;

const genderOptions = [
{ value: 'Female', label: 'Female' },
{ value: 'Male', label: 'Male' },
{ value: 'Other', label: 'Other' },
{ value: 'Prefer not to say', label: 'Prefer not to say' }];


const fieldNames: Record<DuplicateField, string> = { email: 'email address', nic: 'NIC', mobile: 'mobile number' };

function validate(form: RegisterForm): Errors {
  const e: Errors = {};
  if (form.name.trim().length < 3) e.name = 'Enter your full name as shown on your NIC.';
  if (!form.email.trim()) e.email = 'Enter your email address.';else
  if (!isValidEmail(form.email)) e.email = 'Enter a valid email, e.g. name@example.com.';
  if (!form.nic.trim()) e.nic = 'Enter your NIC number.';else
  if (!isValidNic(form.nic)) e.nic = 'Use 12 digits, or 9 digits followed by V or X.';
  if (!form.mobile.trim()) e.mobile = 'Enter your mobile number.';else
  if (!isValidMobile(form.mobile)) e.mobile = 'Use a mobile number like 077 123 4567.';
  if (form.dob && form.dob > '2026-11-09') e.dob = "Date of birth can't be in the future.";
  if (!form.terms) e.terms = 'Please accept the terms to continue.';
  return e;
}

export function PatientRegister() {
  const { findDuplicates, registerPatient } = useAuth();
  const navigate = useNavigate();
  const topRef = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState<RegisterForm>({ name: '', email: '', nic: '', mobile: '', dob: '', gender: '', terms: false });
  const [errors, setErrors] = useState<Errors>({});
  const [duplicates, setDuplicates] = useState<DuplicateField[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const set = <K extends keyof RegisterForm,>(key: K, value: RegisterForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setDuplicates([]);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSubmitting(true);
    await wait(800);
    const dups = findDuplicates(form);
    if (dups.length) {
      setDuplicates(dups);
      setSubmitting(false);
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const record = registerPatient({
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      nic: form.nic.trim().toUpperCase(),
      mobile: normalizeMobile(form.mobile),
      dob: form.dob || undefined,
      gender: form.gender || undefined
    });
    navigate('/register/success', { state: { patient: record } });
  };

  const dupText = duplicates.map((d) => fieldNames[d]).join(duplicates.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1');

  return (
    <AuthLayout
      audience="patient"
      wide
      title="Create your patient account"
      description="No password needed. We'll issue you a Patient ID and send a one-time code each time you sign in."
      below={
      <>
          Already have a Patient ID?{' '}
          <Link to="/login" className="font-semibold text-primary-700 hover:underline">
            Log in
          </Link>
        </>
      }>
      
      <div ref={topRef}>
        <BookingIntentBanner message="Register to book your appointment" />
        {duplicates.length > 0 &&
        <Alert
          tone="warning"
          title="You already have an account"
          className="mb-6"
          actions={
          <>
                <Button size="sm" leftIcon={<LogInIcon />} onClick={() => navigate('/login')}>
                  Log in
                </Button>
                <Button size="sm" variant="outline" leftIcon={<SearchIcon />} onClick={() => navigate('/recover')}>
                  Recover my ID
                </Button>
              </>
          }>
          
            The {dupText} you entered {duplicates.length > 1 ? 'are' : 'is'} already linked to a MediLink Patient ID.
          </Alert>
        }
      </div>

      <form onSubmit={submit} noValidate className="space-y-5">
        <Input label="Full name" required autoComplete="name" value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} placeholder="e.g. Kavindi Jayasuriya" />
        <Input
          label="Email"
          type="email"
          required
          autoComplete="email"
          value={form.email}
          onChange={(e) => set('email', e.target.value)}
          error={errors.email ?? (duplicates.includes('email') ? 'Already registered' : undefined)}
          placeholder="you@example.com" />
        
        <div className="grid gap-5 sm:grid-cols-2">
          <Input
            label="NIC number"
            required
            value={form.nic}
            onChange={(e) => set('nic', e.target.value)}
            error={errors.nic ?? (duplicates.includes('nic') ? 'Already registered' : undefined)}
            placeholder="199254301234" />
          
          <Input
            label="Mobile number"
            type="tel"
            required
            inputMode="tel"
            autoComplete="tel"
            value={form.mobile}
            onChange={(e) => set('mobile', e.target.value)}
            error={errors.mobile ?? (duplicates.includes('mobile') ? 'Already registered' : undefined)}
            placeholder="077 123 4567" />
          
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Date of birth (optional)" type="date" max="2026-11-09" value={form.dob} onChange={(e) => set('dob', e.target.value)} error={errors.dob} />
          <Select label="Gender (optional)" options={genderOptions} value={form.gender} onChange={(v) => set('gender', v)} placeholder="Select" />
        </div>
        <Checkbox
          checked={form.terms}
          onChange={(v) => set('terms', v)}
          error={errors.terms}
          label={
          <>
              I agree to the <span className="font-semibold text-primary-700 underline-offset-2 hover:underline">Terms of Service</span> and{' '}
              <span className="font-semibold text-primary-700 underline-offset-2 hover:underline">Privacy Policy</span>, and consent to MediLink storing my health records.
            </>
          } />
        
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {submitting ? 'Creating your account…' : 'Register'}
        </Button>
        <DemoHint>hannah.lim@gmail.com, NIC 199254301234 or mobile 0771234567 are already registered.</DemoHint>
      </form>
    </AuthLayout>);

}