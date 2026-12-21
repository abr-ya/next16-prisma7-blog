import "server-only";

import { revalidatePath } from "next/cache";

import type { FileAsset } from "@/generated/prisma/client";
import type { FileAssetPurpose, FileAssetStatus, FileAssetVisibility } from "@/generated/prisma/enums";
import { authSession } from "@/lib/auth-utils";
import { hasAdminRole } from "@/lib/auth-roles";
import { isOwnerPreviewImageAsset, isThumbnailEligibleFileAsset } from "@/lib/file-thumbnail";
import { GENERAL_FILE_USER_STORAGE_LIMIT_BYTES } from "@/lib/file-upload-limits";
import prisma from "@/lib/prisma";

const ACTIVE_FILE_STATUS: FileAssetStatus = "ACTIVE";

type FileAssetPhotoAccess = {
  status: string;
  hikes: {
    hikeId: string;
  }[];
  albums: {
    albumId: string;
  }[];
};

export type UserFileStats = {
  count: number;
  storageUsedBytes: number;
  storageLimitBytes: number;
  storageRemainingBytes: number;
};

export type UploadThingUsagePoint = {
  label: string;
  route: string;
  surface: string;
  status: "tracked" | "legacy";
  notes: string;
};

export type UploadThingFileAssetInput = {
  userId: string;
  fileKey: string;
  customId?: string | null;
  url: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  // feature-168: best-effort pixel dimensions of an image upload.
  width?: number | null;
  height?: number | null;
  purpose?: FileAssetPurpose;
  visibility?: FileAssetVisibility;
};

const getRequiredUserId = async () => {
  const session = await authSession();

  if (!session) throw new Error("Unauthorized: User Id not found");

  return session.user.id;
};

export const getUserFileStats = async (userId: string): Promise<UserFileStats> => {
  const [count, aggregate] = await Promise.all([
    prisma.fileAsset.count({
      where: {
        ownerUserId: userId,
        status: ACTIVE_FILE_STATUS,
      },
    }),
    prisma.fileAsset.aggregate({
      where: {
        ownerUserId: userId,
        status: ACTIVE_FILE_STATUS,
      },
      _sum: {
        sizeBytes: true,
      },
    }),
  ]);
  const storageUsedBytes = aggregate._sum.sizeBytes ?? 0;

  return {
    count,
    storageUsedBytes,
    storageLimitBytes: GENERAL_FILE_USER_STORAGE_LIMIT_BYTES,
    storageRemainingBytes: Math.max(0, GENERAL_FILE_USER_STORAGE_LIMIT_BYTES - storageUsedBytes),
  };
};

export const getCurrentUserFileStats = async () => {
  const userId = await getRequiredUserId();

  return getUserFileStats(userId);
};

export const listCurrentUserFileAssets = async (): Promise<FileAsset[]> => {
  const userId = await getRequiredUserId();

  return prisma.fileAsset.findMany({
    where: {
      ownerUserId: userId,
      status: ACTIVE_FILE_STATUS,
    },
    orderBy: {
      uploadedAt: "desc",
    },
  });
};

export type FileAssetWithOwner = FileAsset & {
  owner: {
    name: string;
  };
};

export const listTrackedFileAssets = async (): Promise<FileAssetWithOwner[]> => {
  await getRequiredUserId();

  return prisma.fileAsset.findMany({
    include: {
      owner: {
        select: {
          name: true,
        },
      },
    },
    orderBy: {
      uploadedAt: "desc",
    },
  });
};

export const getUploadThingUsagePoints = (): UploadThingUsagePoint[] => [
  {
    label: "General files",
    route: "fileUploader",
    surface: "/admin/files",
    status: "tracked",
    notes: "New first-party FileAsset flow for admin uploads.",
  },
  {
    label: "Track GPX files",
    route: "trackGpxUploader",
    surface: "/admin/tracks",
    status: "tracked",
    notes: "Dedicated authenticated GPX upload flow that records TRACK_GPX file assets.",
  },
  {
    label: "Outdoor photo images",
    route: "outdoorPhotoImageUploader",
    surface: "/admin/photos",
    status: "tracked",
    notes: "Dedicated authenticated image upload flow that records OUTDOOR_PHOTO_IMAGE file assets.",
  },
  {
    label: "Rich-text post images",
    route: "imageUploader",
    surface: "components/common/rich-text-editor.tsx",
    status: "legacy",
    notes: "Stored in post HTML and synced to PostImage when posts are saved.",
  },
  {
    label: "Admin image uploader",
    route: "imageUploader",
    surface: "components/admin-pages/image-uploader.tsx",
    status: "legacy",
    notes: "Used by admin forms as URL-only media controls.",
  },
  {
    label: "Markdown doc preview image",
    route: "imageUploader",
    surface: "components/admin-pages/md-doc-form.tsx",
    status: "legacy",
    notes: "Stored as MdDoc.previewImageUrl and not migrated to FileAsset in this slice.",
  },
  {
    label: "Blog post image",
    route: "imageUploader",
    surface: "components/admin-pages/post-form.tsx",
    status: "legacy",
    notes: "Stored as Post.imageUrl and not migrated to FileAsset in this slice.",
  },
];

