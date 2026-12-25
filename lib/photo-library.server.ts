import type { Prisma } from "@/generated/prisma/client";
import type { FileAssetStatus } from "@/generated/prisma/enums";
import { readPhotoExifMetadata, type PhotoExifSourceImage } from "@/lib/photo-exif-metadata";
import { parsePhotoExifMetadata } from "@/lib/photo-exif-parser";

// feature-169: shared server-side helpers for the administrator photo module
// (app/_data/photos.ts) and the owner photo module (app/_data/my-photos.ts).
// Access checks stay in the action modules; everything here assumes the caller
// has already decided who is allowed to use the asset or the photo.

const ACTIVE_FILE_STATUS: FileAssetStatus = "ACTIVE";

type EligiblePhotoFileAsset = {
  id: string;
  fileKey: string;
  photo: {
    id: string;
  } | null;
};

type PhotoRefreshImage = {
  id: string;
  fileKey: string;
  url: string;
  purpose: string;
  status: FileAssetStatus;
};

export const ensureEligiblePhotoFileAsset = async ({
  fileAssetId,
  userId,
  photoId,
}: {
  fileAssetId: string;
  userId: string;
  photoId?: string;
}): Promise<PhotoExifSourceImage> => {
  const { default: prisma } = await import("@/lib/prisma");
  const fileAsset: EligiblePhotoFileAsset | null = await prisma.fileAsset.findFirst({
    where: {
      id: fileAssetId,
      ownerUserId: userId,
      purpose: "OUTDOOR_PHOTO_IMAGE",
      status: ACTIVE_FILE_STATUS,
    },
    select: {
      id: true,
      fileKey: true,
      photo: {
        select: {
          id: true,
        },
      },
    },
  });

  if (!fileAsset) {
    throw new Error("Selected image file is not eligible for photos");
  }

  if (fileAsset.photo && fileAsset.photo.id !== photoId) {
    throw new Error("Selected image file is already linked to another photo");
  }

  return {
    fileAssetId: fileAsset.id,
    fileKey: fileAsset.fileKey,
    sortOrder: 0,
  };
};

export const parseAndStorePhotoExifMetadata = async (photoId: string) => {
  const { default: prisma } = await import("@/lib/prisma");
  const photo = (await prisma.photo.findUnique({
    where: { id: photoId },
    select: {
      id: true,
      metadata: true,
      fileAsset: {
        select: {
          id: true,
          fileKey: true,
          url: true,
          purpose: true,
          status: true,
        },
      },
    },
  })) as { id: string; metadata: Prisma.JsonValue | null; fileAsset: PhotoRefreshImage } | null;

  if (!photo) {
    throw new Error("Photo not found");
  }

  if (photo.fileAsset.purpose !== "OUTDOOR_PHOTO_IMAGE" || photo.fileAsset.status !== ACTIVE_FILE_STATUS) {
    throw new Error("Selected image file is not eligible for photos");
  }

  const metadata = await parsePhotoExifMetadata({
    images: [
      {
        fileAssetId: photo.fileAsset.id,
        fileKey: photo.fileAsset.fileKey,
        sortOrder: 0,
        url: photo.fileAsset.url,
      },
    ],
  });
  const previousMapCoordinate = readPhotoExifMetadata(photo.metadata)?.mapCoordinate;
  const metadataToPersist =
    previousMapCoordinate !== undefined ? { ...metadata, mapCoordinate: previousMapCoordinate } : metadata;

  await prisma.photo.update({
    where: { id: photo.id },
    data: { metadata: metadataToPersist as Prisma.InputJsonValue },
  });

  return metadataToPersist;
};
