import React from "react";
import clsx from "clsx";

/* ─── Form Field ─── */
interface FormFieldProps {
  label: string;
  id: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FormField({ label, id, error, hint, required, children, className }: FormFieldProps) {
  return (
    <div className={clsx("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold text-[var(--color-text)]">
        {label}
        {required && <span className="ml-0.5 text-[var(--color-danger-fg)]">*</span>}
      </label>
      {children}
      {hint && !error && (
        <p className="text-xs text-[var(--color-text-muted)]">{hint}</p>
      )}
      {error && (
        <p className="text-xs text-[var(--color-danger-fg)]">{error}</p>
      )}
    </div>
  );
}

const baseControl =
  "w-full rounded-[var(--radius-lg)] border bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] outline-none transition-colors duration-150";

const controlState = (error?: boolean) =>
  error
    ? "border-[var(--color-danger)]/60 focus:border-[var(--color-danger)] focus:ring-1 focus:ring-[var(--color-danger)]/40"
    : "border-[var(--color-border-light)] focus:border-[var(--color-accent-light)] focus:ring-1 focus:ring-[var(--color-accent-light)]/40";

/* ─── Input ─── */
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export function Input({ className, error, ...props }: InputProps) {
  return <input className={clsx(baseControl, controlState(error), className)} {...props} />;
}

/* ─── Select ─── */
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export function Select({ className, error, children, ...props }: SelectProps) {
  return (
    <div className="relative">
      <select
        className={clsx(baseControl, "appearance-none pr-10", controlState(error), className)}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="currentColor"
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
      >
        <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
      </svg>
    </div>
  );
}

/* ─── Textarea ─── */
interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export function Textarea({ className, error, ...props }: TextareaProps) {
  return <textarea className={clsx(baseControl, controlState(error), className)} {...props} />;
}
