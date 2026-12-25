"use server";

import { revalidatePath } from "next/cache";

import { Prisma } from "@/generated/prisma/client";
import type { FileAssetStatus, PhotoStatus } from "@/generated/prisma/enums";
import { AuthorizationError, requireActionUser } from "@/lib/auth-utils";
import { markPhotoExifMetadataStale } from "@/lib/photo-exif-metadata";
import { ensureEligiblePhotoFileAsset, parseAndStorePhotoExifMetadata } from "@/lib/photo-library.server";
import { normalizePhotoInput, type NormalizedPhotoInput } from "@/lib/photos";
import type { PhotoExifSourceImage } from "@/lib/photo-exif-metadata";

// feature-169: the owner's photo library surface. The owner resolves from the
// session, every mutation reads its photo with `where: { id, userId }`, and the
// shared eligibility helper checks that an uploaded asset is the caller's own
// active, unbound OUTDOOR_PHOTO_IMAGE. Nothing here writes FileAssetVisibility;
// guest access stays derived from published trip/album membership in
// app/_data/files.ts.

export type OwnerPhotoItem = {
  id: string;
  title: string;
  description: string | null;
  status: PhotoStatus;
  metadata: Prisma.JsonValue | null;
  fileAssetId: string;
  fileAsset: {
    id: string;
    fileKey: string;
    name: string;
    url: string;
    mimeType: string;
    width: number | null;
    height: number | null;
    status: FileAssetStatus;
  };
  albums: Array<{ albumId: string; albumTitle: string }>;
  createdAt: Date;
  updatedAt: Date;
};

export type OwnerPhotoErrorCode = "VALIDATION" | "NOT_FOUND" | "UNAUTHORIZED";

export type OwnerPhotoFailure = { ok: false; code: OwnerPhotoErrorCode; message: string };

export type OwnerPhotoSaveResult = { ok: true; photo: OwnerPhotoItem } | OwnerPhotoFailure;

export type OwnerPhotoMutationResult = { ok: true } | OwnerPhotoFailure;

export type OwnerPhotoValues = {
  title?: string | null;
  description?: string | null;
  status?: PhotoStatus | null;
  fileAssetId?: string | null;
};

