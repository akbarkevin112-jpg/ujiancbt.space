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
      <label htmlFor={id} className="block text-sm font-medium text-[var(--color-text)]">
        {label}
        {required && <span className="ml-0.5 text-red-400">*</span>}
      </label>
      {children}
      {hint && !error && (
        <p className="text-xs text-[var(--color-text-muted)]">{hint}</p>
      )}
      {error && (
        <p className="text-xs text-red-400">{error}</p>
      )}
    </div>
  );
}

/* ─── Input ─── */
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export function Input({ className, error, ...props }: InputProps) {
  return (
    <input
      className={clsx(
        "w-full rounded-[var(--radius-lg)] border bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] outline-none transition-colors duration-150",
        error
          ? "border-red-500/60 focus:border-red-500 focus:ring-1 focus:ring-red-500/40"
          : "border-[var(--color-border)] focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]/40",
        className
      )}
      {...props}
    />
  );
}

/* ─── Select ─── */
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export function Select({ className, error, children, ...props }: SelectProps) {
  return (
    <select
      className={clsx(
        "w-full appearance-none rounded-[var(--radius-lg)] border bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none transition-colors duration-150",
        error
          ? "border-red-500/60 focus:border-red-500 focus:ring-1 focus:ring-red-500/40"
          : "border-[var(--color-border)] focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]/40",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

/* ─── Textarea ─── */
interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export function Textarea({ className, error, ...props }: TextareaProps) {
  return (
    <textarea
      className={clsx(
        "w-full rounded-[var(--radius-lg)] border bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] outline-none transition-colors duration-150",
        error
          ? "border-red-500/60 focus:border-red-500 focus:ring-1 focus:ring-red-500/40"
          : "border-[var(--color-border)] focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]/40",
        className
      )}
      {...props}
    />
  );
}
