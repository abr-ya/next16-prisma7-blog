import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

const assertBefore = (content: string, guard: string, protectedRead: string, label: string) => {
  assert.ok(content.indexOf(guard) >= 0, `${label} must contain ${guard}`);
  assert.ok(content.indexOf(protectedRead) >= 0, `${label} must contain ${protectedRead}`);
  assert.ok(
    content.indexOf(guard) < content.indexOf(protectedRead),
    `${label} must authorize before its protected read`,
  );
};

const sidebar = source("components/admin-pages/admin-sidebar.tsx");
assert.match(sidebar, /Personal workspace/);
assert.match(sidebar, /Administrator controls/);
assert.match(sidebar, /\{isAdmin \? \(/);

assertBefore(source("app/admin/md-docs/page.tsx"), "await requireAdmin();", "getAllMdDocs()", "MD docs list route");
assertBefore(
  source("app/admin/md-docs/[id]/page.tsx"),
  "await requireAdmin();",
  "getMdDocById(id)",
  "MD doc detail route",
);
assertBefore(
  source("app/admin/video-channels/page.tsx"),
  "await requireAdmin();",
  "getAllVideoChannels()",
  "Video channels route",
);

const tripsPage = source("app/admin/hikes/page.tsx");
assert.match(tripsPage, /const photos = isAdmin \? await getHikePhotoOptions\(\) : \[\];/);

const tripsPanel = source("components/admin-pages/hikes-admin-panel.tsx");
assert.match(tripsPanel, /\{isAdmin \? \(/);

const posts = source("app/_data/posts.ts");
assert.match(posts, /await requireOwnerOrAdmin\(existingPost\.userId\);/);

const tracks = source("app/_data/tracks.ts");
assert.match(tracks, /where: \{ id, userId \}/);

const hikesQueries = source("app/_data/hikes/queries.ts");
assert.match(hikesQueries, /where: \{ userId \}/);
assert.match(hikesQueries, /isAcceptedHikeParticipant\(\{ hikeId: hike\.id, userId: session\.user\.id \}\)/);

const photos = source("app/_data/photos.ts");
assert.match(photos, /const session = await requireAdmin\(\);/);
assertBefore(photos, "await requireAdmin();", "prisma.", "Admin photo queries");

// Every administrator-only route in docs/workspace-access-policy.md guards at
// the page boundary (or, for photos, in the query helper it calls) before the
// protected read. The mixed `/admin` shell itself stays session-gated on
// purpose: its personal pages are `U` in the matrix.
assertBefore(
  source("app/admin/users/page.tsx"),
  "await requireAdmin();",
  "getAdminUserDirectory(",
  "Users directory route",
);
assertBefore(
  source("app/admin/content-tags/page.tsx"),
  "await requireAdmin();",
  "getAdminContentTagManagementItems(",
  "Content tags route",
);
assertBefore(source("app/admin/files/page.tsx"), "await requireAdmin();", "listTrackedFileAssets(", "Files route");
assertBefore(
  source("app/admin/track-activity-types/page.tsx"),
  "await requireAdmin();",
  "getAdminTrackActivityTypes(",
  "Track activity types route",
);
assert.match(source("app/admin/database/page.tsx"), /await requireAdmin\(\);/, "Database route");

// Owner-scoped mutations the matrix assigns to `U`/`O`; a plain session is the
// correct gate here, and the ownership predicate is what keeps it safe.
const videos = source("app/_data/videos.ts");
assert.match(videos, /prisma\.video\.deleteMany\(\{\s*where: \{ id, userId \}/);
assert.match(videos, /where: \{ id, userId \}/);

const links = source("app/_data/links.ts");
assert.match(links, /where: \{ userId: session\.user\.id \}/);

const categories = source("app/_data/categories.ts");
assert.match(categories, /requireOwnerOrAdmin\(existing\.userId\)/);

// feature-169: owner photo library and album actions stay scoped to the
// caller and never write a file asset's visibility from the owner module.
const myPhotos = source("app/_data/my-photos.ts");
assert.match(myPhotos, /where: \{ id: photoId, userId \}/);
assert.match(myPhotos, /ensureEligiblePhotoFileAsset\(/);
assert.doesNotMatch(myPhotos, /visibility:\s*["']/);

const photoAlbums = source("app/_data/photo-albums.ts");
assert.match(photoAlbums, /where: \{ id: albumId, userId \}/);
assert.match(photoAlbums, /where: \{ id: photoId, userId \}/);
assert.doesNotMatch(photoAlbums, /visibility:\s*["']/);

assertBefore(
  source("app/(public)/my/photos/page.tsx"),
  "await requireAuth();",
  "getOwnerPhotos()",
  "Photo library page",
);

console.log("Workspace access-policy checks passed.");
