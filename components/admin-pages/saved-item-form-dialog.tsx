"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { createSavedItem, updateSavedItem, type SavedItemListItem } from "@/app/_data/saved-items";
import { workspaceNamespace } from "@/app/i18n/settings";
import { SavedItemImageControl } from "@/components/admin-pages/saved-item-image-control";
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
import type { SavedItemType } from "@/generated/prisma/enums";
import { getSavedItemKey } from "@/lib/saved-item-key";

// feature-162: one dialog covers capture and edit. A duplicate is rendered
// inline and names the item that already holds the link, so the owner can
// correct the URL instead of wondering why nothing happened; the dialog stays
// open with the typed values intact.

type SavedItemFormValues = {
  title: string;
  url: string;
  note: string;
};

const emptyValues: SavedItemFormValues = {
  title: "",
  url: "",
  note: "",
};

// feature-165: the stored metadata is a JSON object; only a string channel is
// meaningful, and anything else reads as an empty field.
const readChannel = (meta: unknown) => {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return "";

  const channel = (meta as { channel?: unknown }).channel;

  return typeof channel === "string" ? channel : "";
};

type SavedItemFormDialogProps = {
  item: SavedItemListItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export const SavedItemFormDialog = ({ item, open, onOpenChange }: SavedItemFormDialogProps) => {
  const router = useRouter();
  const { t } = useT(workspaceNamespace);
  const isEdit = Boolean(item);
  const [duplicateTitle, setDuplicateTitle] = useState<string | null>(null);
  // feature-164: undefined means "use the item's stored image", null means the
  // owner removed it, and a string is a freshly uploaded asset. The update
  // action distinguishes a cleared image from a field the caller never sent.
  const [imageOverride, setImageOverride] = useState<string | null | undefined>(undefined);
  const imageFileAssetId = imageOverride === undefined ? (item?.imageFileAsset?.id ?? null) : imageOverride;
  // feature-165: the type follows the URL suggestion until the owner picks one,
  // and on edit the stored type is the starting point. Channel text is local
  // too; both reset when the dialog closes so reopening starts clean.
  const [typeChoice, setTypeChoice] = useState<SavedItemType | null>(null);
  const [channelChoice, setChannelChoice] = useState<string | null>(null);

  const formSchema = useMemo(
    () =>
      z.object({
        title: z
          .string()
          .trim()
          .min(1, { message: t("saved.titleRequired") })
          .max(200, { message: t("saved.titleTooLong") }),
        url: z
          .string()
          .trim()
          .min(1, { message: t("saved.urlRequired") })
          .max(2048, { message: t("saved.urlTooLong") })
          .refine((value) => getSavedItemKey(value) !== null, { message: t("saved.urlInvalid") }),
        note: z.string().max(2000, { message: t("saved.noteTooLong") }),
      }),
    [t],
  );

  const form = useForm<SavedItemFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: emptyValues,
    mode: "onBlur",
  });

  // feature-165: derived rather than copied into state, so the suggestion
  // follows a typed URL without an effect writing state on every keystroke.
  const urlValue = form.watch("url");
  const suggestedType: SavedItemType = getSavedItemKey(urlValue)?.type ?? item?.type ?? "GENERIC";
  const type: SavedItemType = typeChoice ?? (item ? item.type : suggestedType);
  const channel = channelChoice ?? readChannel(item?.typeMeta);

  useEffect(() => {
    if (!open) return;

    form.reset(item ? { title: item.title, url: item.url, note: item.note ?? "" } : emptyValues);
  }, [open, item, form]);

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);

    if (!nextOpen) {
      setDuplicateTitle(null);
      setImageOverride(undefined);
      setTypeChoice(null);
      setChannelChoice(null);
      form.reset(emptyValues);
    }
  };

  const onSubmit = async (data: SavedItemFormValues) => {
    setDuplicateTitle(null);

    const typeMeta = type === "VIDEO" ? { channel: channel.trim() || null } : null;

    const result =
      isEdit && item
        ? await updateSavedItem({
            id: item.id,
            title: data.title,
            url: data.url,
            note: data.note,
            type,
            typeMeta,
            imageFileAssetId,
          })
        : await createSavedItem({ title: data.title, url: data.url, note: data.note, type, typeMeta });

    if (!result.ok) {
      if (result.code === "DUPLICATE") {
        setDuplicateTitle(result.existing.title);

        return;
      }

      toast.error(result.message);

      return;
    }

    toast.success(isEdit ? t("saved.updated") : t("saved.created"));
    router.refresh();
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? t("saved.editTitle") : t("saved.addTitle")}</DialogTitle>
          <DialogDescription>{isEdit ? t("saved.editDescription") : t("saved.addDescription")}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form className="flex flex-col gap-4" onSubmit={form.handleSubmit(onSubmit)}>
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("saved.title")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("saved.titlePlaceholder")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("saved.url")}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={t("saved.urlPlaceholder")}
                      inputMode="url"
                      {...field}
                      onChange={(event) => {
                        field.onChange(event);
                        setDuplicateTitle(null);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">{t("saved.type")}</span>
              <Select
                value={type}
                onValueChange={(value) => {
                  const nextType = value as SavedItemType;

                  setTypeChoice(nextType);

                  // A channel belongs to VIDEO only; switching away clears it
                  // so a later switch back does not resurrect hidden text.
                  if (nextType === "GENERIC") setChannelChoice("");
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="GENERIC">{t("saved.typeGeneric")}</SelectItem>
                  <SelectItem value="VIDEO">{t("saved.typeVideo")}</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-muted-foreground text-sm">{t("saved.typeHint")}</p>
            </div>

            {type === "VIDEO" ? (
              <div className="grid gap-1.5">
                <label className="text-sm font-medium" htmlFor="saved-item-channel">
                  {t("saved.channel")}
                </label>
                <Input
                  id="saved-item-channel"
                  maxLength={120}
                  value={channel}
                  placeholder={t("saved.channelPlaceholder")}
                  onChange={(event) => setChannelChoice(event.target.value)}
                />
              </div>
            ) : null}

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("saved.note")}</FormLabel>
                  <FormControl>
                    <textarea
                      className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 dark:bg-input/30 min-h-20 w-full min-w-0 rounded-md border bg-transparent px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
                      rows={3}
                      placeholder={t("saved.notePlaceholder")}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {isEdit ? <SavedItemImageControl assetId={imageFileAssetId} onChange={setImageOverride} /> : null}

            {duplicateTitle ? (
              <p className="text-destructive text-sm">{t("saved.duplicate", { title: duplicateTitle })}</p>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                {t("saved.cancel")}
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? <Spinner /> : null}
                {isEdit ? t("saved.save") : t("saved.create")}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default SavedItemFormDialog;
