
export interface NavItem {
  href: string;
  labelKey: "dashboard" | "train" | "words" | "library" | "reference" | "progress" | "level";
  auth: boolean;
  /** Only for visitors without an account. */
  guest?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/level", labelKey: "level", auth: false, guest: true },
  { href: "/dashboard", labelKey: "dashboard", auth: true },
  { href: "/train", labelKey: "train", auth: false },
  { href: "/words", labelKey: "words", auth: true },
  { href: "/library", labelKey: "library", auth: false },
  { href: "/reference", labelKey: "reference", auth: false },
  { href: "/progress", labelKey: "progress", auth: true },
];

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
