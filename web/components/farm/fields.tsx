"use client";
import { ChevronDown } from "lucide-react";

// Form controls in the same look as the slice 1 selects. Each shows its own error text.
type Common = { id: string; label: string; hint?: string; error?: string | null };

function Wrap({ id, label, hint, error, children }: Common & { children: React.ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const describedBy = (c: Common) =>
  [c.hint ? `${c.id}-hint` : null, c.error ? `${c.id}-error` : null].filter(Boolean).join(" ") || undefined;

export function TextField(
  props: Common & {
    value: string;
    onChange: (v: string) => void;
    type?: "text" | "email" | "password" | "number";
    inputMode?: "decimal" | "numeric";
    autoComplete?: string;
    maxLength?: number;
    required?: boolean;
    placeholder?: string;
  },
) {
  return (
    <Wrap {...props}>
      <input
        id={props.id}
        className="text-input"
        type={props.type ?? "text"}
        inputMode={props.inputMode}
        autoComplete={props.autoComplete}
        maxLength={props.maxLength}
        required={props.required}
        placeholder={props.placeholder}
        value={props.value}
        aria-invalid={props.error ? true : undefined}
        aria-describedby={describedBy(props)}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </Wrap>
  );
}

export function AreaField(props: Common & { value: string; onChange: (v: string) => void; maxLength: number }) {
  return (
    <Wrap {...props}>
      <textarea
        id={props.id}
        className="text-input"
        rows={3}
        maxLength={props.maxLength}
        value={props.value}
        aria-describedby={describedBy(props)}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </Wrap>
  );
}

export function SelectField(
  props: Common & {
    value: string;
    onChange: (v: string) => void;
    options: { value: string; label: string }[];
  },
) {
  return (
    <Wrap {...props}>
      <div className="select-box">
        <select
          id={props.id}
          value={props.value}
          aria-describedby={describedBy(props)}
          onChange={(e) => props.onChange(e.target.value)}
        >
          {props.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" />
      </div>
    </Wrap>
  );
}
