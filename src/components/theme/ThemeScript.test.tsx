// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { ThemeScript } from "./ThemeScript";

it("renders the init script in server HTML only", () => {
  expect(renderToString(<ThemeScript />)).toContain("<script>");
  const { container } = render(<ThemeScript />);
  expect(container.querySelector("script")).toBeNull();
});
