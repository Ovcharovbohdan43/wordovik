import { getTranslations } from "next-intl/server";
import { StatusScreen } from "@/components/StatusScreen";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("status");
  return (
    <StatusScreen state="confused" title={t("notFoundTitle")} text={t("notFoundText")}>
      <Button asChild size="lg" className="rounded-full px-7">
        <Link href="/">{t("toHome")}</Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="rounded-full px-7">
        <Link href="/reference">{t("toReference")}</Link>
      </Button>
    </StatusScreen>
  );
}
