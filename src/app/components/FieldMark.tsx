/** The stepped FieldTrack monogram also reads at navigation-rail size. */
export function FieldMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d="M4 5h25l-4 6H11l-4 6H0L8 5Zm5 10h14l-4 6h-8l-5 8H0l9-14Z" />
    </svg>
  );
}
