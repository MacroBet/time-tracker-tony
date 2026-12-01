"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { createPortal } from "react-dom";

function NavigationStatus({ label }: { label?: string }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return createPortal(
    <span
      role="status"
      className="pointer-events-none fixed inset-x-0 top-3 z-[105] mx-auto flex w-max max-w-[calc(100vw-2rem)] items-center gap-2 rounded-lg bg-[#183d32] px-4 py-2 text-sm font-medium text-white shadow-lg"
    >
      <span
        aria-hidden="true"
        className="size-3.5 shrink-0 rounded-full border-2 border-white/40 border-t-white motion-safe:animate-spin"
      />
      Opening {label ?? "workspace"}…
    </span>,
    document.body,
  );
}

/** Prefetching a register from the lean Overview would transfer its complete workspace before activation. */
export default function WorkspaceLink({
  pendingLabel,
  ...props
}: ComponentProps<typeof Link> & { pendingLabel?: string }) {
  const overview = usePathname() === "/overview";
  if (!overview) return <Link {...props} />;
  return (
    <Link {...props} prefetch={false}>
      {props.children}
      <NavigationStatus label={pendingLabel} />
    </Link>
  );
}
