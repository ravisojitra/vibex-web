import { cn } from '@/lib/utils';
import { AlertCircle, Info, AlertTriangle, CheckCircle, Lightbulb } from 'lucide-react';
import type { ReactNode } from 'react';

type CalloutType = 'info' | 'warning' | 'error' | 'success' | 'tip';

interface CalloutProps {
  type?: CalloutType;
  title?: string;
  children: ReactNode;
}

const icons: Record<CalloutType, typeof Info> = {
  info: Info,
  warning: AlertTriangle,
  error: AlertCircle,
  success: CheckCircle,
  tip: Lightbulb,
};

const styles: Record<CalloutType, string> = {
  info: 'border-l-blue-500 bg-blue-500/5 dark:bg-blue-500/10',
  warning: 'border-l-amber-500 bg-amber-500/5 dark:bg-amber-500/10',
  error: 'border-l-red-500 bg-red-500/5 dark:bg-red-500/10',
  success: 'border-l-green-500 bg-green-500/5 dark:bg-green-500/10',
  tip: 'border-l-violet-500 bg-violet-500/5 dark:bg-violet-500/10',
};

const iconColors: Record<CalloutType, string> = {
  info: 'text-blue-500',
  warning: 'text-amber-500',
  error: 'text-red-500',
  success: 'text-green-500',
  tip: 'text-violet-500',
};

export function Callout({ type = 'info', title, children }: CalloutProps) {
  const Icon = icons[type];

  return (
    <div
      className={cn(
        'my-6 rounded-lg border border-border/50 border-l-4 p-4',
        styles[type]
      )}
    >
      <div className="flex items-start gap-3">
        <Icon className={cn('mt-0.5 size-5 shrink-0', iconColors[type])} />
        <div className="min-w-0 flex-1">
          {title && (
            <p className="mb-2 font-semibold text-foreground">{title}</p>
          )}
          <div className="text-sm leading-relaxed text-muted-foreground [&>p]:m-0 [&_code]:bg-background/50">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
