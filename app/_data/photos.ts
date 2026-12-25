"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import type { PhotoStatus } from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/auth-utils";
import { markPhotoExifMetadataStale } from "@/lib/photo-exif-metadata";
import { ensureEligiblePhotoFileAsset, parseAndStorePhotoExifMetadata } from "@/lib/photo-library.server";
import { normalizePhotoInput } from "@/lib/photos";

export type PhotoActionValues = {
  id?: string;
  title: string;
  description?: string | null;
  status?: PhotoStatus;
  fileAssetId?: string | null;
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

export const refreshPhotoExifMetadata = async (id: string) => {
  await getRequiredAdminUserId();
  const metadata = await parseAndStorePhotoExifMetadata(id);

  revalidatePhotoPaths();

  return metadata;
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
