import type { Metadata } from "next";
import { getT, initServerI18next } from "next-i18next/server";

import { getAllHikes, getPublicTripCreationCapability } from "@/app/_data/hikes";
import { workspaceNamespace } from "@/app/i18n/settings";
import { MyTripsPanel } from "@/components/admin-pages/my-trips-panel";
import { PageLayout } from "@/components/layout/page-layout";
import { requireAuth } from "@/lib/auth-utils";
import { buildPageMetadata } from "@/lib/site-metadata";
import i18nConfig from "@/i18n.config";

initServerI18next(i18nConfig);

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "My trips",
  description: "Your private workspace for the trips you created.",
  path: "/my/trips",
});

// feature-163: the owner's trips. `getAllHikes` already scopes by the session
// user despite its name, and the creation capability is the same projection the
// public /trips control reads, so the page needs no new query and no owner id.
const MyTripsPage = async () => {
  const { t } = await getT(workspaceNamespace);
  await requireAuth();
  const [trips, capability] = await Promise.all([getAllHikes(), getPublicTripCreationCapability()]);

  return (
    <PageLayout title={t("pages.myTrips")} contentWidth="wide" className="pt-6">
      <MyTripsPanel trips={trips} capability={capability} />
    </PageLayout>
  );
};

export default MyTripsPage;
