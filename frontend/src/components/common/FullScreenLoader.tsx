import { Loader2 } from "lucide-react";

/** Centered full-viewport loading state used during session restore / route init. */
export function FullScreenLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-4 bg-background">
      <div className="flex items-center gap-3 text-primary">
        <Loader2 className="h-6 w-6 animate-spin" />
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}
