import { cp } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { seedDemo } from "../../backend/src/database/demo.js";
import { createPool } from "../../backend/src/database/index.js";

const images = fileURLToPath(new URL("../../frontend/public/tour-wisen/", import.meta.url));

test("atualiza as capturas do tour a partir das telas autenticadas", async ({ page }, testInfo) => {
  test.setTimeout(90000);
  const pool = createPool(process.env.DATABASE_URL);
  let user, event, concept;
  try {
    user = await seedDemo(pool, { NODE_ENV: "test", AI_PROVIDER: "mock" });
    await pool.query(
      "UPDATE user_preferences SET interest_onboarding_completed=true WHERE user_id=$1",
      [user.id],
    );
    event = (
      await pool.query("SELECT id, title FROM events WHERE title LIKE '%orçamento das famílias'")
    ).rows[0];
    concept = (
      await pool.query("SELECT id, name FROM concepts WHERE lower(name)=lower('Inflação')")
    ).rows[0];
    await pool.query(
      `INSERT INTO user_interactions(user_id, concept_id, type, evidence, created_at)
       SELECT uc.user_id, uc.concept_id,
         CASE WHEN uc.mastery_score=0 THEN 'gap' ELSE 'correct' END,
         jsonb_build_object('score', round(uc.mastery_score::numeric * history.factor, 2)),
         date_trunc('day', now(), 'America/Sao_Paulo') + interval '12 hours' - history.days_ago * interval '1 day'
       FROM user_concepts uc
       CROSS JOIN (VALUES (24, 0.70), (18, 0.82), (12, 0.79), (6, 0.93), (1, 1.0)) history(days_ago, factor)
       WHERE uc.user_id=$1`,
      [user.id],
    );
  } finally {
    await pool.end();
  }
  await page.addInitScript(() => localStorage.setItem("wisen-theme", "dark"));
  const login = await page.request.post("/api/auth/login", {
    data: { email: user.email, password: "ClienteWisen@123" },
  });
  expect(login.ok()).toBeTruthy();

  const staging = testInfo.outputPath("captures");
  for (const { name, url, heading } of [
    { name: "noticia", url: `/paginaEvento?id=${event.id}`, heading: event.title },
    { name: "conceito", url: `/paginaConceito?id=${concept.id}`, heading: concept.name },
    { name: "aprendizado", url: "/paginaConhecimento", heading: "Nível estimado" },
  ]) {
    for (const { suffix, width, height } of [
      { suffix: "", width: 1280, height: 768 },
      { suffix: "-mobile", width: 430, height: 790 },
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto(url);
      await expect(page.getByRole("heading", { name: heading, exact: true }).first()).toBeVisible({
        timeout: 12000,
      });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: join(staging, `${name}${suffix}.png`),
        animations: "disabled",
        style: "nextjs-portal { display: none }",
      });
    }
  }
  await cp(staging, images, { recursive: true });
});
