import type { Metadata } from "next";
import { getT, initServerI18next } from "next-i18next/server";

import { getOwnerSourceAliases } from "@/app/_data/track-source-aliases";
import { workspaceNamespace } from "@/app/i18n/settings";
import { SourceAliasesPanel } from "@/components/admin-pages/source-aliases-panel";
import { PageLayout } from "@/components/layout/page-layout";
import { requireAuth } from "@/lib/auth-utils";
import { buildPageMetadata } from "@/lib/site-metadata";
import i18nConfig from "@/i18n.config";

initServerI18next(i18nConfig);

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Source names",
  description: "Personal names for the apps and devices that recorded your GPX tracks.",
  path: "/my/source-aliases",
});

const MySourceAliasesPage = async () => {
  const { t } = await getT(workspaceNamespace);
  await requireAuth();
  const aliases = await getOwnerSourceAliases();

  return (
    <PageLayout title={t("pages.sourceAliases")} contentWidth="wide" className="pt-6">
      <SourceAliasesPanel aliases={aliases} />
    </PageLayout>
  );
};

export default MySourceAliasesPage;
