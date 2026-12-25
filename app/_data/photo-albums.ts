"use server";

import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import type { AlbumStatus, PhotoStatus } from "@/generated/prisma/enums";
import { AuthorizationError, requireActionUser } from "@/lib/auth-utils";

// feature-168: the owner-scoped album substrate of the universal photo library.
// An album groups the owner's own Photo rows; the owner resolves from the
// session, every lookup includes `userId`, and an owner may only add photos
// they own. Publishing an album changes only Album.status — no Photo row and no
// FileAssetVisibility value is ever written here.

const TITLE_MAX_LENGTH = 120;
const DESCRIPTION_MAX_LENGTH = 2000;

const albumStatusSchema = z.enum(["DRAFT", "PUBLISHED"]);

export type AlbumErrorCode = "VALIDATION" | "NOT_FOUND" | "UNAUTHORIZED";

export type AlbumFailure = { ok: false; code: AlbumErrorCode; message: string };

export type AlbumMutationResult = { ok: true } | AlbumFailure;

export type PhotoAlbumSummary = {
  id: string;
  title: string;
  description: string | null;
  status: AlbumStatus;
  photoCount: number;
  coverFileAssetId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PhotoAlbumDetailPhoto = {
  photoId: string;
  position: number;
  fileAssetId: string;
  fileAssetName: string;
  title: string;
  status: PhotoStatus;
};

export type PhotoAlbumDetail = {
  id: string;
  title: string;
  description: string | null;
  status: AlbumStatus;
  photos: PhotoAlbumDetailPhoto[];
  createdAt: Date;
  updatedAt: Date;
};

export type AlbumCreateResult = { ok: true; album: PhotoAlbumSummary } | AlbumFailure;

const getOwnerUserId = async () => {
  const user = await requireActionUser();

  return user.id;
};

const unauthorized = (): AlbumFailure => ({
  ok: false,
  code: "UNAUTHORIZED",
  message: "Authentication required",
});

const validation = (message: string): AlbumFailure => ({ ok: false, code: "VALIDATION", message });

const notFound = (message: string): AlbumFailure => ({ ok: false, code: "NOT_FOUND", message });

const normalizeTitle = (value: string | null | undefined) => {
  const title = (value ?? "").trim();

  if (!title) return { ok: false as const, message: "Album title is required" };
  if (title.length > TITLE_MAX_LENGTH)
    return { ok: false as const, message: `Album title must be ${TITLE_MAX_LENGTH} characters or fewer` };

  return { ok: true as const, title };
};

const normalizeDescription = (value: string | null | undefined) => {
  const description = (value ?? "").trim();

  if (!description) return { ok: true as const, description: null };
  if (description.length > DESCRIPTION_MAX_LENGTH)
    return { ok: false as const, message: `Album description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer` };

  return { ok: true as const, description };
};

const normalizePhotoIds = (value: unknown) => {
  if (!Array.isArray(value)) return { ok: false as const, message: "Photo list is required" };

  const photoIds = value.map((id) => (typeof id === "string" ? id.trim() : ""));

  if (photoIds.some((id) => !id)) return { ok: false as const, message: "Photo list contains an invalid id" };
  if (new Set(photoIds).size !== photoIds.length)
    return { ok: false as const, message: "Photo list contains duplicates" };

  return { ok: true as const, photoIds };
};

// The two-phase dense rewrite: every row first moves to a unique negative
// position (no existing position can collide), then to its final index. This
// is the shape `normalizeHikePhotoPositions` already uses for trip photos.
const applyAlbumPhotoOrder = async (tx: Prisma.TransactionClient, albumId: string, orderedPhotoIds: string[]) => {
  for (const [index, photoId] of orderedPhotoIds.entries()) {
    await tx.albumToPhotos.update({
      where: { albumId_photoId: { albumId, photoId } },
      data: { position: -(index + 1) },
    });
  }

  for (const [index, photoId] of orderedPhotoIds.entries()) {
    await tx.albumToPhotos.update({
      where: { albumId_photoId: { albumId, photoId } },
      data: { position: index },
    });
  }
};

const normalizeAlbumPhotoPositions = async (tx: Prisma.TransactionClient, albumId: string) => {
  const rows = await tx.albumToPhotos.findMany({
    where: { albumId },
    orderBy: [{ position: "asc" }, { assignedAt: "asc" }],
    select: { photoId: true },
  });

  await applyAlbumPhotoOrder(
    tx,
    albumId,
    rows.map((row) => row.photoId),
  );
};

const findOwnedAlbum = async (albumId: string, userId: string) => {
  const { default: prisma } = await import("@/lib/prisma");

  return prisma.album.findFirst({
    where: { id: albumId, userId },
    select: { id: true },
  });
};

export const getOwnerAlbums = async (): Promise<PhotoAlbumSummary[]> => {
  const userId = await getOwnerUserId();
  const { default: prisma } = await import("@/lib/prisma");
  const albums = (await prisma.album.findMany({
    where: { userId },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { photos: true } },
      photos: {
        orderBy: { position: "asc" },
        take: 1,
        select: { photo: { select: { fileAssetId: true } } },
      },
    },
  })) as Array<{
    id: string;
    title: string;
    description: string | null;
    status: AlbumStatus;
    createdAt: Date;
    updatedAt: Date;
    _count: { photos: number };
    photos: Array<{ photo: { fileAssetId: string } }>;
  }>;

  return albums.map(({ _count, photos, ...album }) => ({
    ...album,
    photoCount: _count.photos,
    coverFileAssetId: photos[0]?.photo.fileAssetId ?? null,
  }));
};

