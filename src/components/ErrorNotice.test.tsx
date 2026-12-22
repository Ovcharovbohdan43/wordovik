// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { ErrorNotice } from "./ErrorNotice";

it.each([
  ["quota_exceeded", "waiting"],
  ["ai_unavailable", "fixing"],
  ["offline", "offline"],
])("shows the matching fox for %s", (code, state) => {
  const { container } = render(<ErrorNotice code={code} message="msg" />);
  expect(screen.getByRole("alert")).toHaveTextContent("msg");
  expect(container.querySelector(`[data-mascot="${state}"]`)).not.toBeNull();
});

it("shows plain text when the learner can fix the input", () => {
  const { container } = render(<ErrorNotice code="invalid_input" message="msg" />);
  expect(container.querySelector("[data-mascot]")).toBeNull();
});
