import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { DemoHint } from '../../components/auth/DemoHint';
import { PasswordInput } from '../../components/auth/PasswordInput';
import { PasswordRules } from '../../components/auth/PasswordRules';
import { Button } from '../../components/ui/Button';
import { TEMPORARY_PASSWORD } from '../../data/accounts';
import { notify } from '../../utils/notify';
import { evaluatePassword } from '../../utils/password';
import { wait } from '../../utils/wait';

export function StaffChangePassword() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = (location.state as {email?: string;} | null)?.email ?? 'n.silva@medilink.health';
  const [temp, setTemp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [tempError, setTempError] = useState('');
  const [loading, setLoading] = useState(false);

  const rules = [
  ...evaluatePassword(password),
  { label: 'Different from your temporary password', met: password.length > 0 && password !== temp },
  { label: 'Both new passwords match', met: password.length > 0 && password === confirm }];

  const valid = rules.every((r) => r.met) && temp.length > 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!temp) return setTempError('Enter the temporary password from your welcome email.');
    if (!valid) return;
    setLoading(true);
    await wait(900);
    setLoading(false);
    if (temp !== TEMPORARY_PASSWORD) {
      setTempError('That temporary password is incorrect.');
      return;
    }
    notify({ tone: 'success', title: 'Password updated', description: 'Sign in with your new password to continue.' });
    navigate('/staff/login', { state: { email } });
  };

  return (
    <AuthLayout
      audience="staff"
      title="Set a new password"
      description={
      <>
          <span className="font-semibold text-ink-900">{email}</span> was created with a temporary password. Choose your own to continue.
        </>
      }>
      
      <form onSubmit={submit} noValidate className="space-y-5">
        <PasswordInput
          label="Temporary password"
          required
          autoComplete="current-password"
          value={temp}
          onChange={(e) => {
            setTemp(e.target.value);
            setTempError('');
          }}
          error={tempError} />
        
        <div className="h-px bg-line" />
        <PasswordInput label="New password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <PasswordInput label="Confirm new password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <PasswordRules rules={rules} />
        <Button type="submit" size="lg" fullWidth loading={loading} disabled={!valid}>
          Update password
        </Button>
        <DemoHint>Temporary password: {TEMPORARY_PASSWORD}</DemoHint>
      </form>
    </AuthLayout>);

}