"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Edit, ImageIcon, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  createPhoto,
  deletePhoto,
  refreshPhotoExifMetadata,
  updatePhoto,
  type PhotoListItem,
} from "@/app/_data/photos";
import { PhotoUploadDialog, type PhotoUploadDialogValues } from "@/components/common/photo-upload-dialog";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SortableHeader,
} from "@/components/index";
import type { PhotoStatus } from "@/generated/prisma/enums";
import { getFileThumbnailUrl, isThumbnailEligibleFileAsset } from "@/lib/file-thumbnail";
import { formatHikeDateRange, formatHikeStatus, formatHikeType } from "@/lib/hikes";
import {
  formatPhotoCapturedAtInTimezone,
  formatPhotoCapturedAtUtc,
  formatPhotoCameraLocalTime,
  formatPhotoDimensions,
  formatPhotoExposureTriplet,
  formatExifOffset,
  formatPhotoGpsPresence,
  getPhotoExifMetadataState,
  type PhotoExifMetadataState,
  type PhotoExifSummary,
} from "@/lib/photo-exif-metadata";
import { formatPhotoStatus, photoStatusOptions } from "@/lib/photos";
import { useDeleteRowConfirm } from "@/lib/use-delete-row-confirm";

const formatDate = (value: Date | string) =>
  new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(value));

const getPhotoPreviewImage = (photo: PhotoListItem) => {
  const fileAsset = photo.fileAsset;

  return fileAsset && isThumbnailEligibleFileAsset(fileAsset) ? fileAsset : null;
};

const getPhotoMetadataState = (photo: PhotoListItem): PhotoExifMetadataState =>
  getPhotoExifMetadataState(photo.metadata, [
    {
      fileAssetId: photo.fileAssetId,
      fileKey: photo.fileAsset.fileKey,
      sortOrder: 0,
    },
  ]);

const getMetadataStatusLabel = (state: PhotoExifMetadataState) => {
  if (state.status === "SUCCESS") return "Extracted";
  if (state.status === "FAILED") return "Failed";
  if (state.status === "STALE") return "Needs refresh";

  return "Not extracted";
};

const getMetadataStatusVariant = (state: PhotoExifMetadataState) => {
  if (state.status === "SUCCESS") return "default" as const;
  if (state.status === "FAILED") return "destructive" as const;

  return "outline" as const;
};

const getCaptureTimeLines = (summary: PhotoExifSummary) => {
  const provenance = summary.captureTimeProvenance;
  const localWallTime = formatPhotoCameraLocalTime(provenance?.localWallTime);
  const exifOffset = formatExifOffset(provenance?.exifOffsetMinutes);
  const lines: string[] = [];

  if (localWallTime) {
    lines.push(
      provenance?.source === "EXIF_OFFSET" && exifOffset
        ? `Captured: ${localWallTime} (camera-local; EXIF ${exifOffset})`
        : provenance?.source === "GPS_UTC"
          ? `Captured: ${localWallTime} (camera-local; GPS UTC context)`
          : `Captured: ${localWallTime} (camera-local; timezone unconfirmed)`,
    );
  } else {
    const capturedAtUtc = formatPhotoCapturedAtUtc(summary.capturedAt);
    if (capturedAtUtc) lines.push(`Captured: ${capturedAtUtc}`);
  }

  const normalization = summary.captureTimeNormalization;
  if (normalization) {
    const derived = formatPhotoCapturedAtInTimezone(normalization.instantUtc, normalization.timeZone);
    lines.push(
      `Matching: ${derived ?? normalization.instantUtc} (${normalization.provenance === "TRACK_DEFAULT" ? "linked-track default" : "owner/admin confirmed"})`,
    );
  }

  return lines;
};

const PhotoMetadataStatus = ({ photo }: { photo: PhotoListItem }) => {
  const state = getPhotoMetadataState(photo);
  const summaryLines: Array<readonly [string, string]> = [];

  if (state.status === "SUCCESS") {
    const camera = state.summary.cameraLabel;

    getCaptureTimeLines(state.summary).forEach((line, index) => summaryLines.push([`capturedAt-${index}`, line]));
    if (camera) summaryLines.push(["camera", camera]);
  }

  return (
    <div className="flex max-w-44 flex-col gap-1">
      <div>
        <Badge variant={getMetadataStatusVariant(state)}>{getMetadataStatusLabel(state)}</Badge>
      </div>
      {summaryLines.length > 0 ? (
        <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
          {summaryLines.map(([key, line]) => (
            <div key={key} className="break-words">
              {line}
            </div>
          ))}
        </div>
      ) : null}
      {state.status === "FAILED" || state.status === "STALE" ? (
        <div className="line-clamp-2 text-xs text-muted-foreground">{state.errorMessage}</div>
      ) : null}
    </div>
  );
};

