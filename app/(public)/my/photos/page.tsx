import type { Metadata } from "next";
import { getT, initServerI18next } from "next-i18next/server";

import { getOwnerPhotos } from "@/app/_data/my-photos";
import { getOwnerAlbums } from "@/app/_data/photo-albums";
import { workspaceNamespace } from "@/app/i18n/settings";
import { MyPhotosPanel } from "@/components/admin-pages/my-photos-panel";
import { PageLayout } from "@/components/layout/page-layout";
import { requireAuth } from "@/lib/auth-utils";
import { buildPageMetadata } from "@/lib/site-metadata";
import i18nConfig from "@/i18n.config";

initServerI18next(i18nConfig);

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "My photos",
  description: "Your private photo library: upload photos, group them into albums, and manage your own images.",
  path: "/my/photos",
});

// feature-169: the owner's photo library. Every read is owner-scoped in the
// data layer; the page itself never names an owner id.
const MyPhotosPage = async () => {
  const { t } = await getT(workspaceNamespace);
  await requireAuth();
  const [photos, albums] = await Promise.all([getOwnerPhotos(), getOwnerAlbums()]);

  return (
    <PageLayout title={t("pages.myPhotos")} contentWidth="wide" className="pt-6">
      <MyPhotosPanel photos={photos} albums={albums} />
    </PageLayout>
  );
};

export default MyPhotosPage;
