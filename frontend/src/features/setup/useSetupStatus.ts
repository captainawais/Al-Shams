import { useQuery } from "@tanstack/react-query";
import { setupService } from "./setup.service";

/**
 * Whether this install has completed the first-run wizard. Checked once at
 * app boot (see `SetupGate`) — cached for the session since it only ever
 * flips from false to true, never back.
 */
export function useSetupStatus() {
  return useQuery({
    queryKey: ["setup", "status"],
    queryFn: () => setupService.status(),
    staleTime: Infinity,
    retry: 1,
  });
}
