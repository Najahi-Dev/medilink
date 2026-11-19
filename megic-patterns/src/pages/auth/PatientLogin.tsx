import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRightIcon, KeyRoundIcon } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { BookingIntentBanner } from '../../components/auth/BookingIntentBanner';
import { DemoHint } from '../../components/auth/DemoHint';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../contexts/AuthContext';
import { wait } from '../../utils/wait';

export function PatientLogin() {
  const { findById } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as {patientId?: string;} | null;
  const [id, setId] = useState(state?.patientId ?? '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return setError('Enter your Patient ID.');
    if (id.length !== 8) return setError('Your Patient ID has exactly 8 digits.');
    setLoading(true);
    await wait(600);
    setLoading(false);
    if (!findById(id)) return setError("We couldn't find that Patient ID. Check the email or SMS we sent when you registered.");
    navigate('/login/verify', { state: { patientId: id } });
  };

  return (
    <AuthLayout
      audience="patient"
      title="Patient sign in"
      description="Enter your 8-digit Patient ID. We'll send a one-time code to your phone or email."
      below={
      <>
          Staff member?{' '}
          <Link to="/staff/login" className="font-semibold text-primary-700 hover:underline">
            Sign in to the staff portal
          </Link>
        </>
      }>
      
      <BookingIntentBanner />
      <form onSubmit={submit} noValidate className="space-y-5">
        <Input
          label="Patient ID"
          required
          inputMode="numeric"
          autoComplete="username"
          maxLength={8}
          placeholder="8-digit ID"
          leftIcon={<KeyRoundIcon />}
          value={id}
          onChange={(e) => {
            setId(e.target.value.replace(/\D/g, '').slice(0, 8));
            setError('');
          }}
          error={error}
          hint="You'll find it in your registration email or SMS."
          className="h-12 text-lg tabular-nums tracking-[0.2em] placeholder:text-base placeholder:tracking-normal" />
        
        <Button type="submit" size="lg" fullWidth loading={loading} rightIcon={<ArrowRightIcon />}>
          Continue
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <Link to="/recover" className="rounded-md py-1 font-semibold text-primary-700 hover:underline">
            Forgot my Patient ID
          </Link>
          <Link to="/register" className="rounded-md py-1 text-ink-600 hover:text-ink-900">
            New patient? <span className="font-semibold text-primary-700">Register</span>
          </Link>
        </div>
        <DemoHint>Use Patient ID 20481736 (Hannah Lim).</DemoHint>
      </form>
    </AuthLayout>);

}