// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { ReadTracker } from "./ReadTracker";

const auth = vi.hoisted(() => ({ session: { user: { id: "u1" } } as unknown }));
vi.mock("@/lib/auth/client", () => ({ authClient: { useSession: () => ({ data: auth.session }) } }));

let trigger: (visible: boolean) => void = () => {};
beforeEach(() => {
  globalThis.IntersectionObserver = class {
    constructor(cb: IntersectionObserverCallback) {
      trigger = (visible) => cb([{ isIntersecting: visible } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    observe() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
  globalThis.fetch = vi.fn(async () => new Response(null, { status: 204 })) as unknown as typeof fetch;
  auth.session = { user: { id: "u1" } };
});

it("marks the page as read once, when its end comes into view", () => {
  render(<ReadTracker page="to_be" />);
  trigger(false);
  expect(fetch).not.toHaveBeenCalled();
  trigger(true);
  trigger(true);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith("/api/reference/read", expect.objectContaining({ method: "POST", body: JSON.stringify({ page: "to_be" }) }));
});

it("does nothing for guests", () => {
  auth.session = null;
  render(<ReadTracker page="to_be" />);
  trigger(true);
  expect(fetch).not.toHaveBeenCalled();
});
