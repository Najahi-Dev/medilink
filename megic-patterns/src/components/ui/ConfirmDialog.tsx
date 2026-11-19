import React, { useState } from 'react';
import { CalendarCheckIcon, TriangleAlertIcon } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from './Button';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  children?: React.ReactNode;
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel, cancelLabel = 'Go back', tone = 'primary', children }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const Icon = tone === 'danger' ? TriangleAlertIcon : CalendarCheckIcon;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : onClose}
      size="sm"
      title={title}
      description={description}
      icon={
      <span
        className={cn(
          'grid h-11 w-11 shrink-0 place-items-center rounded-full',
          tone === 'danger' ? 'bg-danger-50 text-danger-600' : 'bg-primary-50 text-primary-600'
        )}
        aria-hidden>
        
          <Icon className="h-5 w-5" />
        </span>
      }
      footer={
      <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={handleConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }>
      
      {children}
    </Modal>);

}