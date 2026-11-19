import React from 'react';
import { CreditCardIcon, LockIcon } from 'lucide-react';
import type { BookingFlow } from '../../../hooks/useBookingFlow';
import { Alert } from '../../ui/Alert';
import { Input } from '../../ui/Input';

const formatCard = (v: string) =>
v.
replace(/\D/g, '').
slice(0, 16).
replace(/(.{4})/g, '$1 ').
trim();

const formatExpiry = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

export function BookingPaymentStep({ flow }: {flow: BookingFlow;}) {
  const set = (k: keyof typeof flow.card, v: string) => flow.setCard({ ...flow.card, [k]: v });
  return (
    <div className="space-y-5">
      {flow.paymentError && <Alert tone="error" title="Payment didn’t go through">{flow.paymentError}</Alert>}
      <Input label="Name on card" required value={flow.card.name} onChange={(e) => set('name', e.target.value)} error={flow.errors.cardName} autoComplete="cc-name" />
      <Input
        label="Card number"
        required
        inputMode="numeric"
        autoComplete="cc-number"
        placeholder="1234 5678 9012 3456"
        leftIcon={<CreditCardIcon />}
        value={flow.card.number}
        onChange={(e) => set('number', formatCard(e.target.value))}
        error={flow.errors.cardNumber}
        className="tabular-nums" />
      
      <div className="grid grid-cols-2 gap-4">
        <Input label="Expiry" required inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" value={flow.card.expiry} onChange={(e) => set('expiry', formatExpiry(e.target.value))} error={flow.errors.cardExpiry} />
        <Input label="CVC" required inputMode="numeric" autoComplete="cc-csc" placeholder="123" maxLength={4} value={flow.card.cvc} onChange={(e) => set('cvc', e.target.value.replace(/\D/g, ''))} error={flow.errors.cardCvc} />
      </div>
      <p className="flex items-center gap-2 text-xs text-ink-500">
        <LockIcon className="h-3.5 w-3.5" aria-hidden />
        Payments are encrypted and processed by a PCI-compliant provider. MediLink never stores your card number.
      </p>
      <p className="rounded-lg border border-dashed border-line-strong bg-canvas px-3 py-2 text-xs text-ink-600">
        <span className="font-semibold text-ink-800">Demo · </span>Any 16-digit number works; one ending in 0002 is declined.
      </p>
    </div>);

}