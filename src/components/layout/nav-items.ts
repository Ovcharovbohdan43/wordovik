import { BookOpen, ChartNoAxesColumn, House, Languages, PenLine, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  labelKey: "dashboard" | "train" | "words" | "reference" | "progress";
  icon: LucideIcon;
  auth: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", labelKey: "dashboard", icon: House, auth: true },
  { href: "/train", labelKey: "train", icon: PenLine, auth: false },
  { href: "/words", labelKey: "words", icon: Languages, auth: true },
  { href: "/reference", labelKey: "reference", icon: BookOpen, auth: false },
  { href: "/progress", labelKey: "progress", icon: ChartNoAxesColumn, auth: true },
];

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
