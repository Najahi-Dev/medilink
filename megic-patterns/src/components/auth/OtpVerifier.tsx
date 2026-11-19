import React, { useState } from 'react';
import { CheckIcon, MailIcon, MessageSquareIcon } from 'lucide-react';
import { useCountdown } from '../../hooks/useCountdown';
import { cn } from '../../utils/cn';
import { notify } from '../../utils/notify';
import { maskEmail, maskMobile } from '../../utils/validation';
import { wait } from '../../utils/wait';
import { Button } from '../ui/Button';
import { DemoHint } from './DemoHint';
import { OtpInput } from './OtpInput';

type Method = 'sms' | 'email';

interface OtpVerifierProps {
  email: string;
  mobile: string;
  submitLabel: string;
  onVerified: () => void;
}

export function OtpVerifier({ email, mobile, submitLabel, onVerified }: OtpVerifierProps) {
  const [stage, setStage] = useState<'choose' | 'enter'>('choose');
  const [method, setMethod] = useState<Method>('sms');
  const [sending, setSending] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [attempts, setAttempts] = useState(3);
  const countdown = useCountdown(30, false);

  const target = method === 'sms' ? maskMobile(mobile) : maskEmail(email);
  const methods = [
  { id: 'sms' as const, icon: MessageSquareIcon, title: 'Text message', detail: maskMobile(mobile) },
  { id: 'email' as const, icon: MailIcon, title: 'Email', detail: maskEmail(email) }];


  const send = async () => {
    setSending(true);
    await wait(700);
    setSending(false);
    setCode('');
    setError('');
    setAttempts(3);
    setStage('enter');
    countdown.restart();
  };

  const resend = () => {
    setCode('');
    setError('');
    setAttempts(3);
    countdown.restart();
    notify({ tone: 'info', title: 'New code sent', description: `Sent to ${target}. Earlier codes no longer work.` });
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length < 6) {
      setError('Enter all 6 digits.');
      return;
    }
    setVerifying(true);
    await wait(800);
    setVerifying(false);
    if (code === '000000') {
      const left = attempts - 1;
      setAttempts(left);
      setCode('');
      setError(left > 0 ? `That code doesn't match. ${left} attempt${left === 1 ? '' : 's'} left.` : 'Too many incorrect attempts. Request a new code.');
      return;
    }
    onVerified();
  };

  if (stage === 'choose') {
    return (
      <div className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink-800">Where should we send your code?</legend>
          <div className="space-y-2.5">
            {methods.map((m) => {
              const selected = method === m.id;
              const Icon = m.icon;
              return (
                <label
                  key={m.id}
                  className={cn(
                    'flex min-h-[64px] cursor-pointer items-center gap-3 rounded-card border p-4 transition-colors duration-150 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-primary-500/25',
                    selected ? 'border-primary-600 bg-primary-50' : 'border-line-strong hover:border-ink-300'
                  )}>
                  
                  <input type="radio" name="otp-method" value={m.id} checked={selected} onChange={() => setMethod(m.id)} className="sr-only" />
                  <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-lg', selected ? 'bg-white text-primary-600' : 'bg-canvas text-ink-500')} aria-hidden>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink-900">{m.title}</span>
                    <span className="block truncate text-sm tabular-nums text-ink-600">{m.detail}</span>
                  </span>
                  <span
                    className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full border-2', selected ? 'border-primary-600 bg-primary-600 text-white' : 'border-line-strong')}
                    aria-hidden>
                    
                    {selected && <CheckIcon className="h-3 w-3" strokeWidth={3} />}
                  </span>
                </label>);

            })}
          </div>
        </fieldset>
        <Button size="lg" fullWidth loading={sending} onClick={send}>
          {sending ? 'Sending code…' : 'Send code'}
        </Button>
      </div>);

  }

  return (
    <form onSubmit={verify} noValidate className="space-y-5">
      <p className="text-sm text-ink-600">
        Enter the 6-digit code sent to <span className="font-semibold tabular-nums text-ink-900">{target}</span>. It expires in 10 minutes.
      </p>
      <div>
        <OtpInput
          label="One-time code"
          value={code}
          onChange={(v) => {
            setCode(v);
            if (error) setError('');
          }}
          error={Boolean(error)}
          disabled={attempts === 0} />
        
        {error &&
        <p className="mt-2 text-sm font-medium text-danger-700" role="alert">
            {error}
          </p>
        }
      </div>
      <Button type="submit" size="lg" fullWidth loading={verifying} disabled={code.length < 6 || attempts === 0}>
        {verifying ? 'Verifying…' : submitLabel}
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        {countdown.left > 0 ?
        <p className="text-ink-500" aria-live="polite">
            Resend code in <span className="font-semibold tabular-nums text-ink-700">{countdown.label}</span>
          </p> :

        <button type="button" onClick={resend} className="rounded-md py-1 font-semibold text-primary-700 hover:underline">
            Resend code
          </button>
        }
        <button
          type="button"
          onClick={() => {
            setStage('choose');
            setCode('');
            setError('');
          }}
          className="rounded-md py-1 font-semibold text-primary-700 hover:underline">
          
          Change method
        </button>
      </div>
      <DemoHint>Any 6 digits verify. Enter 000000 to see the error state.</DemoHint>
    </form>);

}