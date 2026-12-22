import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";

/** Announces loading once; the grey blocks are hidden from screen readers. */
function Frame({ children }: { children: React.ReactNode }) {
  const t = useTranslations("common");
  return (
    <div role="status">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

const Tiles = () => (
  <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
    {[0, 1, 2, 3].map((i) => (
      <Skeleton key={i} className="h-28 rounded-2xl" />
    ))}
  </div>
);

export function DashboardSkeleton() {
  return (
    <Frame>
      <div className="flex flex-col gap-6">
        <Skeleton className="h-64 rounded-3xl" />
        <Tiles />
        <div className="grid gap-6 lg:grid-cols-5">
          <Skeleton className="h-72 rounded-3xl lg:col-span-3" />
          <Skeleton className="h-72 rounded-3xl lg:col-span-2" />
        </div>
      </div>
    </Frame>
  );
}

export function ProgressSkeleton() {
  return (
    <Frame>
      <Skeleton className="h-9 w-48" />
      <Skeleton className="mb-6 mt-3 h-5 w-full max-w-md" />
      <div className="flex flex-col gap-6">
        <Tiles />
        <Skeleton className="h-56 rounded-3xl" />
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    </Frame>
  );
}

export function TrainerSkeleton() {
  return (
    <Frame>
      <Skeleton className="mb-6 h-9 w-72 max-w-full" />
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <Skeleton className="h-96 rounded-3xl" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-12 rounded-2xl" />
          <Skeleton className="h-72 rounded-3xl" />
        </div>
      </div>
    </Frame>
  );
}
