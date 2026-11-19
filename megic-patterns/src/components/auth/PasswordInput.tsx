import React, { useState } from 'react';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { Input } from '../ui/Input';

type PasswordInputProps = Omit<React.ComponentPropsWithoutRef<typeof Input>, 'type' | 'rightSlot'>;

export function PasswordInput(props: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      rightSlot={
      <button
        type="button"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
        className="grid h-9 w-9 place-items-center rounded-md text-ink-500 transition-colors duration-150 hover:bg-canvas hover:text-ink-800">
        
          {visible ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
        </button>
      } />);


}