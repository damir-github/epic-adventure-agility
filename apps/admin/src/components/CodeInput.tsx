import { useState } from "react";

const LENGTH = 6;

/**
 * Six-digit code field drawn as six boxes (`.code6` in the admin mockup). One real input lies
 * over the boxes, so typing, pasting, autofill (`one-time-code`) and screen readers all work.
 */
export function CodeInput({
  value,
  onChange,
  label,
  autoFocus,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  autoFocus?: boolean;
  disabled?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const focusIndex = Math.min(value.length, LENGTH - 1);

  return (
    <div className="code6">
      {Array.from({ length: LENGTH }, (_, i) => (
        <span key={i} className={focused && i === focusIndex ? "focus" : undefined}>
          {value[i] ?? ""}
        </span>
      ))}
      <input
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, LENGTH))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={LENGTH}
        autoFocus={autoFocus}
        disabled={disabled}
        required
      />
    </div>
  );
}

export const CODE_LENGTH = LENGTH;
