export async function chooseFreePlan(page) {
  const next = page.getByRole("button", { name: "Continuar", exact: true });
  await next.click();
  await page.getByRole("radio", { name: "Free", exact: true }).press("Space");
  await next.click();
}
