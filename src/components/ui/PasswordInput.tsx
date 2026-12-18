import { useId, useState } from 'react';

function strength(value: string) {
  if (!value) return 0;
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value) && /[^A-Za-z0-9]/.test(value)) score += 1;
  return Math.max(1, score);
}

const LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];

export function PasswordInput({
  value,
  onChange,
  autoComplete,
  placeholder,
  showStrength = false,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  placeholder?: string;
  showStrength?: boolean;
  id?: string;
}) {
  const [visible, setVisible] = useState(false);
  const hintId = useId();
  const score = strength(value);
  return (
    <>
      <div className="relative [&>.input]:w-full [&>.input]:pr-16">
        <input
          id={id}
          className="input"
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-describedby={showStrength ? hintId : undefined}
          required
        />
        <button
          type="button"
          className="absolute right-1.5 top-1/2 h-7 -translate-y-1/2 cursor-pointer px-2 text-[12.5px] font-semibold text-ink-3 hover:bg-paper-2 hover:text-ink max-[760px]:min-h-11 max-[760px]:min-w-11 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
      {showStrength && value && (
        <>
          <div className="mt-0.5 grid grid-cols-4 gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <i
                key={n}
                className={`h-[3px] ${
                  n > score
                    ? 'bg-[var(--surface-3)]'
                    : score === 1
                      ? 'bg-vermilion'
                      : score === 2
                        ? 'bg-flat'
                        : 'bg-cobalt'
                }`}
              />
            ))}
          </div>
          <small id={hintId}>
            {value.length < 8
              ? `${8 - value.length} more characters needed`
              : `${LABELS[score]} password`}
          </small>
        </>
      )}
    </>
  );
}
