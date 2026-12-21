"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import type { FileAssetStatus, PhotoStatus } from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/auth-utils";
import {
  markPhotoExifMetadataStale,
  readPhotoExifMetadata,
  type PhotoExifSourceImage,
} from "@/lib/photo-exif-metadata";
import { parsePhotoExifMetadata } from "@/lib/photo-exif-parser";
import { normalizePhotoInput } from "@/lib/photos";

export type PhotoActionValues = {
  id?: string;
  title: string;
  description?: string | null;
  status?: PhotoStatus;
  fileAssetId?: string | null;
};

const ACTIVE_FILE_STATUS: FileAssetStatus = "ACTIVE";

type EligiblePhotoFileAsset = {
  id: string;
  fileKey: string;
  photo: {
    id: string;
  } | null;
};

type LinkedHikeSlug = {
  hike: {
    slug: string;
  };
};

const getRequiredAdminUserId = async () => {
  const session = await requireAdmin();

  return session.user.id;
};

const photoListInclude = {
  fileAsset: true,
  user: {
    select: {
      id: true,
      name: true,
      image: true,
    },
  },
  hikes: {
    orderBy: {
      assignedAt: "desc",
    },
    include: {
      hike: {
        select: {
          id: true,
          title: true,
          slug: true,
          startDate: true,
          endDate: true,
          type: true,
          status: true,
        },
      },
    },
  },
} satisfies Prisma.PhotoInclude;

export type PhotoListItem = Prisma.PhotoGetPayload<{
  include: typeof photoListInclude;
}>;

const revalidatePhotoPaths = () => {
  revalidatePath("/admin/photos");
  revalidatePath("/admin/files");
};

const revalidateLinkedHikePaths = (slugs: string[]) => {
  revalidatePhotoPaths();
  revalidatePath("/admin/hikes");
  revalidatePath("/admin/trips");

  slugs.forEach((slug) => {
    revalidatePath(`/hikes/${slug}`);
    revalidatePath(`/trips/${slug}`);
  });
};

const ensureEligiblePhotoFileAsset = async ({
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

export const listPhotos = async (): Promise<PhotoListItem[]> => {
  await getRequiredAdminUserId();
  const { default: prisma } = await import("@/lib/prisma");

  return prisma.photo.findMany({
    include: photoListInclude,
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
  });
};

export const getPhotoById = async (id: string): Promise<PhotoListItem | null> => {
  await getRequiredAdminUserId();
  const { default: prisma } = await import("@/lib/prisma");

  return prisma.photo.findUnique({
    where: { id },
    include: photoListInclude,
  });
};

export const createPhoto = async (values: PhotoActionValues) => {
  const userId = await getRequiredAdminUserId();
  const data = normalizePhotoInput(values);
  const { default: prisma } = await import("@/lib/prisma");

  await ensureEligiblePhotoFileAsset({ fileAssetId: data.fileAssetId, userId });

  const photo = await prisma.photo.create({
    data: {
      title: data.title,
      description: data.description,
      status: data.status,
      userId,
      fileAssetId: data.fileAssetId,
    },
    include: photoListInclude,
  });

  revalidatePhotoPaths();

  return photo;
};

export const updatePhoto = async (values: PhotoActionValues) => {
  if (!values.id) {
    throw new Error("Photo id is required");
  }

  const userId = await getRequiredAdminUserId();
  const data = normalizePhotoInput(values);
  const { default: prisma } = await import("@/lib/prisma");
  const existingPhoto = await prisma.photo.findUnique({
    where: { id: values.id },
    select: {
      id: true,
      metadata: true,
      hikes: {
        select: {
          hike: {
            select: {
              slug: true,
            },
          },
        },
      },
    },
  });

  if (!existingPhoto) {
    throw new Error("Photo not found");
  }

  const nextSourceImage = await ensureEligiblePhotoFileAsset({
    fileAssetId: data.fileAssetId,
    userId,
    photoId: existingPhoto.id,
  });
  const staleMetadata = markPhotoExifMetadataStale(existingPhoto.metadata, [nextSourceImage]);

  const photo = await prisma.photo.update({
    where: { id: existingPhoto.id },
    data: {
      title: data.title,
      description: data.description,
      status: data.status,
      fileAssetId: data.fileAssetId,
      ...(staleMetadata ? { metadata: staleMetadata as Prisma.InputJsonValue } : {}),
    },
    include: photoListInclude,
  });

  revalidateLinkedHikePaths((existingPhoto.hikes as LinkedHikeSlug[]).map(({ hike }) => hike.slug));

  return photo;
};

type PhotoRefreshImage = {
  id: string;
  fileKey: string;
  url: string;
  purpose: string;
  status: FileAssetStatus;
};

export const refreshPhotoExifMetadata = async (id: string) => {
  await getRequiredAdminUserId();
  const { default: prisma } = await import("@/lib/prisma");
  const photo = (await prisma.photo.findUnique({
    where: { id },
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

  revalidatePhotoPaths();

  return metadataToPersist;
};

export const deletePhoto = async (id: string) => {
  await getRequiredAdminUserId();
  const { default: prisma } = await import("@/lib/prisma");
  const existingPhoto = await prisma.photo.findUnique({
    where: { id },
    select: {
      id: true,
      hikes: {
        select: {
          hike: {
            select: {
              slug: true,
            },
          },
        },
      },
    },
  });

  if (!existingPhoto) {
    return { success: false };
  }

  await prisma.photo.delete({
    where: { id: existingPhoto.id },
  });

  revalidateLinkedHikePaths((existingPhoto.hikes as LinkedHikeSlug[]).map(({ hike }) => hike.slug));

  return { success: true };
};
