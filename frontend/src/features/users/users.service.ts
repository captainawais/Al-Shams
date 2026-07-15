import { createCrudService } from "@/lib/api/crud-service";
import { apiGet } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { buildRoleDefinitions, userStore } from "./users.mock";
import type { RoleDefinition, User, UserFilters, UserInput } from "./types";

/** User accounts — standard CRUD from the shared factory. */
export const usersService = createCrudService<User, UserInput, UserFilters>({
  endpoints: {
    collection: endpoints.users.root,
    detail: (id) => endpoints.users.detail(id),
  },
  mock: userStore,
});

/**
 * Roles and their permission grants. Read-only in this release: the backend
 * owns the authoritative RBAC matrix, and changing it is a privileged
 * operation we deliberately do not expose until the API defines it.
 */
export const rolesService = {
  list(): Promise<RoleDefinition[]> {
    if (env.useMocks) return buildRoleDefinitions();
    return apiGet<RoleDefinition[]>(endpoints.users.roles);
  },
};
