import React, { useState } from 'react';
import { ArrowRightIcon, CheckIcon, CopyIcon, DownloadIcon } from 'lucide-react';
import { backupCodes, mfaSecret } from '../../data/accounts';
import { wait } from '../../utils/wait';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { Stepper } from '../ui/Stepper';
import { FakeQrCode } from './FakeQrCode';
import { OtpInput } from './OtpInput';

const steps = [{ label: 'Scan QR code' }, { label: 'Verify code' }, { label: 'Save backup codes' }];

export function MfaSetup({ email, onComplete }: {email: string;onComplete: () => void;}) {
  const [step, setStep] = useState(0);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<'key' | 'codes' | null>(null);
  const [saved, setSaved] = useState(false);

  const copy = async (text: string, what: 'key' | 'codes') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {

      // Clipboard may be blocked in embedded previews.
    }setCopied(what);
    window.setTimeout(() => setCopied(null), 2000);
  };

  const download = () => {
    const blob = new Blob([`MediLink Admin backup codes for ${email}\n\n${backupCodes.join('\n')}\n`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'medilink-backup-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await wait(800);
    setLoading(false);
    if (code === '000000') {
      setError("That code didn't match. Make sure your phone's time is set automatically.");
      setCode('');
      return;
    }
    setStep(2);
  };

  return (
    <div>
      <div className="mb-6">
        <Stepper steps={steps} current={step} />
      </div>

      {step === 0 &&
      <div className="space-y-6">
          <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
            <div className="mx-auto rounded-card border border-line p-2">
              <FakeQrCode />
            </div>
            <ol className="space-y-3 text-sm text-ink-700">
              <li>
                <span className="font-semibold text-ink-900">1.</span> Install Google Authenticator, Microsoft Authenticator or 1Password.
              </li>
              <li>
                <span className="font-semibold text-ink-900">2.</span> Tap “Add account” and scan this QR code.
              </li>
              <li>
                <span className="font-semibold text-ink-900">3.</span> Can't scan? Enter the setup key below instead.
              </li>
            </ol>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium text-ink-800">Setup key</p>
            <div className="flex items-center gap-2 rounded-lg border border-line bg-canvas py-1.5 pl-4 pr-1.5">
              <code className="flex-1 truncate font-mono text-sm tracking-wider text-ink-900">{mfaSecret}</code>
              <Button variant="outline" size="sm" onClick={() => copy(mfaSecret.replace(/\s/g, ''), 'key')} leftIcon={copied === 'key' ? <CheckIcon /> : <CopyIcon />}>
                {copied === 'key' ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </div>
          <Button size="lg" fullWidth rightIcon={<ArrowRightIcon />} onClick={() => setStep(1)}>
            I've added it
          </Button>
        </div>
      }

      {step === 1 &&
      <form onSubmit={verify} noValidate className="space-y-5">
          <p className="text-sm text-ink-600">Enter the 6-digit code now showing in your authenticator app for “MediLink Admin”.</p>
          <div>
            <OtpInput
            label="Authenticator code"
            value={code}
            onChange={(v) => {
              setCode(v);
              setError('');
            }}
            error={Boolean(error)} />
          
            {error &&
          <p className="mt-2 text-sm font-medium text-danger-700" role="alert">
                {error}
              </p>
          }
          </div>
          <Button type="submit" size="lg" fullWidth loading={loading} disabled={code.length < 6}>
            Verify code
          </Button>
          <button type="button" onClick={() => setStep(0)} className="py-1 text-sm font-semibold text-primary-700 hover:underline">
            Back to QR code
          </button>
        </form>
      }

      {step === 2 &&
      <div className="space-y-5">
          <p className="text-sm text-ink-600">
            If you lose your phone, each of these codes signs you in once. Store them in a password manager or print them. They won't be shown again.
          </p>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-card border border-line bg-canvas p-5" aria-label="Backup codes">
            {backupCodes.map((c) =>
          <li key={c} className="font-mono text-sm tracking-wider text-ink-900">
                {c}
              </li>
          )}
          </ul>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => copy(backupCodes.join('\n'), 'codes')} leftIcon={copied === 'codes' ? <CheckIcon /> : <CopyIcon />}>
              {copied === 'codes' ? 'Copied' : 'Copy all'}
            </Button>
            <Button variant="outline" onClick={download} leftIcon={<DownloadIcon />}>
              Download .txt
            </Button>
          </div>
          <Checkbox checked={saved} onChange={setSaved} label="I've stored these backup codes somewhere safe" />
          <Button size="lg" fullWidth disabled={!saved} onClick={onComplete}>
            Finish setup and sign in
          </Button>
        </div>
      }
    </div>);

}