import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CircleCheckIcon, MailCheckIcon } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { PasswordInput } from '../../components/auth/PasswordInput';
import { PasswordRules } from '../../components/auth/PasswordRules';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useCountdown } from '../../hooks/useCountdown';
import { notify } from '../../utils/notify';
import { evaluatePassword } from '../../utils/password';
import { isValidEmail } from '../../utils/validation';
import { wait } from '../../utils/wait';

type Step = 'request' | 'sent' | 'reset' | 'done';

const headings: Record<Step, {title?: string;description?: string;}> = {
  request: { title: 'Forgot your password?', description: "Enter your work email and we'll send you a secure reset link." },
  sent: {},
  reset: { title: 'Choose a new password', description: 'Your reset link is valid for 30 minutes.' },
  done: {}
};

export function StaffForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('request');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const countdown = useCountdown(60, false);

  const rules = [...evaluatePassword(password), { label: 'Both passwords match', met: password.length > 0 && password === confirm }];
  const valid = rules.every((r) => r.met);

  const request = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setEmailError(email ? 'Enter a valid email, e.g. name@medilink.health.' : 'Enter your work email.');
      return;
    }
    setLoading(true);
    await wait(800);
    setLoading(false);
    countdown.restart();
    setStep('sent');
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setLoading(true);
    await wait(900);
    setLoading(false);
    setStep('done');
  };

  return (
    <AuthLayout
      audience="staff"
      title={headings[step].title}
      description={headings[step].description}
      below={
      step !== 'done' &&
      <Link to="/staff/login" className="font-semibold text-primary-700 hover:underline">
            Back to sign in
          </Link>

      }>
      
      {step === 'request' &&
      <form onSubmit={request} noValidate className="space-y-5">
          <Input
          label="Work email"
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setEmailError('');
          }}
          error={emailError}
          placeholder="name@medilink.health" />
        
          <Button type="submit" size="lg" fullWidth loading={loading}>
            Send reset link
          </Button>
        </form>
      }

      {step === 'sent' &&
      <div className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary-50 text-primary-600" aria-hidden>
            <MailCheckIcon className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink-900">Check your inbox</h1>
          <p className="mt-1.5 text-sm text-ink-600">
            If an account exists for <span className="font-semibold text-ink-900">{email}</span>, a reset link is on its way. It expires in 30 minutes.
          </p>
          <div className="mt-6 grid gap-2">
            <Button size="lg" fullWidth onClick={() => setStep('reset')}>
              Open reset link
            </Button>
            <Button
            variant="ghost"
            fullWidth
            disabled={countdown.left > 0}
            onClick={() => {
              countdown.restart();
              notify({ tone: 'info', title: 'Reset email sent again', description: email });
            }}>
            
              {countdown.left > 0 ? `Resend email in ${countdown.label}` : 'Resend email'}
            </Button>
          </div>
          <p className="mt-4 text-xs text-ink-500">Opening the link here simulates clicking it from your email.</p>
        </div>
      }

      {step === 'reset' &&
      <form onSubmit={reset} noValidate className="space-y-5">
          <PasswordInput label="New password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <PasswordInput label="Confirm new password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <PasswordRules rules={rules} />
          <Button type="submit" size="lg" fullWidth loading={loading} disabled={!valid}>
            Reset password
          </Button>
        </form>
      }

      {step === 'done' &&
      <div className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success-50 text-success-600" aria-hidden>
            <CircleCheckIcon className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink-900">Password updated</h1>
          <p className="mt-1.5 text-sm text-ink-600">You've been signed out of all other devices. Sign in with your new password.</p>
          <Button size="lg" fullWidth className="mt-6" onClick={() => navigate('/staff/login', { state: { email } })}>
            Back to sign in
          </Button>
        </div>
      }
    </AuthLayout>);

}