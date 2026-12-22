import { canUse, toPlan } from "./entitlements";

it("opens features to everyone unless the policy says pro", () => {
  expect(canUse("free", "weekly_report", {})).toBe(true);
  expect(canUse("free", "weekly_report", { weekly_report: "all" })).toBe(true);
  expect(canUse("free", "weekly_report", { weekly_report: "pro" })).toBe(false);
  expect(canUse("pro", "weekly_report", { weekly_report: "pro" })).toBe(true);
});

it("treats unknown plans as free", () => {
  expect(toPlan("pro")).toBe("pro");
  expect(toPlan("gold")).toBe("free");
  expect(toPlan(null)).toBe("free");
});
