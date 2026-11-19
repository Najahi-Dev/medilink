import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { DemoHint } from '../../components/auth/DemoHint';
import { PasswordInput } from '../../components/auth/PasswordInput';
import { SignedInPanel } from '../../components/auth/SignedInPanel';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { Input } from '../../components/ui/Input';
import { staffAccounts, superAdminAccounts } from '../../data/accounts';
import type { StaffAccount } from '../../types/medilink';
import { isValidEmail } from '../../utils/validation';
import { wait } from '../../utils/wait';

type FormError = 'invalid' | 'superAdmin' | null;

export function StaffLogin() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState((location.state as {email?: string;} | null)?.email ?? '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{email?: string;password?: string;}>({});
  const [formError, setFormError] = useState<FormError>(null);
  const [attempts, setAttempts] = useState(5);
  const [loading, setLoading] = useState(false);
  const [signedIn, setSignedIn] = useState<StaffAccount | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: typeof fieldErrors = {};
    if (!email.trim()) found.email = 'Enter your work email.';else
    if (!isValidEmail(email)) found.email = 'Enter a valid email, e.g. name@medilink.health.';
    if (!password) found.password = 'Enter your password.';
    setFieldErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    setLoading(true);
    await wait(800);
    setLoading(false);
    const normalized = email.trim().toLowerCase();
    if (superAdminAccounts.some((a) => a.email === normalized)) {
      setFormError('superAdmin');
      return;
    }
    const account = staffAccounts.find((a) => a.email === normalized);
    if (!account || password.length < 8) {
      setAttempts((a) => Math.max(0, a - 1));
      setFormError('invalid');
      return;
    }
    if (account.temporary) {
      navigate('/staff/change-password', { state: { email: account.email } });
      return;
    }
    setSignedIn(account);
  };

  if (signedIn) {
    return (
      <AuthLayout audience="staff">
        <SignedInPanel
          name={signedIn.name}
          role={signedIn.role}
          workspace={signedIn.workspace}
          onSignOut={() => {
            setSignedIn(null);
            setPassword('');
          }} />
        
      </AuthLayout>);

  }

  return (
    <AuthLayout audience="staff" title="Staff sign in" description="For doctors, reception staff and clinic admins.">
      <form onSubmit={submit} noValidate className="space-y-5">
        {formError === 'invalid' &&
        <Alert tone="error" title="Incorrect email or password">
            {attempts > 0 ?
          `${attempts} attempt${attempts === 1 ? '' : 's'} left before your account is locked for 15 minutes.` :
          'Your account is locked for 15 minutes. Contact your clinic admin if you need access sooner.'}
          </Alert>
        }
        {formError === 'superAdmin' &&
        <Alert tone="info" title="Super Admins sign in separately">
            This account uses the admin console with multi-factor sign-in.{' '}
            <Link to="/admin/login" className="font-semibold text-primary-700 hover:underline">
              Go to admin sign in
            </Link>
          </Alert>
        }
        <Input
          label="Work email"
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setFieldErrors((x) => ({ ...x, email: undefined }));
          }}
          error={fieldErrors.email}
          placeholder="name@medilink.health" />
        
        <PasswordInput
          label="Password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setFieldErrors((x) => ({ ...x, password: undefined }));
          }}
          error={fieldErrors.password}
          labelAction={
          <Link to="/staff/forgot-password" className="text-sm font-semibold text-primary-700 hover:underline">
              Forgot password?
            </Link>
          } />
        
        <Checkbox checked={remember} onChange={setRemember} label="Remember me on this device for 14 days" />
        <Button type="submit" size="lg" fullWidth loading={loading} disabled={attempts === 0}>
          {loading ? 'Signing in…' : 'Sign in'}
        </Button>
        <DemoHint>a.hart@medilink.health (doctor) or n.silva@medilink.health (temporary password), with any password of 8+ characters.</DemoHint>
      </form>
    </AuthLayout>);

}