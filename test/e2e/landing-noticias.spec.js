import { expect, test } from "@playwright/test";

test("duas fileiras de notícias preenchem a largura e deslizam em sentidos opostos", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.route("**/api/public-preview/news", (route) => route.fulfill({ json: { items: [] } }));
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const section = page.locator("#noticias");
  await section.scrollIntoViewIfNeeded();
  await expect(section.getByRole("heading", { level: 2 })).toHaveCount(0);
  await expect(
    section.locator("xpath=preceding-sibling::*[1]").getByRole("heading", {
      name: "Escolha seu plano e comece já",
    }),
  ).toBeAttached();
  await expect(section.getByRole("link", { name: "Explorar notícias" })).toHaveCount(0);

  const rows = section.locator("[data-animada]");
  await expect(rows).toHaveCount(2);
  for (const row of await rows.all()) {
    await expect(row.locator("ul").first().locator("li")).toHaveCount(7);
    expect(
      await row.evaluate(
        (element) => element.querySelector("ul").offsetWidth >= element.clientWidth,
      ),
    ).toBe(true);
  }

  const offsets = () =>
    rows.evaluateAll((elements) =>
      elements.map((element) => {
        const transform = getComputedStyle(element.firstElementChild).transform;
        return transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m41;
      }),
    );
  await expect.poll(async () => (await offsets()).every((offset) => offset < 0)).toBe(true);
  const before = await offsets();
  await expect
    .poll(async () => {
      const after = await offsets();
      return after[0] > before[0] && after[1] < before[1];
    })
    .toBe(true);
});
