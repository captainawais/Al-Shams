import * as React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "./EmptyState";
import { cn } from "@/lib/utils/cn";

/** Column definition for the generic DataTable. */
export interface DataTableColumn<T> {
  /** Stable column id. */
  id: string;
  header: React.ReactNode;
  /** Cell renderer; receives the row and its index. */
  cell: (row: T, index: number) => React.ReactNode;
  align?: "left" | "right" | "center";
  headerClassName?: string;
  cellClassName?: string;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  loading?: boolean;
  /** Number of skeleton rows to show while loading. */
  skeletonRows?: number;
  getRowId: (row: T, index: number) => string | number;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  className?: string;
}

const alignClass: Record<NonNullable<DataTableColumn<unknown>["align"]>, string> = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
};

/**
 * Dependency-light, fully-typed table with built-in loading skeletons and an
 * empty state. Rendering logic lives in each column's `cell` renderer so pages
 * stay declarative. Pagination is handled by the separate Pagination component
 * so this stays a pure presentational table.
 */
export function DataTable<T>({
  columns,
  data,
  loading = false,
  skeletonRows = 8,
  getRowId,
  onRowClick,
  emptyTitle = "No records found",
  emptyDescription = "There is nothing to show here yet.",
  emptyAction,
  className,
}: DataTableProps<T>) {
  const showEmpty = !loading && data.length === 0;

  return (
    <div className={cn("rounded-xl border border-border bg-card", className)}>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((col) => (
              <TableHead key={col.id} className={cn(col.align && alignClass[col.align], col.headerClassName)}>
                {col.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading &&
            Array.from({ length: skeletonRows }).map((_, rowIndex) => (
              <TableRow key={`skeleton-${rowIndex}`} className="hover:bg-transparent">
                {columns.map((col) => (
                  <TableCell key={col.id} className={col.cellClassName}>
                    <Skeleton className="h-4 w-full max-w-[140px]" />
                  </TableCell>
                ))}
              </TableRow>
            ))}

          {!loading &&
            data.map((row, index) => (
              <TableRow
                key={getRowId(row, index)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(onRowClick && "cursor-pointer")}
              >
                {columns.map((col) => (
                  <TableCell key={col.id} className={cn(col.align && alignClass[col.align], col.cellClassName)}>
                    {col.cell(row, index)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
        </TableBody>
      </Table>

      {showEmpty && (
        <div className="p-6">
          <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} className="border-0" />
        </div>
      )}
    </div>
  );
}
