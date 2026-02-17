import { Children, cloneElement, isValidElement, type ReactNode } from 'react';

interface StepProps {
  number?: number;
  title: string;
  children: ReactNode;
}

export function Step({ number, title, children }: StepProps) {
  return (
    <div className="relative pb-8 pl-10 last:pb-0">
      {/* Connector line */}
      <div className="absolute bottom-0 left-[15px] top-8 w-px bg-border last:hidden" />

      {/* Step number */}
      {number !== undefined && (
        <div className="absolute left-0 flex size-8 items-center justify-center rounded-full bg-brand text-sm font-semibold text-brand-foreground">
          {number}
        </div>
      )}

      {/* Content */}
      <div>
        <h4 className="mb-2 font-semibold text-foreground">{title}</h4>
        <div className="text-sm text-muted-foreground [&>p]:mt-2 [&>p:first-child]:mt-0 [&_pre]:my-3">
          {children}
        </div>
      </div>
    </div>
  );
}

interface StepsProps {
  children: ReactNode;
}

export function Steps({ children }: StepsProps) {
  let stepNumber = 0;

  const numberedChildren = Children.map(children, (child) => {
    if (isValidElement<StepProps>(child)) {
      // Check if it's a Step component by checking the displayName or function name
      const componentType = child.type as { displayName?: string; name?: string };
      if (
        componentType === Step ||
        componentType.displayName === 'Step' ||
        componentType.name === 'Step'
      ) {
        stepNumber++;
        return cloneElement(child, {
          number: child.props.number ?? stepNumber,
        });
      }
    }
    return child;
  });

  return <div className="my-6">{numberedChildren}</div>;
}

Step.displayName = 'Step';
Steps.displayName = 'Steps';
