import { expect, test } from "@playwright/test";

const endpoint = "**/health";

test("Connected, lost database, lost API and recovered", async ({ page }) => {
  let state = "connected";
  await page.route(endpoint, async (route) => {
    if (state === "offline") return route.abort();
    return route.fulfill({
      status: state === "connected" ? 200 : 503,
      json: { api: "ok", database: state },
      headers: { "Access-Control-Allow-Origin": "http://127.0.0.1:3000" },
    });
  });
  await page.goto("/system");
  const heading = page.getByRole("heading", { level: 1 });
  const refresh = page.getByRole("button", { name: "Kiểm tra lại" });
  const api = page.getByRole("listitem").filter({ hasText: "Máy chủ API" });
  const db = page.getByRole("listitem").filter({ hasText: "Cơ sở dữ liệu" });
  await expect(heading).toHaveText("Studio sẵn sàng");
  state = "unconfigured";
  await refresh.click();
  await expect(page.getByText(/Điền DB_PASSWORD trong apps\/backend\/\.env/)).toBeVisible();
  state = "unavailable";
  await refresh.click();
  await expect(db).toContainText("Chưa kết nối");
  await expect(api).toContainText("Đang chạy");
  state = "no_permission";
  await refresh.click();
  await expect(db).toContainText("Thiếu quyền");
  state = "offline";
  await refresh.click();
  await expect(api).toContainText("Mất kết nối");
  await expect(db).toContainText("Chưa kiểm tra");
  state = "connected";
  await refresh.click();
  await expect(heading).toHaveText("Studio sẵn sàng");
});

test("Help dialog and narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.route(endpoint, (r) => r.abort());
  await page.goto("/system");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chờ kết nối API");
  await page.getByRole("button", { name: "Hướng dẫn" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("npm run dev");
  await expect(dialog).toContainText("uvicorn app.main:app --reload");
  await expect(dialog.getByRole("link", { name: "Tài liệu API" })).toHaveAttribute("href", /\/docs$/);
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(360);
});

test("Real FastAPI and PostgreSQL connection", async ({ page }) => {
  test.skip(process.env.LIVE_DB !== "1", "Requires the local FastAPI server and PostgreSQL");
  const probe = page.waitForResponse((r) => r.url().endsWith("/health"));
  await page.goto("/system");
  const response = await probe;
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ api: "ok", database: "connected" });
  await expect(page.getByText("Đã kết nối", { exact: true })).toBeVisible();
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 890 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "test-results/studio-" + width + ".png", fullPage: true });
  }
});