export const canUserUploadGeneralFiles = async (userId: string, incomingBytes = 0) => {
  const stats = await getUserFileStats(userId);

  return stats.storageUsedBytes + incomingBytes <= stats.storageLimitBytes;
};

export const recordUploadThingFileAsset = async ({
  userId,
  fileKey,
  customId,
  url,
  name,
  mimeType,
  sizeBytes,
  width = null,
  height = null,
  purpose = "ADMIN_UPLOAD",
  visibility = "PRIVATE",
}: UploadThingFileAssetInput) => {
  const fileAsset = await prisma.fileAsset.upsert({
    where: {
      fileKey,
    },
    create: {
      provider: "UPLOADTHING",
      fileKey,
      customId,
      url,
      name,
      mimeType,
      sizeBytes,
      width,
      height,
      purpose,
      visibility,
      status: ACTIVE_FILE_STATUS,
      ownerUserId: userId,
    },
    update: {
      customId,
      url,
      name,
      mimeType,
      sizeBytes,
      width,
      height,
      purpose,
      visibility,
      status: ACTIVE_FILE_STATUS,
      ownerUserId: userId,
      deletedAt: null,
    },
  });

  revalidatePath("/admin/files");

  return fileAsset;
};

const publishedPhotoInclude = {
  photo: {
    select: {
      status: true,
      hikes: {
        where: {
          hike: {
            status: "PUBLISHED",
          },
        },
        select: {
          hikeId: true,
        },
        take: 1,
      },
      // feature-168: a published album is a second guest-visibility surface
      // for a published photo, mirroring the published-trip branch.
      albums: {
        where: {
          album: {
            status: "PUBLISHED",
          },
        },
        select: {
          albumId: true,
        },
        take: 1,
      },
    },
  },
} as const;

const isPublishedPhotoAsset = (fileAsset: { purpose: FileAssetPurpose; photo: FileAssetPhotoAccess | null }) =>
  fileAsset.purpose === "OUTDOOR_PHOTO_IMAGE" &&
  fileAsset.photo?.status === "PUBLISHED" &&
  (fileAsset.photo.hikes.length > 0 || fileAsset.photo.albums.length > 0);

const assertOwnerOrAdminAccess = async (fileAsset: FileAsset, userId?: string) => {
  if (!userId) {
    throw new Error("Authentication required");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });

  const isOwner = fileAsset.ownerUserId === userId;
  const isAdmin = hasAdminRole(user?.role);

  if (!isOwner && !isAdmin) {
    throw new Error("Access denied");
  }
};

export const getFileAssetForDownload = async (fileId: string, userId?: string) => {
  const fileAsset = await prisma.fileAsset.findUnique({
    where: {
      id: fileId,
    },
    include: publishedPhotoInclude,
  });

  if (!fileAsset || fileAsset.status !== ACTIVE_FILE_STATUS) {
    throw new Error("File not found");
  }

  if (isPublishedPhotoAsset(fileAsset)) {
    if (!userId) {
      throw new Error("Authentication required");
    }

    return fileAsset;
  }

  // Check access based on visibility
  if (fileAsset.visibility === "PRIVATE") {
    await assertOwnerOrAdminAccess(fileAsset, userId);
  }

  // PUBLIC and UNLISTED files are accessible to anyone with the link

  return fileAsset;
};

/**
 * Guest-safe thumbnail access for published outdoor photo images belonging to a
 * published trip or a published album, the owner of a saved-item image, and
 * administrator previews of active outdoor photo images in admin workflows. The
 * `publicCache` flag tells the route whether the response may be cached by a
 * shared cache: only a published photo may, an owner-only asset never.
 */
export const getFileAssetForThumbnail = async (fileId: string) => {
  const fileAsset = await prisma.fileAsset.findUnique({
    where: {
      id: fileId,
    },
    include: publishedPhotoInclude,
  });

  // An inactive asset is reported as missing, every other rejection as forbidden.
  if (!fileAsset || fileAsset.status !== ACTIVE_FILE_STATUS) {
    throw new Error("File not found");
  }

  if (isPublishedPhotoAsset(fileAsset) && isThumbnailEligibleFileAsset(fileAsset)) {
    return { fileAsset, publicCache: true };
  }

  const session = await authSession();

  if (!session) {
    throw new Error("Access denied");
  }

  // feature-164: the owner sees their own saved-item image; anyone else is
  // refused, and the response is never publicly cacheable.
  if (isOwnerPreviewImageAsset(fileAsset)) {
    await assertOwnerOrAdminAccess(fileAsset, session.user.id);

    return { fileAsset, publicCache: false };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  });

  if (!hasAdminRole(user?.role) || !isThumbnailEligibleFileAsset(fileAsset)) {
    throw new Error("Access denied");
  }

  return { fileAsset, publicCache: false };
};

export const logFileDownload = async (fileId: string, userId?: string, ipAddress?: string) => {
  try {
    if (!userId) return;

    await prisma.log.create({
      data: {
        action: "downloadFile",
        userId,
        details: JSON.stringify({
          fileId,
          ipAddress,
          timestamp: new Date().toISOString(),
        }),
      },
    });
  } catch (err) {
    console.error("Failed to log file download:", err);
  }
};
