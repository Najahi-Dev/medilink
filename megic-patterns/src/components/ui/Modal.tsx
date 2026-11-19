import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { XIcon } from 'lucide-react';
import { cn } from '../../utils/cn';
import { EASE_OUT } from '../../utils/motion';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md';
}

export function Modal({ open, onClose, title, description, icon, children, footer, size = 'md' }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    const t = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>('[data-autofocus], input, button')?.focus();
    }, 40);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      window.clearTimeout(t);
      previous?.focus();
    };
  }, [open]);

  return createPortal(
    <AnimatePresence>
      {open &&
      <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <motion.div
          className="absolute inset-0 bg-ink-900/40"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          onClick={onClose}
          aria-hidden />
        
          <motion.div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descId : undefined}
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          className={cn('relative w-full rounded-card bg-white shadow-pop', size === 'sm' ? 'max-w-md' : 'max-w-lg', !footer && 'pb-6')}>
          
            <div className="flex items-start gap-4 px-6 pt-6">
              {icon}
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="text-lg font-semibold text-ink-900">
                  {title}
                </h2>
                {description &&
              <p id={descId} className="mt-1 text-sm leading-relaxed text-ink-600">
                    {description}
                  </p>
              }
              </div>
              <button
              type="button"
              aria-label="Close dialog"
              onClick={onClose}
              className="-mr-2 -mt-2 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-ink-500 transition-colors duration-150 hover:bg-canvas hover:text-ink-900">
              
                <XIcon className="h-5 w-5" />
              </button>
            </div>
            {children && <div className="px-6 pt-5">{children}</div>}
            {footer &&
          <div className="mt-6 flex flex-col-reverse gap-2 rounded-b-card border-t border-line bg-canvas px-6 py-4 sm:flex-row sm:justify-end">
                {footer}
              </div>
          }
          </motion.div>
        </div>
      }
    </AnimatePresence>,
    document.body
  );
}