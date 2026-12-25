"use client";

import { ImageIcon, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
  createOwnedPhoto,
  deleteOwnedPhoto,
  refreshOwnedPhotoExifMetadata,
  updateOwnedPhoto,
  type OwnerPhotoItem,
} from "@/app/_data/my-photos";
import type { PhotoAlbumSummary } from "@/app/_data/photo-albums";
import { workspaceNamespace } from "@/app/i18n/settings";
import { MyPhotosAlbumsPanel } from "@/components/admin-pages/my-photos-albums-panel";
import { PhotoUploadDialog, type PhotoUploadDialogValues } from "@/components/common/photo-upload-dialog";
import {
  Badge,
  Button,
  ConfirmDialog,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/index";
import type { PhotoStatus } from "@/generated/prisma/enums";
import { getFileThumbnailUrl } from "@/lib/file-thumbnail";
import { getPhotoExifMetadataState, type PhotoExifMetadataState } from "@/lib/photo-exif-metadata";
import { useDeleteRowConfirm } from "@/lib/use-delete-row-confirm";

// feature-169: the owner's photo library page. The photos section and the
// albums section read their rows from props; every mutation goes through the
// owner-scoped server actions and then refreshes the server page.

const getOwnerPhotoMetadataState = (photo: OwnerPhotoItem) =>
  getPhotoExifMetadataState(photo.metadata, [
    { fileAssetId: photo.fileAssetId, fileKey: photo.fileAsset.fileKey, sortOrder: 0 },
  ]);

const OwnerPhotoFormDialog = ({ photo, onClose }: { photo: OwnerPhotoItem | null; onClose: () => void }) => {
  const { t } = useT(workspaceNamespace);
  const router = useRouter();
  const [status, setStatus] = useState<PhotoStatus>(photo?.status ?? "DRAFT");
  const initialValues = useMemo<PhotoUploadDialogValues>(
    () => ({
      title: photo?.title ?? "",
      description: photo?.description ?? "",
      image: photo ? { fileAssetId: photo.fileAsset.id, name: photo.fileAsset.name, url: photo.fileAsset.url } : null,
    }),
    [photo],
  );

  const submit = async (values: PhotoUploadDialogValues) => {
    const payload = {
      title: values.title,
      description: values.description,
      status,
      fileAssetId: values.image?.fileAssetId ?? "",
    };
    const result = photo ? await updateOwnedPhoto({ id: photo.id, ...payload }) : await createOwnedPhoto(payload);

    if (!result.ok) {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(photo ? t("myPhotos.photoUpdated") : t("myPhotos.photoCreated"));
    router.refresh();
  };

  return (
    <PhotoUploadDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      dialogTitle={photo ? t("myPhotos.editPhotoTitle") : t("myPhotos.addPhotoTitle")}
      submitLabel={photo ? t("myPhotos.save") : t("myPhotos.addPhoto")}
      initialValues={initialValues}
      beforeDescription={
        <label className="grid gap-2 text-sm font-medium">
          {t("myPhotos.status")}
          <Select value={status} onValueChange={(value) => setStatus(value as PhotoStatus)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="DRAFT">{t("myPhotos.statusDraft")}</SelectItem>
              <SelectItem value="PUBLISHED">{t("myPhotos.statusPublished")}</SelectItem>
            </SelectContent>
          </Select>
        </label>
      }
      onSubmit={submit}
    />
  );
};

export const MyPhotosPanel = ({ photos, albums }: { photos: OwnerPhotoItem[]; albums: PhotoAlbumSummary[] }) => {
  const router = useRouter();
  const { t } = useT(workspaceNamespace);
  const [photoFormOpen, setPhotoFormOpen] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState<OwnerPhotoItem | null>(null);
  const [refreshingPhotoId, setRefreshingPhotoId] = useState<string | null>(null);

  const deleteConfirm = useDeleteRowConfirm<OwnerPhotoItem>({
    deleteAction: async (id) => {
      const result = await deleteOwnedPhoto(id);

      return { success: result.ok };
    },
    title: t("myPhotos.deletePhotoTitle"),
    getDescription: (row) => t("myPhotos.deletePhotoDescription", { title: row.title }),
    deletedMsg: t("myPhotos.photoDeleted"),
    notFoundMsg: t("myPhotos.photoNotFound"),
  });

  const handleRefresh = async (photo: OwnerPhotoItem) => {
    setRefreshingPhotoId(photo.id);
    const result = await refreshOwnedPhotoExifMetadata(photo.id);
    setRefreshingPhotoId(null);

    if (!result.ok) {
      toast.error(result.message);
      return;
    }

    toast.success(t("myPhotos.refreshExifSuccess"));
    router.refresh();
  };

  const exifLabel = (state: PhotoExifMetadataState) => {
    if (state.status === "SUCCESS") return t("myPhotos.exifExtracted");
    if (state.status === "FAILED") return t("myPhotos.exifFailed");
    if (state.status === "STALE") return t("myPhotos.exifStale");

    return t("myPhotos.exifNotExtracted");
  };

  return (
    <div className="flex flex-col gap-8 p-4">
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{t("myPhotos.photosTitle")}</h2>
          <Button
            type="button"
            onClick={() => {
              setEditingPhoto(null);
              setPhotoFormOpen(true);
            }}
          >
            <Plus />
            {t("myPhotos.addPhoto")}
          </Button>
        </div>

        {photos.length === 0 ? (
          <div className="text-muted-foreground rounded-md border p-8 text-center text-sm">
            {t("myPhotos.emptyPhotos")}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {photos.map((photo) => {
              const exifState = getOwnerPhotoMetadataState(photo);
              const canPreview = photo.fileAsset.status === "ACTIVE" && photo.fileAsset.mimeType.startsWith("image/");

              return (
                <div key={photo.id} className="flex flex-col overflow-hidden rounded-lg border">
                  <div className="aspect-video bg-muted">
                    {canPreview ? (
                      <img
                        src={getFileThumbnailUrl(photo.fileAsset.id)}
                        alt={photo.title}
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <ImageIcon className="text-muted-foreground size-6" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-medium">{photo.title}</div>
                      <Badge variant={photo.status === "PUBLISHED" ? "default" : "secondary"}>
                        {photo.status === "PUBLISHED" ? t("myPhotos.statusPublished") : t("myPhotos.statusDraft")}
                      </Badge>
                    </div>
                    {photo.description ? (
                      <p className="text-muted-foreground line-clamp-2 text-sm">{photo.description}</p>
                    ) : null}
                    {photo.albums.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {photo.albums.map((album) => (
                          <Badge key={album.albumId} variant="outline">
                            {album.albumTitle}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
                      <span className="text-muted-foreground flex items-center gap-1">
                        {t("myPhotos.exif")}: {exifLabel(exifState)}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          title={t("myPhotos.refreshExif")}
                          aria-label={t("myPhotos.refreshExif")}
                          disabled={refreshingPhotoId === photo.id}
                          onClick={() => void handleRefresh(photo)}
                        >
                          <RefreshCw className={refreshingPhotoId === photo.id ? "size-4 animate-spin" : "size-4"} />
                        </Button>
                      </span>
                      <span className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          title={t("myPhotos.editPhotoTitle")}
                          aria-label={t("myPhotos.editPhotoTitle")}
                          onClick={() => {
                            setEditingPhoto(photo);
                            setPhotoFormOpen(true);
                          }}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          title={t("myPhotos.deletePhoto")}
                          aria-label={t("myPhotos.deletePhoto")}
                          onClick={() => deleteConfirm.setTarget(photo)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <MyPhotosAlbumsPanel albums={albums} photos={photos} />

      {photoFormOpen ? (
        <OwnerPhotoFormDialog
          photo={editingPhoto}
          onClose={() => {
            setPhotoFormOpen(false);
            setEditingPhoto(null);
          }}
        />
      ) : null}

      <ConfirmDialog {...deleteConfirm.confirmDialogProps} />
    </div>
  );
};

export default MyPhotosPanel;
