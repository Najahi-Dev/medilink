import React from 'react';
import { toast } from 'sonner';
import { ToastCard, ToastTone } from '../components/ui/ToastCard';

interface NotifyOptions {
  tone: ToastTone;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function notify({ onAction, ...options }: NotifyOptions) {
  toast.custom(
    (id) =>
    <ToastCard
      {...options}
      onDismiss={() => toast.dismiss(id)}
      onAction={
      onAction ?
      () => {
        onAction();
        toast.dismiss(id);
      } :
      undefined
      } />,


    { duration: 4500 }
  );
}