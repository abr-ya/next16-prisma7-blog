"use client";

import { ImageIcon, X } from "lucide-react";
import { useT } from "next-i18next/client";
import { useState } from "react";
import { toast } from "sonner";

import { workspaceNamespace } from "@/app/i18n/settings";
import { Button } from "@/components/index";
import { UploadDropzone } from "@/lib/uploadthing";

// feature-164: the image of a saved item is a FileAsset reference, not a
// pasted URL. The control lives in the edit dialog and reads the recorded
// id from the upload route's server data, because the shared ImageUploader
// only returns a URL and other forms depend on that contract.

type SavedItemImageControlProps = {
  assetId: string | null;
  onChange: (assetId: string | null) => void;
};

export const SavedItemImageControl = ({ assetId, onChange }: SavedItemImageControlProps) => {
  const { t } = useT(workspaceNamespace);
  const [isPicking, setIsPicking] = useState(false);
  const showDropzone = !assetId || isPicking;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{t("saved.imageLabel")}</span>

      {assetId ? (
        <div className="relative aspect-video w-full overflow-hidden rounded-md border">
          {/* The thumbnail route authorizes the browser session, so a plain
              <img> is required: the Next image optimizer fetches without it. */}
          <img src={`/files/${assetId}/thumbnail`} alt={t("saved.imageLabel")} className="size-full object-cover" />
        </div>
      ) : (
        <div className="text-muted-foreground flex aspect-video w-full items-center justify-center rounded-md border border-dashed">
          <ImageIcon className="size-6" aria-hidden="true" />
        </div>
      )}

      {showDropzone ? (
        <UploadDropzone
          endpoint="savedItemImageUploader"
          content={{
            label: t("saved.imageUploadLabel"),
            allowedContent: t("saved.imageHint"),
          }}
          appearance={{ button: "rounded-lg", container: "rounded-lg border" }}
          onUploadError={() => {
            toast.error(t("saved.imageUploadFailed"));
          }}
          onClientUploadComplete={(files) => {
            const uploadedAssetId = files[0]?.serverData?.fileAssetId;

            if (!uploadedAssetId) {
              toast.error(t("saved.imageUploadFailed"));

              return;
            }

            onChange(uploadedAssetId);
            setIsPicking(false);
          }}
        />
      ) : null}

      {assetId ? (
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setIsPicking(true)}>
            {t("saved.imageReplace")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            title={t("saved.imageRemove")}
            aria-label={t("saved.imageRemove")}
            onClick={() => {
              onChange(null);
              setIsPicking(false);
            }}
          >
            <X className="size-4" />
            {t("saved.imageRemove")}
          </Button>
        </div>
      ) : null}
    </div>
  );
};

export default SavedItemImageControl;
