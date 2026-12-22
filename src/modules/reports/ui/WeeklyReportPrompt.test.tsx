// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import { ApiError } from "@/lib/api-client";
import { report } from "../fixtures";
import type { ReportStatus } from "../types";
import { WeeklyReportPrompt } from "./WeeklyReportPrompt";

const api = vi.hoisted(() => ({ fetchReportStatus: vi.fn(), requestWeeklyReport: vi.fn() }));
const nav = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), pathname: "/dashboard" }));
const auth = vi.hoisted(() => ({ session: { user: { id: "u1" } } as null | { user: { id: string } } }));
vi.mock("./api", () => api);
vi.mock("@/i18n/navigation", () => ({ usePathname: () => nav.pathname, useRouter: () => ({ push: nav.push, refresh: nav.refresh }) }));
vi.mock("@/lib/auth/client", () => ({ authClient: { useSession: () => ({ data: auth.session }) } }));

const status = (over: Partial<ReportStatus> = {}): ReportStatus => ({
  weekStart: "2026-12-07", weekEnd: "2026-12-13", available: true, ready: false, access: true, ...over,
});

const setup = () =>
  render(
    <NextIntlClientProvider locale="ru" messages={ru}>
      <WeeklyReportPrompt />
    </NextIntlClientProvider>,
  );

beforeEach(() => {
  window.localStorage.clear();
  api.fetchReportStatus.mockReset().mockResolvedValue(status());
  api.requestWeeklyReport.mockReset().mockResolvedValue(report);
  nav.push.mockReset();
  nav.pathname = "/dashboard";
  auth.session = { user: { id: "u1" } };
});

const question = () => screen.findByRole("dialog", {}, { timeout: 3000 });

it("asks first and writes the report only after yes", async () => {
  setup();
  await question();
  expect(screen.getByText("Хотите узнать, как вы продвигаетесь?")).toBeInTheDocument();
  expect(api.requestWeeklyReport).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Да, показать" }));
  await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/reports/2026-12-07"));
  expect(api.requestWeeklyReport).toHaveBeenCalledWith("ru");
});

it("later hides it for a day, also after a reload", async () => {
  const { unmount } = setup();
  await question();
  fireEvent.click(screen.getByRole("button", { name: "Позже" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  unmount();
  setup();
  await waitFor(() => expect(api.fetchReportStatus).toHaveBeenCalledTimes(2));
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(api.requestWeeklyReport).not.toHaveBeenCalled();
});

it("shows errors and keeps the offer", async () => {
  api.requestWeeklyReport.mockRejectedValue(new ApiError("budget_exceeded"));
  setup();
  await question();
  fireEvent.click(screen.getByRole("button", { name: "Да, показать" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("временно недоступна");
  expect(screen.getByRole("button", { name: "Да, показать" })).toBeEnabled();
});

it.each([
  ["no activity", status({ available: false })],
  ["already written", status({ ready: true })],
  ["no access", status({ access: false })],
])("stays silent: %s", async (_name, s) => {
  api.fetchReportStatus.mockResolvedValue(s);
  setup();
  await waitFor(() => expect(api.fetchReportStatus).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("does not ask signed-out visitors or on the report page", async () => {
  auth.session = null;
  const { unmount } = setup();
  expect(api.fetchReportStatus).not.toHaveBeenCalled();
  unmount();
  auth.session = { user: { id: "u1" } };
  nav.pathname = "/reports/2026-12-07";
  setup();
  await waitFor(() => expect(api.fetchReportStatus).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
