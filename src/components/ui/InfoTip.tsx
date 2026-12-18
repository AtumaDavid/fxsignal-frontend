import { useEffect, useId, useRef, useState } from 'react';

/** A small "?" that explains a term. Click or tap to open; works on mobile. */
export function InfoTip({
  children,
  label,
}: {
  children: string;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrap = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !wrap.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <span className="relative inline-flex" ref={wrap}>
      <button
        type="button"
        className="relative cursor-pointer text-ink-3 hover:text-ink aria-expanded:text-ink max-[760px]:before:absolute max-[760px]:before:left-1/2 max-[760px]:before:top-1/2 max-[760px]:before:h-11 max-[760px]:before:w-[max(100%,44px)] max-[760px]:before:-translate-x-1/2 max-[760px]:before:-translate-y-1/2 max-[760px]:before:content-['']"
        aria-label={`What is ${label}?`}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        ?
      </button>
      {open && (
        <span className="absolute left-1/2 top-[calc(100%+8px)] z-50 block w-[min(300px,80vw)] -translate-x-1/2 border border-line-strong bg-sheet px-3.5 py-3 text-left text-[12.5px] font-normal normal-case leading-[1.55] tracking-normal text-ink-2 shadow-[var(--shadow-pop)]" role="tooltip" id={id}>
          {children}
        </span>
      )}
    </span>
  );
}
