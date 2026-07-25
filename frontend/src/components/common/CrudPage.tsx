import * as React from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import type { UseMutationResult } from "@tanstack/react-query";
import { PageHeader } from "./PageHeader";
import { DataTable, type DataTableColumn } from "./DataTable";
import { Pagination } from "./Pagination";
import { RowActions, type RowAction } from "./RowActions";
import { ConfirmDialog } from "./ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useShortcutHandler } from "@/features/shortcuts/useShortcutHandler";
import type { ID } from "@/types/common";
import type { Page } from "@/lib/api/types";

/** Props passed to a resource's form dialog by CrudPage. */
export interface CrudFormProps<T, TInput> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  initial?: T;
  onSubmit: (values: TInput) => Promise<void>;
}

// Loose mutation result shapes so any makeCrudHooks output plugs in.
type AnyCreate<TInput> = UseMutationResult<unknown, unknown, TInput, unknown>;
type AnyUpdate<TInput> = UseMutationResult<unknown, unknown, { id: ID; input: Partial<TInput> }, unknown>;
type AnyRemove = UseMutationResult<unknown, unknown, ID, unknown>;

interface CrudPageProps<T extends { id: ID }, TInput> {
  title: string;
  description: string;
  entityLabel: string;
  /** Result of the resource's useList(filters) hook. */
  query: {
    data?: Page<T>;
    isLoading: boolean;
    isError: boolean;
    error: unknown;
  };
  createMutation: AnyCreate<TInput>;
  updateMutation: AnyUpdate<TInput>;
  removeMutation: AnyRemove;
  columns: DataTableColumn<T>[];
  /** Renders the create/edit dialog. */
  renderForm: (props: CrudFormProps<T, TInput>) => React.ReactNode;
  /** Controlled search value + setter (CrudPage debounces internally). */
  search: string;
  onSearchChange: (value: string) => void;
  onPageChange: (page: number) => void;
  searchPlaceholder?: string;
  getRowLabel?: (row: T) => string;
  /** Extra toolbar content (filters) rendered next to search. */
  toolbarExtra?: React.ReactNode;
  /** Hide the built-in edit/delete row actions (read-only resources). */
  readOnly?: boolean;
  /** Navigate on row click (e.g. open a detail page). */
  onRowClick?: (row: T) => void;
  /** Additional row actions prepended before Edit/Delete. */
  extraRowActions?: (row: T) => RowAction[];
  /**
   * Registers this page's "new" action under a shortcut id from
   * `features/shortcuts/registry.ts` (e.g. `"inventory.newProduct"`), so
   * Settings → Keyboard Shortcuts' binding opens the create dialog while
   * this page is mounted. Omit for pages with no assigned shortcut.
   */
  newShortcutId?: string;
}

/**
 * Generic list-with-CRUD page. Owns the table, search, pagination, the
 * create/edit dialog lifecycle, and delete confirmation — so each resource page
 * only supplies its columns and form. This is the backbone of every catalog and
 * master-data screen, guaranteeing identical UX and zero duplicated wiring.
 */
export function CrudPage<T extends { id: ID }, TInput>({
  title,
  description,
  entityLabel,
  query,
  createMutation,
  updateMutation,
  removeMutation,
  columns,
  renderForm,
  search,
  onSearchChange,
  onPageChange,
  searchPlaceholder,
  getRowLabel,
  toolbarExtra,
  readOnly = false,
  onRowClick,
  extraRowActions,
  newShortcutId,
}: CrudPageProps<T, TInput>) {
  const { t } = useTranslation();
  const [dialog, setDialog] = React.useState<{ open: boolean; mode: "create" | "edit"; entity?: T }>({
    open: false,
    mode: "create",
  });
  const [deleteTarget, setDeleteTarget] = React.useState<T | null>(null);

  const openCreate = React.useCallback(
    () => setDialog({ open: true, mode: "create", entity: undefined }),
    []
  );
  const openEdit = (entity: T) => setDialog({ open: true, mode: "edit", entity });
  useShortcutHandler(readOnly ? undefined : newShortcutId, openCreate);

  const handleSubmit = async (values: TInput) => {
    if (dialog.mode === "edit" && dialog.entity) {
      await updateMutation.mutateAsync({ id: dialog.entity.id, input: values });
    } else {
      await createMutation.mutateAsync(values);
    }
    setDialog((d) => ({ ...d, open: false }));
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await removeMutation.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
  };

  const actionColumn: DataTableColumn<T> = {
    id: "actions",
    header: "",
    align: "right",
    cellClassName: "w-10",
    cell: (row) => (
      <RowActions
        actions={[
          ...(extraRowActions?.(row) ?? []),
          { label: t("edit"), icon: <Pencil />, onClick: () => openEdit(row) },
          { label: t("delete"), icon: <Trash2 />, onClick: () => setDeleteTarget(row), destructive: true },
        ]}
      />
    ),
  };

  const allColumns = readOnly ? columns : [...columns, actionColumn];

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          !readOnly && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> {t("new", { entity: entityLabel })}
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder ?? t("searchPlaceholder", { entity: entityLabel.toLowerCase() })}
            className="pl-9"
          />
        </div>
        {toolbarExtra}
      </div>

      {query.isError ? (
        <Card className="p-8 text-center text-sm text-destructive">
          {query.error instanceof Error
            ? query.error.message
            : t("failedToLoad", { entity: `${entityLabel.toLowerCase()}s` })}
        </Card>
      ) : (
        <div className="space-y-2">
          <DataTable
            columns={allColumns}
            data={query.data?.items ?? []}
            loading={query.isLoading}
            getRowId={(row) => row.id}
            onRowClick={onRowClick}
            emptyTitle={t("noResultsFound", { entity: `${entityLabel.toLowerCase()}s` })}
            emptyDescription={t("tryAdjustingSearch")}
            emptyAction={
              !readOnly && (
                <Button onClick={openCreate} size="sm">
                  <Plus className="h-4 w-4" /> {t("new", { entity: entityLabel })}
                </Button>
              )
            }
          />
          {query.data && (
            <Pagination
              page={query.data.page}
              pageSize={query.data.pageSize}
              total={query.data.total}
              totalPages={query.data.totalPages}
              onPageChange={onPageChange}
            />
          )}
        </div>
      )}

      {dialog.open &&
        renderForm({
          open: dialog.open,
          onOpenChange: (open) => setDialog((d) => ({ ...d, open })),
          mode: dialog.mode,
          initial: dialog.entity,
          onSubmit: handleSubmit,
        })}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t("deleteConfirmTitle", { entity: entityLabel.toLowerCase() })}
        description={
          <Trans
            i18nKey="deleteConfirmDescription"
            values={{
              name: deleteTarget && getRowLabel ? getRowLabel(deleteTarget) : t("thisRecord"),
            }}
            components={{ bold: <span className="font-medium text-foreground" /> }}
          />
        }
        destructive
        confirmLabel={t("delete")}
        loading={removeMutation.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
