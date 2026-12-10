import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn("size-8", className)} aria-hidden>
      <rect width="512" height="512" rx="128" className="fill-primary" />
      <path d="M164 262a92 92 0 0 1 184 0z" className="fill-primary-foreground" />
      <rect x="124" y="284" width="264" height="22" rx="11" className="fill-primary-foreground" />
      <rect x="190" y="330" width="132" height="22" rx="11" className="fill-primary-foreground" opacity="0.55" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <Logo className="size-7" />
      <span className="font-display font-semibold tracking-tight text-[19px]">Dayline</span>
    </span>
  );
}
