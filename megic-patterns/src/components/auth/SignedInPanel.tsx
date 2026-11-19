import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightIcon, CircleCheckIcon } from 'lucide-react';
import { Button } from '../ui/Button';

interface SignedInPanelProps {
  name: string;
  role: string;
  workspace: string;
  onSignOut: () => void;
}

export function SignedInPanel({ name, role, workspace, onSignOut }: SignedInPanelProps) {
  const navigate = useNavigate();
  return (
    <div className="text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success-50 text-success-600" aria-hidden>
        <CircleCheckIcon className="h-7 w-7" />
      </span>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink-900">You're signed in</h1>
      <p className="mt-1 text-base font-medium text-ink-800">{name}</p>
      <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-sm font-semibold text-primary-700">
        {role} · {workspace}
      </p>
      <div className="mt-6 grid gap-2">
        <Button size="lg" fullWidth rightIcon={<ArrowRightIcon />} onClick={() => navigate(role === 'Doctor' ? '/doctor' : '/design-system#app-shell')}>
          Open dashboard
        </Button>
        <Button variant="ghost" fullWidth onClick={onSignOut}>
          Sign out
        </Button>
      </div>
    </div>);

}