import type { Metadata } from "next";
import { getT, initServerI18next } from "next-i18next/server";

import { getOwnerSavedItems } from "@/app/_data/saved-items";
import { workspaceNamespace } from "@/app/i18n/settings";
import { SavedItemsPanel } from "@/components/admin-pages/saved-items-panel";
import { PageLayout } from "@/components/layout/page-layout";
import { requireAuth } from "@/lib/auth-utils";
import { buildPageMetadata } from "@/lib/site-metadata";
import i18nConfig from "@/i18n.config";

initServerI18next(i18nConfig);

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Saved",
  description: "Your private list of links you want to come back to.",
  path: "/my/saved",
});

// feature-162: the owner's saved items. The page requires a session and reads
// the owner's rows only — the data layer scopes every query by the session
// user, so the page itself never names an owner.
const MySavedPage = async () => {
  const { t } = await getT(workspaceNamespace);
  await requireAuth();
  const items = await getOwnerSavedItems();

  return (
    <PageLayout title={t("pages.mySaved")} contentWidth="wide" className="pt-6">
      <SavedItemsPanel items={items} />
    </PageLayout>
  );
};

export default MySavedPage;
