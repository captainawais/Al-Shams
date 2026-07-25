import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import type { CrudFormProps } from "@/components/common/CrudPage";
import type { ID } from "@/types/common";

const schema = z.object({
  name: z.string().min(1, "Name is required").max(120, "Name is too long"),
  name_ur: z.string().max(120, "Urdu name is too long").optional(),
  /** Comma-separated alternate spellings (Roman Urdu, Urdu) — split into an array on submit. */
  aliases: z.string().max(300, "Aliases text is too long").optional(),
  description: z.string().max(500, "Description is too long").optional(),
  sort_order: z.coerce.number().min(0, "Cannot be negative").optional(),
  parent_id: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface Entity {
  name: string;
  name_ur: string;
  aliases: string[];
  description: string | null;
  sort_order?: number;
  parent_id?: ID | null;
}
interface EntityInput {
  name: string;
  name_ur?: string;
  aliases?: string[];
  description?: string | null;
  sort_order?: number;
  parent_id?: ID | null;
}

/**
 * Reusable create/edit dialog for simple `{ name, description }` resources
 * (categories, brands). Handles validation and maps server errors back onto the
 * form, so both resources share one dialog implementation (DRY).
 *
 * `parentOptions` is only passed by the Categories page — Brands have no
 * parent concept, so the field simply doesn't render without it.
 */
export function NameDescriptionFormDialog<T extends Entity, TInput extends EntityInput>({
  open,
  onOpenChange,
  mode,
  initial,
  onSubmit,
  entityLabel,
  parentOptions,
}: CrudFormProps<T, TInput> & {
  entityLabel: string;
  parentOptions?: Array<{ id: ID; name: string }>;
}) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? "",
      name_ur: initial?.name_ur ?? "",
      aliases: initial?.aliases?.join(", ") ?? "",
      description: initial?.description ?? "",
      sort_order: initial?.sort_order ?? 0,
      parent_id: initial?.parent_id ? String(initial.parent_id) : "",
    },
  });

  const submit = async (values: FormValues) => {
    try {
      await onSubmit({
        name: values.name,
        name_ur: values.name_ur?.trim() ?? "",
        aliases: values.aliases ? values.aliases.split(",").map((a) => a.trim()).filter(Boolean) : [],
        description: values.description ?? "",
        sort_order: values.sort_order ?? 0,
        ...(parentOptions ? { parent_id: values.parent_id ? Number(values.parent_id) : null } : {}),
      } as TInput);
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "name", "name_ur", "aliases", "description", "sort_order", "parent_id",
      ]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? `New ${entityLabel}` : `Edit ${entityLabel}`}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? `Add a new ${entityLabel.toLowerCase()} to your catalog.`
              : `Update this ${entityLabel.toLowerCase()}'s details.`}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder={`e.g. ${entityLabel === "Brand" ? "National" : "Rice"}`} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="name_ur"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Urdu name</FormLabel>
                  <FormControl>
                    <Input dir="rtl" placeholder="e.g. چاول" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="aliases"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Search aliases</FormLabel>
                  <FormControl>
                    <Input placeholder="chawal, chaval" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder="Optional notes…" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {parentOptions && (
              <FormField
                control={form.control}
                name="parent_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Parent category</FormLabel>
                    <Select value={field.value ?? ""} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="None (top-level)" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="">None (top-level)</SelectItem>
                        {parentOptions.map((opt) => (
                          <SelectItem key={opt.id} value={String(opt.id)}>{opt.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            <FormField
              control={form.control}
              name="sort_order"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Sort order</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} step={1} className="tabular-nums" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {mode === "create" ? "Create" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
