
export interface NavItem {
  href: string;
  labelKey: "dashboard" | "train" | "words" | "reference" | "progress";
  auth: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", labelKey: "dashboard", auth: true },
  { href: "/train", labelKey: "train", auth: false },
  { href: "/words", labelKey: "words", auth: true },
  { href: "/reference", labelKey: "reference", auth: false },
  { href: "/progress", labelKey: "progress", auth: true },
];

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
