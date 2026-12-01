"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import {
  createTrackSourceAlias,
  updateTrackSourceAlias,
  type TrackSourceAliasListItem,
} from "@/app/_data/track-source-aliases";
import { workspaceNamespace } from "@/app/i18n/settings";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
} from "@/components/index";

// feature-166: one dialog covers create and label edit. The raw value and the
// kind are the alias identity, so both are read-only on edit — renaming a
// different source is a delete plus a create, not a silent re-point.

type SourceAliasFormValues = {
  kind: "APP" | "DEVICE";
  rawValue: string;
  label: string;
};

const emptyValues: SourceAliasFormValues = {
  kind: "APP",
  rawValue: "",
  label: "",
};

type SourceAliasFormDialogProps = {
  alias: TrackSourceAliasListItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export const SourceAliasFormDialog = ({ alias, open, onOpenChange }: SourceAliasFormDialogProps) => {
  const router = useRouter();
  const { t } = useT(workspaceNamespace);
  const isEdit = Boolean(alias);

  const formSchema = useMemo(
    () =>
      z.object({
        kind: z.enum(["APP", "DEVICE"]),
        rawValue: z
          .string()
          .trim()
          .min(1, { message: t("sourceAliases.rawRequired") })
          .max(120, { message: t("sourceAliases.rawTooLong") }),
        label: z
          .string()
          .trim()
          .min(1, { message: t("sourceAliases.labelRequired") })
          .max(60, { message: t("sourceAliases.labelTooLong") }),
      }),
    [t],
  );

  const form = useForm<SourceAliasFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: emptyValues,
    mode: "onBlur",
  });

  useEffect(() => {
    if (!open) return;

    form.reset(alias ? { kind: alias.kind, rawValue: alias.rawValue, label: alias.label } : emptyValues);
  }, [open, alias, form]);

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);

    if (!nextOpen) form.reset(emptyValues);
  };

  const onSubmit = async (data: SourceAliasFormValues) => {
    const result =
      isEdit && alias
        ? await updateTrackSourceAlias({ id: alias.id, label: data.label })
        : await createTrackSourceAlias({ kind: data.kind, rawValue: data.rawValue, label: data.label });

    if (!result.ok) {
      toast.error(result.message);

      return;
    }

    toast.success(isEdit ? t("sourceAliases.updated") : t("sourceAliases.created"));
    router.refresh();
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? t("sourceAliases.editTitle") : t("sourceAliases.addTitle")}</DialogTitle>
          <DialogDescription>
            {isEdit ? t("sourceAliases.editDescription") : t("sourceAliases.addDescription")}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form className="flex flex-col gap-4" onSubmit={form.handleSubmit(onSubmit)}>
            <FormField
              control={form.control}
              name="kind"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("sourceAliases.kind")}</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange} disabled={isEdit}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="APP">{t("sourceAliases.kindApp")}</SelectItem>
                      <SelectItem value="DEVICE">{t("sourceAliases.kindDevice")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="rawValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("sourceAliases.rawValue")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("sourceAliases.rawValuePlaceholder")} disabled={isEdit} {...field} />
                  </FormControl>
                  {isEdit ? <p className="text-muted-foreground text-xs">{t("sourceAliases.rawValueLocked")}</p> : null}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="label"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("sourceAliases.label")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("sourceAliases.labelPlaceholder")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                {t("sourceAliases.cancel")}
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? <Spinner /> : null}
                {isEdit ? t("sourceAliases.save") : t("sourceAliases.create")}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default SourceAliasFormDialog;
