import React, { useState } from 'react';
import { ShieldCheckIcon } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { DemoHint } from '../../components/auth/DemoHint';
import { MfaSetup } from '../../components/auth/MfaSetup';
import { OtpInput } from '../../components/auth/OtpInput';
import { PasswordInput } from '../../components/auth/PasswordInput';
import { SignedInPanel } from '../../components/auth/SignedInPanel';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { backupCodes, superAdminAccounts } from '../../data/accounts';
import { isValidEmail } from '../../utils/validation';
import { wait } from '../../utils/wait';

type Step = 'credentials' | 'mfa' | 'backup' | 'setup' | 'done';

const headings: Record<Step, {title?: string;description?: string;}> = {
  credentials: { title: 'Super Admin sign in', description: 'Step 1 of 2: your email and password. An authenticator code comes next.' },
  mfa: { title: 'Two-factor verification', description: 'Open your authenticator app and enter the 6-digit code for MediLink Admin.' },
  backup: { title: 'Use a backup code', description: 'Enter one of the 10 backup codes you saved when you set up MFA. Each code works once.' },
  setup: { title: 'Set up two-factor sign-in', description: 'Required for every Super Admin. This takes about a minute.' },
  done: {}
};

export function SuperAdminLogin() {
  const [step, setStep] = useState<Step>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [credError, setCredError] = useState('');
  const [code, setCode] = useState('');
  const [backup, setBackup] = useState('');
  const [codeError, setCodeError] = useState('');
  const [loading, setLoading] = useState(false);

  const account = superAdminAccounts.find((a) => a.email === email.trim().toLowerCase());

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email) || !password) {
      setCredError('Enter your admin email and password.');
      return;
    }
    setLoading(true);
    await wait(800);
    setLoading(false);
    if (!account || password.length < 8) {
      setCredError('Incorrect email or password.');
      return;
    }
    setCredError('');
    setStep(account.mfaEnrolled ? 'mfa' : 'setup');
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await wait(800);
    setLoading(false);
    if (code === '000000') {
      setCodeError("That code didn't work. Codes refresh every 30 seconds; use the current one.");
      setCode('');
      return;
    }
    setStep('done');
  };

  const verifyBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = backup.trim().toUpperCase();
    setLoading(true);
    await wait(700);
    setLoading(false);
    if (!backupCodes.includes(normalized)) {
      setCodeError("That backup code isn't valid or has already been used.");
      return;
    }
    setStep('done');
  };

  if (step === 'done') {
    return (
      <AuthLayout audience="admin">
        <SignedInPanel
          name={account?.name ?? 'Super Admin'}
          role="Super Admin"
          workspace="All branches"
          onSignOut={() => {
            setStep('credentials');
            setPassword('');
            setCode('');
          }} />
        
      </AuthLayout>);

  }

  return (
    <AuthLayout audience="admin" wide={step === 'setup'} title={headings[step].title} description={headings[step].description}>
      {step === 'credentials' &&
      <form onSubmit={signIn} noValidate className="space-y-5">
          {credError && <Alert tone="error" title={credError} />}
          <Input label="Admin email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@medilink.health" />
          <PasswordInput label="Password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" size="lg" fullWidth loading={loading}>
            Continue
          </Button>
          <DemoHint>d.ortiz@medilink.health (MFA enrolled) or s.fernando@medilink.health (first-time setup), any password of 8+ characters.</DemoHint>
        </form>
      }

      {step === 'mfa' &&
      <form onSubmit={verifyCode} noValidate className="space-y-5">
          <div className="flex items-center gap-3 rounded-lg bg-canvas px-4 py-3 text-sm text-ink-700">
            <ShieldCheckIcon className="h-5 w-5 shrink-0 text-primary-600" aria-hidden />
            Signing in as <span className="font-semibold text-ink-900">{email}</span>
          </div>
          <div>
            <OtpInput
            label="Authenticator code"
            value={code}
            onChange={(v) => {
              setCode(v);
              setCodeError('');
            }}
            error={Boolean(codeError)} />
          
            {codeError &&
          <p className="mt-2 text-sm font-medium text-danger-700" role="alert">
                {codeError}
              </p>
          }
          </div>
          <Button type="submit" size="lg" fullWidth loading={loading} disabled={code.length < 6}>
            Verify and sign in
          </Button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <button
            type="button"
            onClick={() => {
              setStep('backup');
              setCodeError('');
            }}
            className="py-1 font-semibold text-primary-700 hover:underline">
            
              Use a backup code instead
            </button>
            <button type="button" onClick={() => setStep('credentials')} className="py-1 text-ink-600 hover:text-ink-900">
              Back
            </button>
          </div>
          <DemoHint>Any 6 digits verify. Enter 000000 to see the error state.</DemoHint>
        </form>
      }

      {step === 'backup' &&
      <form onSubmit={verifyBackup} noValidate className="space-y-5">
          <Input
          label="Backup code"
          required
          autoComplete="one-time-code"
          placeholder="XXXX-XXXX"
          maxLength={9}
          value={backup}
          onChange={(e) => {
            setBackup(e.target.value.toUpperCase());
            setCodeError('');
          }}
          error={codeError}
          className="font-mono text-base tracking-widest" />
        
          <Button type="submit" size="lg" fullWidth loading={loading} disabled={backup.trim().length < 9}>
            Verify backup code
          </Button>
          <button
          type="button"
          onClick={() => {
            setStep('mfa');
            setCodeError('');
          }}
          className="py-1 text-sm font-semibold text-primary-700 hover:underline">
          
            Use authenticator code instead
          </button>
          <DemoHint>Try 4F7K-9QZD.</DemoHint>
        </form>
      }

      {step === 'setup' && <MfaSetup email={email} onComplete={() => setStep('done')} />}
    </AuthLayout>);

}