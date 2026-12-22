import { notFound } from "next/navigation";

/** Any unknown URL under a locale renders the localized not-found page. */
export default function UnknownPage() {
  notFound();
}
