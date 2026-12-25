"use client";

import { ChevronDown, ChevronUp, ImageIcon, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  addPhotoToAlbum,
  createAlbum,
  deleteAlbum,
  getOwnerAlbumById,
  removePhotoFromAlbum,
  reorderAlbumPhotos,
  setAlbumStatus,
  updateAlbum,
  type PhotoAlbumDetail,
  type PhotoAlbumSummary,
} from "@/app/_data/photo-albums";
import type { OwnerPhotoItem } from "@/app/_data/my-photos";
import { workspaceNamespace } from "@/app/i18n/settings";
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
} from "@/components/index";
import { getFileThumbnailUrl } from "@/lib/file-thumbnail";
import { useDeleteRowConfirm } from "@/lib/use-delete-row-confirm";

// feature-169: the albums section of the owner photo library. All data work
// goes through the owner-scoped actions shipped by feature-168; this component
// only orchestrates dialogs and refreshes the server-rendered lists.

const textareaClassName =
  "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 min-h-20 w-full min-w-0 rounded-md border bg-transparent px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm";

const AlbumFormDialog = ({ album, onClose }: { album: PhotoAlbumSummary | null; onClose: () => void }) => {
  const { t } = useT(workspaceNamespace);
  const router = useRouter();
  const [title, setTitle] = useState(album?.title ?? "");
  const [description, setDescription] = useState(album?.description ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    const result = album
      ? await updateAlbum({ id: album.id, title, description })
      : await createAlbum({ title, description });
    setIsSubmitting(false);

    if (!result.ok) {
      toast.error(result.message);
      return;
    }

    toast.success(album ? t("myPhotos.albumUpdated") : t("myPhotos.albumCreated"));
    onClose();
    router.refresh();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{album ? t("myPhotos.editAlbumTitle") : t("myPhotos.addAlbumTitle")}</DialogTitle>
          <DialogDescription>{t("myPhotos.albumFormDescription")}</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <label className="grid gap-2 text-sm font-medium">
            {t("myPhotos.albumTitle")}
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t("myPhotos.albumTitlePlaceholder")}
              disabled={isSubmitting}
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            {t("myPhotos.albumDescription")}
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={t("myPhotos.albumDescriptionPlaceholder")}
              disabled={isSubmitting}
              rows={3}
              className={textareaClassName}
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              {t("myPhotos.cancel")}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {album ? t("myPhotos.save") : t("myPhotos.create")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const AlbumDetailDialog = ({
  album,
  photos,
  onClose,
  onChanged,
}: {
  album: PhotoAlbumSummary;
  photos: OwnerPhotoItem[];
  onClose: () => void;
  onChanged: () => void;
}) => {
  const { t } = useT(workspaceNamespace);
  const [detail, setDetail] = useState<PhotoAlbumDetail | null>(null);
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const next = await getOwnerAlbumById(album.id);
    setDetail(next);
  }, [album.id]);

  useEffect(() => {
    let cancelled = false;

    getOwnerAlbumById(album.id).then((next) => {
      if (!cancelled) setDetail(next);
    });

    return () => {
      cancelled = true;
    };
  }, [album.id]);

  const memberIds = new Set((detail?.photos ?? []).map((member) => member.photoId));
  const availablePhotos = photos.filter((photo) => !memberIds.has(photo.id));

  const toggleSelected = (photoId: string) => {
    setSelectedPhotoIds((current) =>
      current.includes(photoId) ? current.filter((id) => id !== photoId) : [...current, photoId],
    );
  };

  const handleAdd = async () => {
    if (selectedPhotoIds.length === 0) return;

    setBusy(true);

    for (const photoId of selectedPhotoIds) {
      const result = await addPhotoToAlbum({ albumId: album.id, photoId });

      if (!result.ok) {
        toast.error(result.message);
        setBusy(false);
        await reload();
        onChanged();
        return;
      }
    }

    setSelectedPhotoIds([]);
    setBusy(false);
    toast.success(t("myPhotos.photosAddedToAlbum"));
    await reload();
    onChanged();
  };

  const handleRemove = async (photoId: string) => {
    setBusy(true);
    const result = await removePhotoFromAlbum({ albumId: album.id, photoId });
    setBusy(false);

    if (!result.ok) {
      toast.error(result.message);
      return;
    }

    toast.success(t("myPhotos.photoRemovedFromAlbum"));
    await reload();
    onChanged();
  };

  const handleMove = async (photoId: string, direction: -1 | 1) => {
    if (!detail) return;

    const ids = detail.photos.map((member) => member.photoId);
    const index = ids.indexOf(photoId);
    const target = index + direction;

    if (index === -1 || target < 0 || target >= ids.length) return;

    [ids[index], ids[target]] = [ids[target], ids[index]];

    setBusy(true);
    const result = await reorderAlbumPhotos({ albumId: album.id, photoIds: ids });
    setBusy(false);

    if (!result.ok) {
      toast.error(result.message);
      return;
    }

    await reload();
    onChanged();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{album.title}</DialogTitle>
          <DialogDescription>{album.description || t("myPhotos.albumDetailDescription")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">{t("myPhotos.albumPhotosTitle")}</h3>
            {!detail ? (
              <div className="text-muted-foreground text-sm">{t("myPhotos.loading")}</div>
            ) : detail.photos.length === 0 ? (
              <div className="text-muted-foreground rounded-md border p-6 text-center text-sm">
                {t("myPhotos.emptyAlbumPhotos")}
              </div>
            ) : (
              <ol className="flex flex-col gap-2">
                {detail.photos.map((member, index) => (
                  <li key={member.photoId} className="flex items-center gap-3 rounded-md border p-2">
                    <div className="aspect-video w-24 shrink-0 overflow-hidden rounded bg-muted">
                      <img
                        src={getFileThumbnailUrl(member.fileAssetId)}
                        alt={member.title}
                        className="size-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{member.title}</div>
                      <div className="text-muted-foreground text-xs">{member.fileAssetName}</div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title={t("myPhotos.moveUp")}
                        aria-label={t("myPhotos.moveUp")}
                        disabled={busy || index === 0}
                        onClick={() => void handleMove(member.photoId, -1)}
                      >
                        <ChevronUp className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title={t("myPhotos.moveDown")}
                        aria-label={t("myPhotos.moveDown")}
                        disabled={busy || index === detail.photos.length - 1}
                        onClick={() => void handleMove(member.photoId, 1)}
                      >
                        <ChevronDown className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title={t("myPhotos.removeFromAlbum")}
                        aria-label={t("myPhotos.removeFromAlbum")}
                        disabled={busy}
                        onClick={() => void handleRemove(member.photoId)}
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{t("myPhotos.addToAlbum")}</h3>
              <Button
                type="button"
                size="sm"
                disabled={busy || selectedPhotoIds.length === 0}
                onClick={() => void handleAdd()}
              >
                {t("myPhotos.addSelected")}
              </Button>
            </div>
            {availablePhotos.length === 0 ? (
              <div className="text-muted-foreground rounded-md border p-4 text-center text-sm">
                {t("myPhotos.pickerEmpty")}
              </div>
            ) : (
              <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
                {availablePhotos.map((photo) => (
                  <label
                    key={photo.id}
                    className="flex cursor-pointer items-center gap-2 rounded-md border p-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPhotoIds.includes(photo.id)}
                      disabled={busy}
                      onChange={() => toggleSelected(photo.id)}
                    />
                    <div className="aspect-video w-16 shrink-0 overflow-hidden rounded bg-muted">
                      <img
                        src={getFileThumbnailUrl(photo.fileAsset.id)}
                        alt={photo.title}
                        className="size-full object-cover"
                      />
                    </div>
                    <span className="min-w-0 flex-1 truncate">{photo.title}</span>
                  </label>
                ))}
              </div>
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export const MyPhotosAlbumsPanel = ({ albums, photos }: { albums: PhotoAlbumSummary[]; photos: OwnerPhotoItem[] }) => {
  const router = useRouter();
  const { t } = useT(workspaceNamespace);
  const [formOpen, setFormOpen] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<PhotoAlbumSummary | null>(null);
  const [detailAlbum, setDetailAlbum] = useState<PhotoAlbumSummary | null>(null);
  const [busyAlbumId, setBusyAlbumId] = useState<string | null>(null);

  const deleteConfirm = useDeleteRowConfirm<PhotoAlbumSummary>({
    deleteAction: async (id) => {
      const result = await deleteAlbum(id);

      return { success: result.ok };
    },
    title: t("myPhotos.deleteAlbumTitle"),
    getDescription: (album) => t("myPhotos.deleteAlbumDescription", { title: album.title }),
    deletedMsg: t("myPhotos.albumDeleted"),
    notFoundMsg: t("myPhotos.albumNotFound"),
  });

  const handleToggleStatus = async (album: PhotoAlbumSummary) => {
    setBusyAlbumId(album.id);
    const result = await setAlbumStatus({
      id: album.id,
      status: album.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
    });
    setBusyAlbumId(null);

    if (!result.ok) {
      toast.error(result.message);
      return;
    }

    toast.success(
      album.status === "PUBLISHED" ? t("myPhotos.albumUnpublishedToast") : t("myPhotos.albumPublishedToast"),
    );
    router.refresh();
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{t("myPhotos.albumsTitle")}</h2>
        <Button
          type="button"
          onClick={() => {
            setEditingAlbum(null);
            setFormOpen(true);
          }}
        >
          <Plus />
          {t("myPhotos.addAlbum")}
        </Button>
      </div>

      {albums.length === 0 ? (
        <div className="text-muted-foreground rounded-md border p-8 text-center text-sm">
          {t("myPhotos.emptyAlbums")}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {albums.map((album) => (
            <div key={album.id} className="flex flex-col overflow-hidden rounded-lg border">
              <div className="aspect-video bg-muted">
                {album.coverFileAssetId ? (
                  <img
                    src={getFileThumbnailUrl(album.coverFileAssetId)}
                    alt={album.title}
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
                  <div className="font-medium">{album.title}</div>
                  <Badge variant={album.status === "PUBLISHED" ? "default" : "secondary"}>
                    {album.status === "PUBLISHED" ? t("myPhotos.albumStatusPublished") : t("myPhotos.albumStatusDraft")}
                  </Badge>
                </div>
                {album.description ? (
                  <p className="text-muted-foreground line-clamp-2 text-sm">{album.description}</p>
                ) : null}
                <p className="text-muted-foreground text-xs">{t("myPhotos.photoCount", { n: album.photoCount })}</p>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setDetailAlbum(album)}>
                    {t("myPhotos.openAlbum")}
                  </Button>
                  <span className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busyAlbumId === album.id}
                      onClick={() => void handleToggleStatus(album)}
                    >
                      {album.status === "PUBLISHED" ? t("myPhotos.unpublish") : t("myPhotos.publish")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title={t("myPhotos.editAlbumTitle")}
                      aria-label={t("myPhotos.editAlbumTitle")}
                      onClick={() => {
                        setEditingAlbum(album);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title={t("myPhotos.deleteAlbum")}
                      aria-label={t("myPhotos.deleteAlbum")}
                      onClick={() => deleteConfirm.setTarget(album)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {formOpen ? (
        <AlbumFormDialog
          album={editingAlbum}
          onClose={() => {
            setFormOpen(false);
            setEditingAlbum(null);
          }}
        />
      ) : null}
      {detailAlbum ? (
        <AlbumDetailDialog
          album={detailAlbum}
          photos={photos}
          onClose={() => setDetailAlbum(null)}
          onChanged={() => router.refresh()}
        />
      ) : null}

      <ConfirmDialog {...deleteConfirm.confirmDialogProps} />
    </section>
  );
};

export default MyPhotosAlbumsPanel;
