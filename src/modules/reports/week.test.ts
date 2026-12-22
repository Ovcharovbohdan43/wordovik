import { addDays, isWeekStart, reportWeek, weekOf } from "./week";

it("finds the Monday to Sunday week of a day", () => {
  expect(weekOf("2026-12-20")).toEqual({ start: "2026-12-14", end: "2026-12-20" }); // Sunday
  expect(weekOf("2026-12-14")).toEqual({ start: "2026-12-14", end: "2026-12-20" }); // Monday
  expect(weekOf("2027-01-01")).toEqual({ start: "2026-12-28", end: "2027-01-03" });
});

it("reports on the last finished week", () => {
  expect(reportWeek(new Date("2026-12-20T23:59:00Z"))).toEqual({ start: "2026-12-07", end: "2026-12-13" });
  expect(reportWeek(new Date("2026-12-21T00:00:00Z"))).toEqual({ start: "2026-12-14", end: "2026-12-20" });
});

it("validates week starts", () => {
  expect(isWeekStart("2026-12-14")).toBe(true);
  expect(isWeekStart("2026-12-15")).toBe(false);
  expect(isWeekStart("2026-13-01")).toBe(false);
  expect(isWeekStart("x")).toBe(false);
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
});
