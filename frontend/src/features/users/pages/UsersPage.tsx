import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CrudPage } from "@/components/common/CrudPage";
import type { DataTableColumn } from "@/components/common/DataTable";
import { useListControls } from "@/hooks/use-list-controls";
import { formatDateTime, getInitials } from "@/lib/utils/format";
import { ROLES, ROLE_LABELS, type Role } from "@/constants/roles";
import { userHooks } from "@/features/users/hooks";
import { UserFormDialog } from "@/features/users/components/UserFormDialog";
import type { User, UserInput } from "@/features/users/types";

const columns: DataTableColumn<User>[] = [
  {
    id: "user",
    header: "User",
    cell: (u) => (
      <div className="flex items-center gap-3">
        <Avatar className="h-9 w-9">
          <AvatarFallback>{getInitials(u.full_name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{u.full_name}</p>
          <p className="truncate text-xs text-muted-foreground">@{u.username}</p>
        </div>
      </div>
    ),
  },
  {
    id: "contact",
    header: "Contact",
    cell: (u) => (
      <div className="text-sm">
        <p className="text-foreground">{u.email}</p>
        <p className="text-xs text-muted-foreground">{u.phone ?? "—"}</p>
      </div>
    ),
  },
  { id: "role", header: "Role", cell: (u) => <Badge variant="info">{ROLE_LABELS[u.role]}</Badge> },
  {
    id: "last_login",
    header: "Last sign-in",
    cell: (u) => (u.last_login ? formatDateTime(u.last_login) : <span className="text-muted-foreground">Never</span>),
  },
  {
    id: "status",
    header: "Status",
    cell: (u) => <Badge variant={u.is_active ? "success" : "secondary"}>{u.is_active ? "Active" : "Inactive"}</Badge>,
  },
];

/** Staff account management. */
export default function UsersPage() {
  const [role, setRole] = useState<Role | "all">("all");
  const { search, setSearch, setPage, filters } = useListControls({
    extra: { role: role === "all" ? undefined : role },
  });

  const query = userHooks.useList(filters);
  const createMutation = userHooks.useCreate();
  const updateMutation = userHooks.useUpdate();
  const removeMutation = userHooks.useRemove();

  return (
    <CrudPage<User, UserInput>
      title="Users"
      description="Staff accounts and the access each one has."
      entityLabel="User"
      query={query}
      createMutation={createMutation}
      updateMutation={updateMutation}
      removeMutation={removeMutation}
      columns={columns}
      search={search}
      onSearchChange={setSearch}
      onPageChange={setPage}
      searchPlaceholder="Search name, username, or email…"
      getRowLabel={(u) => u.full_name}
      toolbarExtra={
        <Select
          value={role}
          onValueChange={(v) => {
            setRole(v as Role | "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="h-10 w-[190px]">
            <SelectValue placeholder="All roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            {(Object.values(ROLES) as Role[]).map((r) => (
              <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
      renderForm={(props) => <UserFormDialog {...props} />}
    />
  );
}
