import { useTranslations } from "next-intl";
import { GAP } from "../skills";

/** A sentence with its gap: empty while it is asked, filled in with the right words in the review. */
export function Sentence({ text, filled }: { text: string; filled?: string }) {
  const t = useTranslations("level");
  const [before, after] = text.split(GAP);
  if (after === undefined) return text;
  return (
    <>
      {before}
      {filled ? (
        <strong className="text-success">{filled}</strong>
      ) : (
        <>
          <span aria-hidden="true" className="mx-0.5 inline-block w-14 border-b-2 border-primary" />
          <span lang={undefined} className="sr-only">
            {t("gap")}
          </span>
        </>
      )}
      {after}
    </>
  );
}
