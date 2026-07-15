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
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import type { CrudFormProps } from "@/components/common/CrudPage";

const schema = z.object({
  name: z.string().min(1, "Name is required").max(120, "Name is too long"),
  description: z.string().max(500, "Description is too long").optional(),
});

type FormValues = z.infer<typeof schema>;

interface Entity {
  name: string;
  description: string | null;
}
interface EntityInput {
  name: string;
  description?: string | null;
}

/**
 * Reusable create/edit dialog for simple `{ name, description }` resources
 * (categories, brands). Handles validation and maps server errors back onto the
 * form, so both resources share one dialog implementation (DRY).
 */
export function NameDescriptionFormDialog<T extends Entity, TInput extends EntityInput>({
  open,
  onOpenChange,
  mode,
  initial,
  onSubmit,
  entityLabel,
}: CrudFormProps<T, TInput> & { entityLabel: string }) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: initial?.name ?? "", description: initial?.description ?? "" },
  });

  const submit = async (values: FormValues) => {
    try {
      await onSubmit({ name: values.name, description: values.description ?? "" } as TInput);
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, ["name", "description"]);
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
