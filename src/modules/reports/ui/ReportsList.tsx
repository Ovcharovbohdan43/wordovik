import { ChevronRight, NotebookText } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import type { ReportSummary } from "../types";
import { addDays } from "../week";

/** Past weekly reports on the progress page. */
export async function ReportsList({ reports }: { reports: ReportSummary[] }) {
  if (reports.length === 0) return null;
  const t = await getTranslations("reports");
  const format = await getFormatter();
  const date = (day: string) => format.dateTime(new Date(`${day}T12:00:00Z`), { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <Card className="mt-6 rounded-3xl" data-testid="reports-list">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <NotebookText className="size-5 text-primary" aria-hidden="true" /> {t("list")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {reports.map((r) => (
            <li key={r.weekStart}>
              <Link
                href={`/reports/${r.weekStart}`}
                className="group flex items-center gap-4 py-3 transition-colors hover:text-primary"
              >
                <span className="w-32 shrink-0 text-sm text-muted-foreground">
                  {t("range", { from: date(r.weekStart), to: date(addDays(r.weekStart, 6)) })}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold">{r.headline}</span>
                <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