const PhotoExifTechDetails = ({ photo }: { photo: PhotoListItem }) => {
  const state = getPhotoMetadataState(photo);

  if (state.status !== "SUCCESS") {
    return <span className="text-sm text-muted-foreground">—</span>;
  }

  const techLines: Array<readonly [string, string]> = [];
  const dimensions = formatPhotoDimensions(state.summary.width, state.summary.height);
  const exposure = formatPhotoExposureTriplet({
    exposureTime: state.summary.exposureTime,
    fNumber: state.summary.fNumber,
    focalLength: state.summary.focalLength,
  });
  const gps = formatPhotoGpsPresence(state.summary.gps);

  if (dimensions) techLines.push(["dimensions", dimensions]);
  if (exposure) techLines.push(["exposure", exposure]);
  if (gps) techLines.push(["gps", gps]);

  if (techLines.length === 0) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }

  return (
    <div className="flex max-w-40 flex-col gap-0.5 text-xs text-muted-foreground">
      {techLines.map(([key, line]) => (
        <div key={key} className="break-words">
          {line}
        </div>
      ))}
    </div>
  );
};

const AdminPhotoUploadDialog = ({
  photo,
  open,
  onOpenChange,
  onRefresh,
  refreshingPhotoId,
  onSaved,
}: {
  photo: PhotoListItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRefresh: (photo: PhotoListItem) => void;
  refreshingPhotoId: string | null;
  onSaved: () => void;
}) => {
  const [status, setStatus] = useState<PhotoStatus>(() => photo?.status ?? "DRAFT");
  const initialValues = useMemo<PhotoUploadDialogValues>(
    () => ({
      title: photo?.title ?? "",
      description: photo?.description ?? "",
      image: photo
        ? {
            fileAssetId: photo.fileAssetId,
            name: photo.fileAsset.name,
            url: photo.fileAsset.url,
          }
        : null,
    }),
    [photo],
  );
  const metadataState = photo ? getPhotoMetadataState(photo) : null;
  const isRefreshing = Boolean(photo && refreshingPhotoId === photo.id);

  const submit = async (values: PhotoUploadDialogValues) => {
    const payload = {
      title: values.title,
      description: values.description,
      status,
      fileAssetId: values.image?.fileAssetId ?? "",
    };

    try {
      if (photo) {
        await updatePhoto({ id: photo.id, ...payload });
        toast.success("Photo updated");
      } else {
        await createPhoto(payload);
        toast.success("Photo created");
      }
      onSaved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save photo");
      throw error;
    }
  };

  return (
    <PhotoUploadDialog
      open={open}
      onOpenChange={onOpenChange}
      dialogTitle={photo ? "Edit photo" : "Create photo"}
      submitLabel="Save photo"
      initialValues={initialValues}
      beforeDescription={
        <label className="grid gap-2 text-sm font-medium">
          Status
          <Select value={status} onValueChange={(value) => setStatus(value as PhotoStatus)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {photoStatusOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      }
      afterUpload={(isDirty) =>
        photo && metadataState ? (
          <div className="grid gap-3 rounded-md border p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-medium">EXIF metadata</span>
                <Badge variant={getMetadataStatusVariant(metadataState)}>{getMetadataStatusLabel(metadataState)}</Badge>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isRefreshing || isDirty || status !== photo.status}
                onClick={() => onRefresh(photo)}
              >
                <RefreshCw className={isRefreshing ? "animate-spin" : undefined} />
                {isRefreshing
                  ? "Refreshing..."
                  : metadataState.status === "SUCCESS"
                    ? "Refresh metadata"
                    : "Extract metadata"}
              </Button>
            </div>
            {metadataState.status === "SUCCESS" ? (
              <div className="flex flex-wrap gap-3 text-muted-foreground">
                {getCaptureTimeLines(metadataState.summary).length > 0 ? (
                  getCaptureTimeLines(metadataState.summary).map((line) => <span key={line}>{line}</span>)
                ) : (
                  <span>No capture date</span>
                )}
                <span>
                  {formatPhotoDimensions(metadataState.summary.width, metadataState.summary.height) ?? "No dimensions"}
                </span>
                <span>{metadataState.summary.cameraLabel ?? "No camera"}</span>
                <span>
                  {formatPhotoExposureTriplet({
                    exposureTime: metadataState.summary.exposureTime,
                    fNumber: metadataState.summary.fNumber,
                    focalLength: metadataState.summary.focalLength,
                  }) ?? "No exposure details"}
                </span>
                <span>{formatPhotoGpsPresence(metadataState.summary.gps)}</span>
                <span>Parsed {formatDate(metadataState.metadata.exifParse.parsedAt)}</span>
              </div>
            ) : null}
            {metadataState.status === "FAILED" || metadataState.status === "STALE" ? (
              <div className="text-muted-foreground">{metadataState.errorMessage}</div>
            ) : null}
            {metadataState.status === "MISSING" ? (
              <div className="text-muted-foreground">
                Metadata has not been extracted yet. Extract to read capture date, camera, and GPS when available.
              </div>
            ) : null}
          </div>
        ) : null
      }
      onSubmit={submit}
    />
  );
};

export const PhotosAdminPanel = ({ photos }: { photos: PhotoListItem[] }) => {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState<PhotoListItem | null>(null);
  const [refreshingPhotoId, setRefreshingPhotoId] = useState<string | null>(null);

  const deleteConfirm = useDeleteRowConfirm<PhotoListItem>({
    deleteAction: deletePhoto,
    title: "Delete photo?",
    getDescription: (row) => `This will remove "${row.title}" from the admin photos list.`,
    deletedMsg: "Photo deleted",
    notFoundMsg: "Photo not found",
  });

  const handleRefresh = useCallback(
    (photo: PhotoListItem) => {
      setRefreshingPhotoId(photo.id);

      void (async () => {
        try {
          const metadata = await refreshPhotoExifMetadata(photo.id);

          if (metadata.exifParse.status === "SUCCESS") {
            toast.success("Photo metadata extracted");
          } else {
            toast.error(metadata.exifParse.errorMessage ?? "Photo metadata extraction failed");
          }

          router.refresh();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Photo metadata extraction failed");
        } finally {
          setRefreshingPhotoId(null);
        }
      })();
    },
    [router],
  );

  const columns = useMemo<ColumnDef<PhotoListItem>[]>(
    () => [
      {
        id: "preview",
        header: "",
        cell: ({ row }) => {
          const preview = getPhotoPreviewImage(row.original);

          return (
            <div className="flex size-14 items-center justify-center overflow-hidden rounded-md border bg-muted">
              {preview ? (
                <img
                  src={getFileThumbnailUrl(preview.id)}
                  alt={row.original.title}
                  className="size-full object-cover"
                />
              ) : (
                <ImageIcon className="size-5 text-muted-foreground" />
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "title",
        header: ({ column }) => <SortableHeader column={column} label="Title" />,
        cell: ({ row }) => <div className="font-medium">{row.original.title}</div>,
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge variant={row.original.status === "PUBLISHED" ? "default" : "secondary"}>
            {formatPhotoStatus(row.original.status)}
          </Badge>
        ),
      },
      {
        id: "metadata",
        header: "EXIF",
        cell: ({ row }) => <PhotoMetadataStatus photo={row.original} />,
      },
      {
        id: "exifTech",
        header: "EXIF details",
        cell: ({ row }) => <PhotoExifTechDetails photo={row.original} />,
      },
      {
        id: "hikes",
        header: "Trips",
        cell: ({ row }) => (
          <div className="flex max-w-56 flex-col gap-1">
            {row.original.hikes.length > 0 ? (
              row.original.hikes.slice(0, 2).map(({ hike }) => (
                <div key={hike.id} className="grid gap-1">
                  <div className="truncate text-sm font-medium" title={hike.title}>
                    {hike.title}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant={hike.status === "PUBLISHED" ? "default" : "secondary"}>
                      {formatHikeStatus(hike.status)}
                    </Badge>
                    <Badge variant="outline">{formatHikeType(hike.type)}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">{formatHikeDateRange(hike)}</div>
                </div>
              ))
            ) : (
              <span className="text-sm text-muted-foreground">None</span>
            )}
            {row.original.hikes.length > 2 ? <Badge variant="outline">+{row.original.hikes.length - 2}</Badge> : null}
          </div>
        ),
      },
      {
        accessorKey: "updatedAt",
        header: "Updated",
        cell: ({ row }) => formatDate(row.original.updatedAt),
      },
      {
        id: "actions",
        cell: ({ row }) => (
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Extract metadata"
              disabled={refreshingPhotoId === row.original.id}
              onClick={() => handleRefresh(row.original)}
            >
              <RefreshCw className={`size-4 ${refreshingPhotoId === row.original.id ? "animate-spin" : ""}`} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Edit photo"
              onClick={() => {
                setEditingPhoto(row.original);
                setFormOpen(true);
              }}
            >
              <Edit className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Delete photo"
              onClick={() => deleteConfirm.setTarget(row.original)}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ),
      },
    ],
    [handleRefresh, refreshingPhotoId],
  );

  const handleCreateClick = () => {
    setEditingPhoto(null);
    setFormOpen(true);
  };

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex justify-end">
        <Button type="button" onClick={handleCreateClick}>
          <Plus />
          Add photo
        </Button>
      </div>
      <DataTable data={photos} columns={columns} pagination={{ pageSize: 10 }} />
      <AdminPhotoUploadDialog
        key={editingPhoto?.id ?? "create"}
        photo={editingPhoto}
        open={formOpen}
        onRefresh={handleRefresh}
        refreshingPhotoId={refreshingPhotoId}
        onSaved={() => router.refresh()}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingPhoto(null);
        }}
      />
      <ConfirmDialog {...deleteConfirm.confirmDialogProps} />
    </div>
  );
};
