import React, { useState } from 'react';
import { CheckIcon, CopyIcon } from 'lucide-react';
import { formatPatientId } from '../../utils/validation';
import { Button } from '../ui/Button';

export function PatientIdCard({ id }: {id: string;}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
    } catch {

      // Clipboard can be blocked in embedded previews; the ID stays visible to copy manually.
    }setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-card border border-primary-200 bg-primary-50 px-5 py-6 text-center">
      <p className="text-sm font-medium text-primary-800">Your Patient ID</p>
      <p className="mt-2 text-4xl font-semibold tabular-nums tracking-[0.14em] text-ink-900 sm:text-5xl" aria-label={`Patient ID ${id.split('').join(' ')}`}>
        {formatPatientId(id)}
      </p>
      <Button variant="outline" size="sm" className="mt-4" onClick={copy} leftIcon={copied ? <CheckIcon /> : <CopyIcon />}>
        {copied ? 'Copied' : 'Copy ID'}
      </Button>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Patient ID copied to clipboard' : ''}
      </span>
    </div>);

}