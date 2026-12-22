import { ApiError, fetchNextExercise, submitAttempt } from "./api";

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

it("requests the next exercise with tenses and locale", async () => {
  fetchMock.mockResolvedValue(json(200, { exercise: null }));
  await fetchNextExercise(["past_simple", "future_simple"], "uk");
  expect(fetchMock.mock.calls[0]![0]).toBe("/api/exercises/next?tenses=past_simple%2Cfuture_simple&locale=uk");
});

it("posts an attempt", async () => {
  fetchMock.mockResolvedValue(json(200, { isCorrect: true }));
  expect(await submitAttempt("e1", "I came", "ru")).toEqual({ isCorrect: true });
  const [, init] = fetchMock.mock.calls[0]!;
  expect(init.method).toBe("POST");
  expect(JSON.parse(init.body)).toEqual({ exerciseId: "e1", answer: "I came", locale: "ru" });
});

it("throws ApiError with the server error code", async () => {
  fetchMock.mockResolvedValue(json(429, { error: "rate_limited" }));
  await expect(submitAttempt("e1", "x", "ru")).rejects.toEqual(new ApiError("rate_limited"));
  fetchMock.mockResolvedValue(new Response("oops", { status: 500 }));
  await expect(submitAttempt("e1", "x", "ru")).rejects.toEqual(new ApiError("unknown"));
});