export const getOwnerAlbumById = async (id: string | null | undefined): Promise<PhotoAlbumDetail | null> => {
  const userId = await getOwnerUserId();
  const albumId = (id ?? "").trim();

  if (!albumId) return null;

  const { default: prisma } = await import("@/lib/prisma");
  const album = (await prisma.album.findFirst({
    where: { id: albumId, userId },
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      photos: {
        orderBy: { position: "asc" },
        select: {
          photoId: true,
          position: true,
          photo: {
            select: {
              title: true,
              status: true,
              fileAssetId: true,
              fileAsset: { select: { name: true } },
            },
          },
        },
      },
    },
  })) as {
    id: string;
    title: string;
    description: string | null;
    status: AlbumStatus;
    createdAt: Date;
    updatedAt: Date;
    photos: Array<{
      photoId: string;
      position: number;
      photo: { title: string; status: PhotoStatus; fileAssetId: string; fileAsset: { name: string } };
    }>;
  } | null;

  if (!album) return null;

  return {
    id: album.id,
    title: album.title,
    description: album.description,
    status: album.status,
    createdAt: album.createdAt,
    updatedAt: album.updatedAt,
    photos: album.photos.map(({ photoId, position, photo }) => ({
      photoId,
      position,
      fileAssetId: photo.fileAssetId,
      fileAssetName: photo.fileAsset.name,
      title: photo.title,
      status: photo.status,
    })),
  };
};

