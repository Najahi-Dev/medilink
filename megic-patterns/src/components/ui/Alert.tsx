import React from "react";
import { CircleAlertIcon, CircleCheckIcon, InfoIcon, TriangleAlertIcon, BoxIcon } from "lucide-react";
import { cn } from "../../utils/cn";
type AlertTone = 'info' | 'success' | 'warning' | 'error';
interface AlertProps {
  tone?: AlertTone;
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  icon?: BoxIcon;
  className?: string;
}
const toneStyles: Record<AlertTone, {
  box: string;
  icon: string;
  Icon: BoxIcon;
}> = {
  info: {
    box: 'border-primary-200 bg-primary-50',
    icon: 'text-primary-600',
    Icon: InfoIcon
  },
  success: {
    box: 'border-success-600/25 bg-success-50',
    icon: 'text-success-600',
    Icon: CircleCheckIcon
  },
  warning: {
    box: 'border-pending-dot/40 bg-warning-50',
    icon: 'text-warning-600',
    Icon: TriangleAlertIcon
  },
  error: {
    box: 'border-danger-600/25 bg-danger-50',
    icon: 'text-danger-600',
    Icon: CircleAlertIcon
  }
};
export function Alert({
  tone = 'info',
  title,
  children,
  actions,
  icon,
  className
}: AlertProps) {
  const style = toneStyles[tone];
  const Icon = icon ?? style.Icon;
  return <div role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-card border p-4', style.box, className)}>
      <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', style.icon)} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink-900">{title}</p>
        {children && <div className="mt-0.5 text-sm text-ink-700">{children}</div>}
        {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>;
}