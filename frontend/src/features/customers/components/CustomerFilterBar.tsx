import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CUSTOMER_TYPE_OPTIONS } from "@/features/customers/constants";
import type { CustomerStatus, CustomerType } from "@/features/customers/types";

interface CustomerFilterBarProps {
  type: CustomerType | "all";
  status: CustomerStatus | "all";
  onTypeChange: (value: CustomerType | "all") => void;
  onStatusChange: (value: CustomerStatus | "all") => void;
}

/**
 * Toolbar filters for the customer list. Extracted from the page so the list
 * screen stays focused on composition (Single Responsibility).
 */
export function CustomerFilterBar({ type, status, onTypeChange, onStatusChange }: CustomerFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={type} onValueChange={(v) => onTypeChange(v as CustomerType | "all")}>
        <SelectTrigger className="h-10 w-[170px]">
          <SelectValue placeholder="All types" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All types</SelectItem>
          {CUSTOMER_TYPE_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={status} onValueChange={(v) => onStatusChange(v as CustomerStatus | "all")}>
        <SelectTrigger className="h-10 w-[150px]">
          <SelectValue placeholder="All statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          <SelectItem value="active">Active</SelectItem>
          <SelectItem value="inactive">Inactive</SelectItem>
          <SelectItem value="blocked">Blocked</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