export const createAlbum = async (values: {
  title?: string | null;
  description?: string | null;
}): Promise<AlbumCreateResult> => {
  try {
    const userId = await getOwnerUserId();
    const title = normalizeTitle(values.title);

    if (!title.ok) return validation(title.message);

    const description = normalizeDescription(values.description);

    if (!description.ok) return validation(description.message);

    const { default: prisma } = await import("@/lib/prisma");
    const album = await prisma.album.create({
      data: { title: title.title, description: description.description, userId },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return { ok: true, album: { ...album, photoCount: 0, coverFileAssetId: null } };
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const updateAlbum = async ({
  id,
  title: rawTitle,
  description: rawDescription,
}: {
  id: string | null | undefined;
  title?: string | null;
  description?: string | null;
}): Promise<AlbumMutationResult> => {
  try {
    const userId = await getOwnerUserId();
    const albumId = (id ?? "").trim();

    if (!albumId) return validation("Album id is required");

    const existing = await findOwnedAlbum(albumId, userId);

    if (!existing) return notFound("Album not found");

    const title = normalizeTitle(rawTitle);

    if (!title.ok) return validation(title.message);

    const description = normalizeDescription(rawDescription);

    if (!description.ok) return validation(description.message);

    const { default: prisma } = await import("@/lib/prisma");

    await prisma.album.update({
      where: { id: existing.id },
      data: { title: title.title, description: description.description },
    });

    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const setAlbumStatus = async ({
  id,
  status,
}: {
  id: string | null | undefined;
  status: unknown;
}): Promise<AlbumMutationResult> => {
  try {
    const userId = await getOwnerUserId();
    const albumId = (id ?? "").trim();

    if (!albumId) return validation("Album id is required");

    const parsedStatus = albumStatusSchema.safeParse(status);

    if (!parsedStatus.success) return validation("Album status is invalid");

    const existing = await findOwnedAlbum(albumId, userId);

    if (!existing) return notFound("Album not found");

    const { default: prisma } = await import("@/lib/prisma");

    // Publishing changes only Album.status. No Photo row and no
    // FileAssetVisibility value is written — guest access is derived at read
    // time in app/_data/files.ts.
    await prisma.album.update({
      where: { id: existing.id },
      data: { status: parsedStatus.data },
    });

    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const deleteAlbum = async (id: string | null | undefined): Promise<AlbumMutationResult> => {
  try {
    const userId = await getOwnerUserId();
    const albumId = (id ?? "").trim();

    if (!albumId) return validation("Album id is required");

    const existing = await findOwnedAlbum(albumId, userId);

    if (!existing) return notFound("Album not found");

    const { default: prisma } = await import("@/lib/prisma");

    await prisma.album.delete({ where: { id: existing.id } });

    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const addPhotoToAlbum = async ({
  albumId: rawAlbumId,
  photoId: rawPhotoId,
}: {
  albumId: string | null | undefined;
  photoId: string | null | undefined;
}): Promise<AlbumMutationResult> => {
  try {
    const userId = await getOwnerUserId();
    const albumId = (rawAlbumId ?? "").trim();
    const photoId = (rawPhotoId ?? "").trim();

    if (!albumId || !photoId) return validation("Album and photo ids are required");

    const existingAlbum = await findOwnedAlbum(albumId, userId);

    if (!existingAlbum) return notFound("Album not found");

    const { default: prisma } = await import("@/lib/prisma");
    const ownedPhoto = await prisma.photo.findFirst({
      where: { id: photoId, userId },
      select: { id: true },
    });

    if (!ownedPhoto) return notFound("Photo not found");

    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Serialize appends per album: position uniqueness would otherwise race.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${albumId}))`;

      const existingMembership = await tx.albumToPhotos.findUnique({
        where: { albumId_photoId: { albumId, photoId } },
        select: { photoId: true },
      });

      if (existingMembership) return;

      const lastMembership = await tx.albumToPhotos.findFirst({
        where: { albumId },
        orderBy: { position: "desc" },
        select: { position: true },
      });

      await tx.albumToPhotos.create({
        data: { albumId, photoId, position: (lastMembership?.position ?? -1) + 1 },
      });
    });

    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const removePhotoFromAlbum = async ({
  albumId: rawAlbumId,
  photoId: rawPhotoId,
}: {
  albumId: string | null | undefined;
  photoId: string | null | undefined;
}): Promise<AlbumMutationResult> => {
  try {
    const userId = await getOwnerUserId();
    const albumId = (rawAlbumId ?? "").trim();
    const photoId = (rawPhotoId ?? "").trim();

    if (!albumId || !photoId) return validation("Album and photo ids are required");

    const existingAlbum = await findOwnedAlbum(albumId, userId);

    if (!existingAlbum) return notFound("Album not found");

    const { default: prisma } = await import("@/lib/prisma");

    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const membership = await tx.albumToPhotos.findUnique({
        where: { albumId_photoId: { albumId, photoId } },
        select: { photoId: true },
      });

      if (!membership) return;

      await tx.albumToPhotos.delete({ where: { albumId_photoId: { albumId, photoId } } });
      await normalizeAlbumPhotoPositions(tx, albumId);
    });

    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const reorderAlbumPhotos = async ({
  albumId: rawAlbumId,
  photoIds: rawPhotoIds,
}: {
  albumId: string | null | undefined;
  photoIds: unknown;
}): Promise<AlbumMutationResult> => {
  try {
    const userId = await getOwnerUserId();
    const albumId = (rawAlbumId ?? "").trim();

    if (!albumId) return validation("Album id is required");

    const photoIds = normalizePhotoIds(rawPhotoIds);

    if (!photoIds.ok) return validation(photoIds.message);

    const existingAlbum = await findOwnedAlbum(albumId, userId);

    if (!existingAlbum) return notFound("Album not found");

    const { default: prisma } = await import("@/lib/prisma");

    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const rows = await tx.albumToPhotos.findMany({
        where: { albumId },
        select: { photoId: true },
      });
      const currentIds = new Set(rows.map((row) => row.photoId));
      const matchesMembership =
        photoIds.photoIds.length === rows.length && photoIds.photoIds.every((photoId) => currentIds.has(photoId));

      if (!matchesMembership) throw new AlbumReorderMismatchError();

      await applyAlbumPhotoOrder(tx, albumId, photoIds.photoIds);
    });

    return { ok: true };
  } catch (error) {
    if (error instanceof AlbumReorderMismatchError) return validation("Photo list does not match the album");
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

class AlbumReorderMismatchError extends Error {}
