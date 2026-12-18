import type { ReactNode } from 'react';
import { Icon, type IconName } from '../Icon';

export function Empty({
  icon,
  title,
  children,
  action,
}: {
  icon: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-1.5 px-[22px] py-10 text-center text-ink-2 [&_strong]:font-semibold [&_strong]:text-ink">
      <span className="mb-1 grid size-10 place-items-center border border-line-strong bg-paper-2 text-ink-2">
        <Icon name={icon} size={17} />
      </span>
      <h3 className="font-display text-[22px] font-medium tracking-[-0.015em] text-ink">{title}</h3>
      {children && <p className="max-w-[44ch] text-[13.5px] leading-[1.55] text-ink-3">{children}</p>}
      {action}
    </div>
  );
}

export function Spinner({ size = 14 }: { size?: number }) {
  return <Icon name="refresh" size={size} className="spin" />;
}