const ownerPhotoSelect = {
  id: true,
  title: true,
  description: true,
  status: true,
  metadata: true,
  fileAssetId: true,
  fileAsset: {
    select: {
      id: true,
      fileKey: true,
      name: true,
      url: true,
      mimeType: true,
      width: true,
      height: true,
      status: true,
    },
  },
  albums: {
    select: {
      albumId: true,
      album: { select: { title: true } },
    },
  },
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PhotoSelect;

type OwnerPhotoRow = Prisma.PhotoGetPayload<{ select: typeof ownerPhotoSelect }>;

const toOwnerPhotoItem = (photo: OwnerPhotoRow): OwnerPhotoItem => ({
  id: photo.id,
  title: photo.title,
  description: photo.description,
  status: photo.status,
  metadata: photo.metadata,
  fileAssetId: photo.fileAssetId,
  fileAsset: photo.fileAsset,
  albums: photo.albums.map(({ albumId, album }) => ({ albumId, albumTitle: album.title })),
  createdAt: photo.createdAt,
  updatedAt: photo.updatedAt,
});

const getOwnerUserId = async () => {
  const user = await requireActionUser();

  return user.id;
};

const unauthorized = (): OwnerPhotoFailure => ({
  ok: false,
  code: "UNAUTHORIZED",
  message: "Authentication required",
});

const validation = (message: string): OwnerPhotoFailure => ({ ok: false, code: "VALIDATION", message });

const notFound = (message: string): OwnerPhotoFailure => ({ ok: false, code: "NOT_FOUND", message });

const isUniqueConstraintError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

const revalidateOwnerPhotoPaths = () => {
  revalidatePath("/my/photos");
  revalidatePath("/admin/photos");
};

const preparePhotoValues = async ({
  userId,
  photoId,
  values,
}: {
  userId: string;
  photoId?: string;
  values: OwnerPhotoValues;
}): Promise<{ ok: true; data: NormalizedPhotoInput; source: PhotoExifSourceImage } | OwnerPhotoFailure> => {
  let data: NormalizedPhotoInput;

  try {
    data = normalizePhotoInput({
      title: values.title ?? "",
      description: values.description,
      status: (values.status ?? "DRAFT") as PhotoStatus,
      fileAssetId: values.fileAssetId,
    });
  } catch (error) {
    return validation(error instanceof Error ? error.message : "Invalid photo input");
  }

  try {
    const source = await ensureEligiblePhotoFileAsset({ fileAssetId: data.fileAssetId, userId, photoId });

    return { ok: true, data, source };
  } catch (error) {
    return validation(error instanceof Error ? error.message : "Selected image file is not eligible for photos");
  }
};

export const getOwnerPhotos = async (): Promise<OwnerPhotoItem[]> => {
  const userId = await getOwnerUserId();
  const { default: prisma } = await import("@/lib/prisma");
  const photos = (await prisma.photo.findMany({
    where: { userId },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    select: ownerPhotoSelect,
  })) as OwnerPhotoRow[];

  return photos.map(toOwnerPhotoItem);
};

export const createOwnedPhoto = async (values: OwnerPhotoValues): Promise<OwnerPhotoSaveResult> => {
  try {
    const userId = await getOwnerUserId();
    const prepared = await preparePhotoValues({ userId, values });

    if (!prepared.ok) return prepared;

    const { default: prisma } = await import("@/lib/prisma");

    try {
      const created = (await prisma.photo.create({
        data: {
          title: prepared.data.title,
          description: prepared.data.description,
          status: prepared.data.status,
          userId,
          fileAssetId: prepared.data.fileAssetId,
        },
        select: ownerPhotoSelect,
      })) as OwnerPhotoRow;

      revalidateOwnerPhotoPaths();

      return { ok: true, photo: toOwnerPhotoItem(created) };
    } catch (error) {
      if (isUniqueConstraintError(error)) return validation("Selected image file is already linked to another photo");

      throw error;
    }
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const updateOwnedPhoto = async ({
  id,
  ...values
}: OwnerPhotoValues & { id?: string | null }): Promise<OwnerPhotoSaveResult> => {
  try {
    const userId = await getOwnerUserId();
    const photoId = (id ?? "").trim();

    if (!photoId) return validation("Photo id is required");

    const { default: prisma } = await import("@/lib/prisma");
    const existing = (await prisma.photo.findFirst({
      where: { id: photoId, userId },
      select: { id: true, metadata: true },
    })) as { id: string; metadata: Prisma.JsonValue | null } | null;

    if (!existing) return notFound("Photo not found");

    const prepared = await preparePhotoValues({ userId, photoId: existing.id, values });

    if (!prepared.ok) return prepared;

    const staleMetadata = markPhotoExifMetadataStale(existing.metadata, [prepared.source]);

    try {
      const updated = (await prisma.photo.update({
        where: { id: existing.id },
        data: {
          title: prepared.data.title,
          description: prepared.data.description,
          status: prepared.data.status,
          fileAssetId: prepared.data.fileAssetId,
          ...(staleMetadata ? { metadata: staleMetadata as Prisma.InputJsonValue } : {}),
        },
        select: ownerPhotoSelect,
      })) as OwnerPhotoRow;

      revalidateOwnerPhotoPaths();

      return { ok: true, photo: toOwnerPhotoItem(updated) };
    } catch (error) {
      if (isUniqueConstraintError(error)) return validation("Selected image file is already linked to another photo");

      throw error;
    }
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const deleteOwnedPhoto = async (id: string | null | undefined): Promise<OwnerPhotoMutationResult> => {
  try {
    const userId = await getOwnerUserId();
    const photoId = (id ?? "").trim();

    if (!photoId) return validation("Photo id is required");

    const { default: prisma } = await import("@/lib/prisma");
    const existing = await prisma.photo.findFirst({ where: { id: photoId, userId }, select: { id: true } });

    if (!existing) return notFound("Photo not found");

    await prisma.photo.delete({ where: { id: existing.id } });

    revalidateOwnerPhotoPaths();

    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const refreshOwnedPhotoExifMetadata = async (
  id: string | null | undefined,
): Promise<OwnerPhotoMutationResult> => {
  try {
    const userId = await getOwnerUserId();
    const photoId = (id ?? "").trim();

    if (!photoId) return validation("Photo id is required");

    const { default: prisma } = await import("@/lib/prisma");
    const existing = await prisma.photo.findFirst({ where: { id: photoId, userId }, select: { id: true } });

    if (!existing) return notFound("Photo not found");

    try {
      await parseAndStorePhotoExifMetadata(existing.id);
    } catch (error) {
      return validation(error instanceof Error ? error.message : "Photo metadata could not be parsed");
    }

    revalidateOwnerPhotoPaths();

    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};
