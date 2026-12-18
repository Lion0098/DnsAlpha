export function Mark({ className = "size-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="14" fill="var(--color-surface-2)" />
      <circle cx="24" cy="24" r="14" fill="none" stroke="var(--color-primary)" strokeWidth="2.4" />
      <circle cx="24" cy="24" r="7" fill="none" stroke="var(--color-primary)" strokeWidth="2.4" />
      <circle cx="24" cy="24" r="2.4" fill="var(--color-primary)" />
    </svg>
  );
}
