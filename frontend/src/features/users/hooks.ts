import { useQuery } from "@tanstack/react-query";
import { makeCrudHooks } from "@/lib/api/use-crud";
import { queryKeys } from "@/lib/api/query-keys";
import { rolesService, usersService } from "./users.service";
import type { User, UserFilters, UserInput } from "./types";

/** Standard CRUD hooks for staff accounts. */
export const userHooks = makeCrudHooks<User, UserInput, UserFilters>({
  service: usersService,
  keys: queryKeys.users,
  label: "User",
});

/** Roles with their permission grants and user counts. */
export function useRoles() {
  return useQuery({
    queryKey: ["roles"],
    queryFn: () => rolesService.list(),
  });
}
