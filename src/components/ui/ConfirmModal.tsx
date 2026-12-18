import { useEffect, useRef } from 'react';
import { Icon } from '../Icon';
import { Spinner } from './Empty';

interface ConfirmModalProps {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirmation dialog. Use this instead of window.confirm /
 * window.alert so the copy is readable, keyboard-safe and styled like the
 * rest of the app. Closes on Escape, backdrop click, or Cancel.
 */
export function ConfirmModal({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancelRef.current();
    };
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, []);

  return (
    <>
      <div
        data-no-ptr
        className="fixed inset-0 z-[120] animate-[fade-in_140ms_ease] bg-ink/60"
        onClick={() => {
          if (!busy) onCancel();
        }}
      />
      <div
        className="fixed left-1/2 top-1/2 z-[130] w-[min(440px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 animate-[modal-in_160ms_cubic-bezier(0.2,0.8,0.2,1)] border border-line-strong border-t-2 border-t-amber bg-sheet text-ink shadow-[var(--shadow-pop)]"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <h2 id="confirm-title" className="font-display text-[24px] font-medium leading-[1.15] tracking-[-0.015em] text-ink">{title}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close dialog"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
        <p id="confirm-message" className="px-5 pt-2 text-[14.5px] leading-[1.6] text-ink-2">
          {message}
        </p>
        <div className="flex justify-end gap-2 p-5">
          <button
            ref={cancelRef}
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy && <Spinner />} {confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}
