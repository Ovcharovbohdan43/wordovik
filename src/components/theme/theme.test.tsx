// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "./script";
import { readTheme, resolveTheme, setTheme, ThemeSync, useTheme } from "./theme";

let prefersDark = false;
const mediaListeners = new Set<() => void>();

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
  prefersDark = false;
  window.matchMedia = ((query: string) => ({
    get matches() {
      return query.includes("dark") && prefersDark;
    },
    media: query,
    addEventListener: (_: string, l: () => void) => mediaListeners.add(l),
    removeEventListener: (_: string, l: () => void) => mediaListeners.delete(l),
  })) as unknown as typeof window.matchMedia;
});

function Probe() {
  const { theme } = useTheme();
  return <span data-testid="theme">{theme}</span>;
}

it("stores the choice, applies the class and updates subscribers", () => {
  render(<Probe />);
  expect(screen.getByTestId("theme")).toHaveTextContent("system");
  act(() => setTheme("dark"));
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  expect(document.documentElement).toHaveClass("dark");
  expect(screen.getByTestId("theme")).toHaveTextContent("dark");

  act(() => setTheme("system"));
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  expect(document.documentElement).not.toHaveClass("dark");
  expect(readTheme()).toBe("system");
});

it("follows the OS preference in system mode", () => {
  render(<ThemeSync />);
  prefersDark = true;
  expect(resolveTheme("system")).toBe("dark");
  act(() => mediaListeners.forEach((l) => l()));
  expect(document.documentElement).toHaveClass("dark");

  setTheme("light");
  act(() => mediaListeners.forEach((l) => l()));
  expect(document.documentElement).not.toHaveClass("dark");
});

it("init script applies the saved theme before React", () => {
  localStorage.setItem(THEME_STORAGE_KEY, "dark");
  new Function(THEME_INIT_SCRIPT)();
  expect(document.documentElement).toHaveClass("dark");
  expect(document.documentElement.style.colorScheme).toBe("dark");
});

it("re-applies the saved theme when the layout mounts", () => {
  localStorage.setItem(THEME_STORAGE_KEY, "dark");
  render(<ThemeSync />);
  expect(document.documentElement).toHaveClass("dark");
});
