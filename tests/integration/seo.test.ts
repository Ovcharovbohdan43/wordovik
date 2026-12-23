import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import ru from "@/content/privacy/ru.json";
import uk from "@/content/privacy/uk.json";

it("the sitemap lists every page in both languages with hreflang links", async () => {
  const pages = await sitemap();
  const urls = pages.map((p) => p.url);
  expect(new Set(urls).size).toBe(urls.length);
  expect(urls).toContain("http://localhost:3000/uk/reference/present_perfect");
  expect(urls).toContain("http://localhost:3000/uk/level");
  expect(urls.filter((u) => u.includes("/ru")).length).toBe(urls.filter((u) => u.includes("/uk")).length);
  expect(pages[0]!.alternates!.languages).toMatchObject({ ru: "http://localhost:3000/ru", uk: "http://localhost:3000/uk", "x-default": "http://localhost:3000/ru" });
});

it("robots.txt hides personal pages and points to the sitemap", () => {
  const r = robots();
  expect(r.sitemap).toBe("http://localhost:3000/sitemap.xml");
  expect(r.rules).toMatchObject({ disallow: expect.arrayContaining(["/api/", "/*/dashboard"]) });
});

it("the privacy policy has the same structure in both languages", () => {
  expect(uk.sections.map((s) => s.items.length)).toEqual(ru.sections.map((s) => s.items.length));
});
