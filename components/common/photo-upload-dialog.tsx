"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";

import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, Input } from "@/components/index";
import { OUTDOOR_PHOTO_IMAGE_UPLOAD_MAX_SIZE } from "@/lib/file-upload-limits";
import { UploadDropzone } from "@/lib/uploadthing";

export type PhotoUploadDialogImage = { fileAssetId: string; name: string; url: string };
export type PhotoUploadDialogValues = { title: string; description: string; image: PhotoUploadDialogImage | null };

const emptyValues: PhotoUploadDialogValues = { title: "", description: "", image: null };

// refactor-004: one Photo owns one image, so the dialog renders one slot and a
// new upload replaces the current image (the read side always rendered only
// the first slot, so nothing visible is lost).
export const PhotoUploadDialog = ({
  open,
  onOpenChange,
  dialogTitle,
  submitLabel,
  initialValues = emptyValues,
  beforeDescription,
  afterUpload,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dialogTitle: string;
  submitLabel: string;
  initialValues?: PhotoUploadDialogValues;
  beforeDescription?: ReactNode;
  afterUpload?: (isDirty: boolean) => ReactNode;
  onSubmit: (values: PhotoUploadDialogValues) => Promise<void>;
}) => {
  const [values, setValues] = useState<PhotoUploadDialogValues>(initialValues);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isDirty = JSON.stringify(values) !== JSON.stringify(initialValues);

  useEffect(() => {
    if (open) {
      setValues(initialValues);
    }
  }, [initialValues, open]);

  const submit = async () => {
    if (!values.title.trim() || !values.image) return;
    setIsSubmitting(true);
    try {
      await onSubmit(values);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-4 md:grid-cols-[1fr_180px]">
            <label className="grid gap-2 text-sm font-medium">
              Title
              <Input
                value={values.title}
                onChange={(event) => setValues((current) => ({ ...current, title: event.target.value }))}
                disabled={isSubmitting}
              />
            </label>
            {beforeDescription}
          </div>
          <label className="grid gap-2 text-sm font-medium">
            Description
            <textarea
              value={values.description}
              onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))}
              disabled={isSubmitting}
              className="border-input focus-visible:border-ring focus-visible:ring-ring/50 min-h-28 w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-[3px]"
            />
          </label>
          <div className="grid gap-2">
            <span className="text-sm font-medium">Image</span>
            {values.image ? (
              <div className="max-w-xs overflow-hidden rounded-md border">
                <div className="aspect-video bg-muted">
                  <img src={values.image.url} alt={values.image.name} className="size-full object-cover" />
                </div>
                <div className="flex items-center justify-between gap-2 p-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium">Image</div>
                    <div className="truncate text-muted-foreground" title={values.image.name}>
                      {values.image.name}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    title={`Remove ${values.image.name}`}
                    aria-label={`Remove ${values.image.name}`}
                    disabled={isSubmitting}
                    onClick={() => setValues((current) => ({ ...current, image: null }))}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex min-h-24 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
                No image selected
              </div>
            )}
          </div>
          <UploadDropzone
            endpoint="outdoorPhotoImageUploader"
            content={{
              label: "Drop or click to upload an outdoor photo image",
              allowedContent: `Upload one image, up to ${OUTDOOR_PHOTO_IMAGE_UPLOAD_MAX_SIZE}.`,
            }}
            appearance={{ button: "rounded-lg", container: "rounded-lg border" }}
            onBeforeUploadBegin={(files) => {
              if (files.length <= 1) return files;

              toast.error("This photo can use one image.");
              return files.slice(0, 1);
            }}
            onUploadError={(error) => {
              toast.error(error.message || "Uploading the photo image failed");
            }}
            onClientUploadComplete={(files) => {
              const uploadedImages = files.flatMap((file) =>
                file.serverData?.fileAssetId
                  ? [{ fileAssetId: file.serverData.fileAssetId, name: file.name, url: file.ufsUrl }]
                  : [],
              );
              if (uploadedImages.length !== files.length) {
                toast.error("The uploaded image was not recorded");
                return;
              }
              const image = uploadedImages[0];
              if (!image) return;
              setValues((current) => ({ ...current, image }));
              toast.success("Image uploaded");
            }}
          />
          {afterUpload?.(isDirty)}
          <div className="flex justify-end">
            <Button type="button" onClick={submit} disabled={isSubmitting || !values.title.trim() || !values.image}>
              {isSubmitting ? "Saving..." : submitLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
