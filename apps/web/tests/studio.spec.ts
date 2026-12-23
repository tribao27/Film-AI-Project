import { expect, test, type Page } from "@playwright/test";

const api = process.env.ORBIT_TEST_API;
const saved = async (page: Page) => expect(page.getByText("Đã lưu", { exact: true })).toBeVisible();

function recordClip(page: Page, firstColor = "red") {
  return page.evaluate(async (color) => {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 90;
    // A hidden browser can skip every paint on a detached canvas. Explicitly
    // request each frame and collect every chunk until the recorder stops.
    document.body.append(canvas);
    const stream = canvas.captureStream(0);
    const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const chunks: Blob[] = [];
    const stopped = new Promise<void>((resolve, reject) => {
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onerror = () => reject(new Error("Failed to record the test video"));
      recorder.onstop = () => resolve();
    });
    recorder.start();
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i < 6 ? color : "blue";
      ctx.fillRect(0, 0, 160, 90);
      track.requestFrame();
      await new Promise((r) => setTimeout(r, 55));
    }
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());
    canvas.remove();
    return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
  }, firstColor);
}

test("Orbit is usable on mobile even before connecting", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Một ý tưởng");
  await page.getByRole("button", { name: "Kỳ ảo" }).click();
  await expect(page.getByRole("button", { name: "Kỳ ảo" })).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test.describe("Local PostgreSQL", () => {
  test.skip(!api, "Run apps/backend/check_studio.py for an isolated PostgreSQL schema");
  test.beforeEach(async ({ page }) => {
    page.setDefaultTimeout(9000);
    // A cold Next dev server may still be compiling the first project route.
    page.setDefaultNavigationTimeout(45000);
    await page.context().route("**/api/v1/**", async (route) => {
      const url = new URL(route.request().url());
      // Keep the browser's media URL stable across repeated byte-range requests.
      const response = await route.fetch({
        url: api + url.pathname + url.search,
        maxRetries: route.request().method() === "GET" ? 2 : 0,
      });
      await route.fulfill({ response });
    });
    page.on("pageerror", (e) => console.error(e.message));
  });
  test.afterEach(async ({ context }) => {
    // Finish requests for thumbnails before Playwright disposes the API context.
    await context.unrouteAll({ behavior: "wait" });
  });
  test("Create, revise, assign character, upload, reopen, export and restore", async ({
    page,
    request,
  }) => {
    test.setTimeout(85000);
    await page.goto("/");
    await page
      .getByLabel("Cốt truyện", { exact: true })
      .fill("An đi qua con phố vắng. Bình minh vừa lên.");
    await page.getByRole("button", { name: "Tạo phân cảnh" }).click();
    await page.waitForURL(/projects\/.+\/script/);
    const base = new URL(page.url()).pathname.replace(/\/script$/, "");
    const projectUrl = api + "/api/v1" + base;
    const original = await (await request.get(projectUrl)).json();
    expect(original.shots).toHaveLength(2);
    await page
      .getByRole("textbox", { name: "Cốt truyện", exact: true })
      .fill("An đi qua con phố vắng. Trời đổ mưa.");
    await saved(page);
    await page.getByText("Lịch sử", { exact: true }).click();
    await expect(page.getByRole("dialog").getByText(/Bình minh vừa lên/)).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByLabel("Tên phim").fill("Đêm trên phố");
    await saved(page);
    const stale = await request.put(projectUrl, {
      data: {
        ...original,
        updated_at: undefined,
        created_at: undefined,
        deleted_at: undefined,
      },
    });
    expect(stale.status()).toBe(409);
    await page.getByRole("link", { name: "Nhân vật", exact: true }).click();
    await page.getByText("Thêm nhân vật").click();
    await page.getByLabel("Tên nhân vật").fill("An");
    await page.getByLabel("Vai trò").fill("Người đưa thư");
    await page.getByText("Lưu nhân vật").click();
    await saved(page);
    await page.getByRole("link", { name: "Phân cảnh", exact: true }).click();
    await page.getByRole("button", { name: "An", exact: true }).click();
    await page.getByLabel("Thời lượng").selectOption("1");
    await page.getByText("Gắn ảnh hoặc clip").click();
    await page.locator("input[type=file]").setInputFiles("public/films/planet.webp");
    await expect(page.getByText("Thay tư liệu")).toBeVisible();
    await saved(page);
    await page.getByLabel("Chọn cảnh 2").click();
    await page.getByLabel("Thời lượng").selectOption("1");
    await page.getByText("Gắn ảnh hoặc clip").click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /planet.webp/ })
      .click();
    await page.getByLabel("Sang trái").click();
    await saved(page);
    await page.reload();
    await expect(page.getByLabel("Nội dung cảnh")).toHaveValue("Bình minh vừa lên.");
    await page.getByLabel("Chọn cảnh 2").click();
    await expect(page.getByRole("button", { name: "An", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const fromDb = await (await request.get(projectUrl)).json();
    expect(fromDb.shots[1].cast).toEqual([fromDb.characters[0].id]);
    expect(fromDb.title).toBe("Đêm trên phố");
    const deletion = await request.delete(api + "/api/v1/assets/" + fromDb.shots[1].asset_id);
    expect(deletion.status()).toBe(409);
    await page.getByRole("button", { name: "Khóa cảnh" }).click();
    await expect(page.getByLabel("Nội dung cảnh")).toBeDisabled();
    await page.getByLabel("Mở khóa").click();
    await page.getByText("Thêm cảnh").click();
    await expect(page.getByLabel("Chọn cảnh 3")).toBeVisible();
    await page.getByRole("button", { name: "Hoàn tác" }).click();
    await saved(page);
    await page.getByText("Xuất phim").click();
    for (const [button, ext] of [
      ["Tải kịch bản TXT", "txt"],
      ["Xuất video WebM", "webm"],
    ]) {
      const out = page.waitForEvent("download", { timeout: 12000 });
      await page.getByText(button).click();
      const file = await out;
      expect(file.suggestedFilename()).toContain("." + ext);
      const chunks: Buffer[] = [];
      for await (const c of await file.createReadStream()) chunks.push(c);
      if (ext === "txt") expect(Buffer.concat(chunks).toString()).toContain("CẢNH 2");
      else expect(Buffer.concat(chunks).length).toBeGreaterThan(1000);
    }
    await page.keyboard.press("Escape");
    await page.getByRole("link", { name: "Tổng quan" }).click();
    await expect(page.getByText("2/2 cảnh có tư liệu")).toBeVisible();
    for (const path of [
      base,
      base + "/script",
      base + "/characters",
      base + "/storyboard",
      "/library",
      "/projects",
      "/settings/ai",
    ]) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      await page.waitForTimeout(450);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(
        390,
      );
      await page.screenshot({ path: "test-results/" + path.split("/").pop() + ".png", fullPage: true });
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/library");
    await expect(page.getByText(/2 lượt gắn/)).toBeVisible();
    await page.goto("/projects");
    await page.getByLabel("Yêu thích", { exact: true }).click();
    await expect(page.getByLabel("Yêu thích", { exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.getByLabel("Chuyển vào thùng rác").click();
    await page.getByText("Thùng rác", { exact: true }).click();
    await page.getByText("Khôi phục").click();
    await page.getByText("Tất cả", { exact: true }).click();
    await page.getByLabel("Nhân bản").click();
    await expect(page.getByLabel("Tên phim")).toHaveValue(/bản sao/);
  });
  test("Keep imported video after reload, preview and render its frames", async ({ page }) => {
    test.setTimeout(45000);
    await page.goto("/");
    await page.getByLabel("Cốt truyện").fill("Thử clip chuyển màu.");
    await page.getByText("Tạo phân cảnh").click();
    await page.getByRole("link", { name: "Phân cảnh", exact: true }).click();
    await page.getByLabel("Thời lượng").selectOption("2");
    await page.getByText("Gắn ảnh hoặc clip").click();
    const sample = await recordClip(page);
    await page
      .locator('input[type="file"]')
      .setInputFiles({ name: "test.webm", mimeType: "video/webm", buffer: Buffer.from(sample) });
    await expect(page.getByText("Thay tư liệu")).toBeVisible();
    await expect(page.getByText("Đã lưu")).toBeVisible();
    await page.reload();
    await page.getByLabel("Phát phim").click();
    await expect
      .poll(() => page.locator("video.clip").evaluate((v: HTMLVideoElement) => v.currentTime))
      .toBeGreaterThan(0.2);
    await page.getByRole("button", { name: "Chọn cảnh 1" }).click();
    await page.getByText("Xuất phim").click();
    const webm = page.waitForEvent("download", { timeout: 24000 });
    await page.getByText("Xuất video WebM").click();
    const chunks: Buffer[] = [];
    for await (const chunk of await (await webm).createReadStream()) chunks.push(chunk);
    const colors = await page.evaluate(async (b64) => {
      const video = document.createElement("video");
      video.muted = true;
      video.src = "data:video/webm;base64," + b64;
      const ctx = document.createElement("canvas").getContext("2d")!;
      const rgb = () => {
        ctx.drawImage(video, 0, 0, 300, 150);
        return Array.from(ctx.getImageData(50, 20, 1, 1).data);
      };
      await video.play();
      const first = rgb();
      await new Promise((resolve) => setTimeout(resolve, 950));
      const second = rgb();
      video.pause();
      return [first, second];
    }, Buffer.concat(chunks).toString("base64"));
    expect(colors[0][0]).toBeGreaterThan(200);
    expect(colors[1][2]).toBeGreaterThan(200);
  });

  test("Compare, switch and protect media after moving, copying and removing a scene", async ({
    page,
    request,
    context,
  }) => {
    test.setTimeout(85000);
    await page.goto("/");
    await page.getByLabel("Cốt truyện", { exact: true }).fill("Buổi sáng. Chuyến đi. Về nhà.");
    await page.getByText("Tạo phân cảnh").click();
    await page.getByRole("link", { name: "Phân cảnh", exact: true }).click();
    await page.waitForURL(/\/storyboard$/);
    const board = page.url();
    const url = api + "/api/v1" + new URL(board).pathname.replace(/\/storyboard$/, "");
    const read = async () => (await request.get(url)).json();
    const original = await read();
    const history = "/scenes/" + original.shots[1].id + "/versions";
    const dialog = page.getByRole("dialog");
    const openHistory = page.getByRole("button", { name: /Phiên bản tư liệu/ });
    const attach = async (file: string) => {
      await page.getByRole("button", { name: /Gắn ảnh hoặc clip|Thay tư liệu/ }).click();
      await dialog.locator("input[type=file]").setInputFiles("public/films/" + file);
      await expect(dialog).not.toBeVisible();
      await saved(page);
    };
    await page.getByLabel("Chọn cảnh 2").click();
    await openHistory.click();
    await expect(dialog).toContainText("chưa có phiên bản");
    await page.keyboard.press("Escape");
    await attach("summer.webp");
    const old = (await read()).shots[1].asset_id;
    const stale = await context.newPage();
    await stale.goto(board);
    await saved(stale);
    await attach("cloud.webp");
    const latest = (await read()).shots[1].asset_id;
    expect(latest).not.toEqual(old);
    await page.getByLabel("Sang trái").click();
    await page.getByLabel("Tên phim").fill("Hành trình qua mây");
    await saved(page);
    await page.reload();
    await expect(openHistory).toContainText("cloud.webp");
    await stale.getByLabel("Tên phim").fill("Sửa ở tab đã cũ");
    await expect(stale.getByRole("main").getByRole("alert")).toContainText("tab khác");
    await stale.close();
    expect((await read()).title).toEqual("Hành trình qua mây");
    expect((await request.get(url + history + "?revision=1")).status()).toBe(409);
    expect((await request.get(url + "/scenes/" + original.id + "/versions")).status()).toBe(404);
    const asset = api + "/api/v1/assets/" + old;
    expect((await request.delete(asset)).status()).toBe(409);
    expect((await request.get(asset + "/content")).status()).toBe(200);
    await page.goto("/library");
    await page.getByLabel("Tìm tư liệu").fill("summer.webp");
    await page
      .getByRole("button", { name: /summer.webp/ })
      .first()
      .click();
    await expect(dialog).toContainText("lịch sử phiên bản");
    await expect(dialog.getByRole("button", { name: "Xóa tệp" })).toBeDisabled();
    await page.keyboard.press("Escape");

    await page.goto("/projects");
    await page.getByLabel("Tìm phim").fill("Hành trình qua mây");
    await page.getByLabel("Nhân bản", { exact: true }).click();
    await expect(page.getByLabel("Tên phim")).toHaveValue(/bản sao/);
    const copyUrl = api + "/api/v1" + new URL(page.url()).pathname;
    expect(await (await request.get(copyUrl + history)).json()).toHaveLength(2);

    await page.goto(board);
    await page.getByRole("button", { name: "Khóa cảnh" }).click();
    await openHistory.click();
    await expect(dialog.getByText("Dùng bản này")).toBeDisabled();
    await page.keyboard.press("Escape");
    await page.getByLabel("Mở khóa").click();
    await openHistory.click();
    await expect(dialog.getByLabel("Phiên bản A", { exact: true })).toHaveValue("2");
    await expect(dialog.getByLabel("Phiên bản B", { exact: true })).toHaveValue("1");
    await dialog.getByLabel("Phiên bản B", { exact: true }).selectOption("2");
    await expect(dialog.getByLabel("Phiên bản A", { exact: true })).toHaveValue("1");
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "test-results/versions.png" });
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.screenshot({ path: "test-results/versions-mobile.png" });
    await dialog.getByText("Dùng bản này").click();
    await saved(page);
    await page.reload();
    await expect(openHistory).toContainText("summer.webp");
    expect((await read()).shots).toEqual(
      [original.shots[1], original.shots[0], original.shots[2]].map((shot, i) =>
        i === 0 ? { ...shot, asset_id: old } : shot,
      ),
    );
    expect((await (await request.get(copyUrl)).json()).shots[0].asset_id).toBe(latest);
    await page.getByText("Gỡ khỏi cảnh").click();
    await saved(page);
    await openHistory.click();
    await dialog.getByRole("region", { name: "Bản A" }).getByText("Dùng bản này").click();
    await saved(page);
    expect((await read()).shots[0].asset_id).toBe(latest);
    await attach("ember.webp");
    const extra = (await read()).shots[0].asset_id;
    expect(await (await request.get(url + history)).json()).toHaveLength(3);
    expect(await (await request.get(copyUrl + history)).json()).toHaveLength(2);
    page.once("dialog", (d) => d.accept());
    await page.getByLabel("Xóa cảnh").click();
    await saved(page);
    expect((await request.delete(api + "/api/v1/assets/" + extra)).status()).toBe(409);
    await page.getByText("Hoàn tác").click();
    await saved(page);
    await openHistory.click();
    await expect(dialog).toContainText("3 phiên bản");
    await dialog.getByLabel("Phiên bản B", { exact: true }).selectOption("1");
    await expect(dialog.getByRole("region", { name: "Bản B" })).toContainText("summer.webp");
  });

  test("Play both clips and restore the older clip without creating a duplicate", async ({
    page,
    request,
  }) => {
    test.setTimeout(55000);
    await page.goto("/");
    await page.getByLabel("Cốt truyện", { exact: true }).fill("Cảnh mở. Cảnh chuyển. Cảnh kết.");
    await page.getByText("Tạo phân cảnh").click();
    await page.getByRole("link", { name: "Phân cảnh", exact: true }).click();
    await page.getByLabel("Chọn cảnh 2").click();
    const dialog = page.getByRole("dialog");
    const url = api + "/api/v1" + new URL(page.url()).pathname.replace(/\/storyboard$/, "");
    const read = async () => (await request.get(url)).json();
    for (const name of ["B", "D"]) {
      const frames = await recordClip(page, name === "B" ? "red" : "green");
      await page.getByRole("button", { name: /Gắn ảnh hoặc clip|Thay tư liệu/ }).click();
      await dialog.locator("input[type=file]").setInputFiles({
        name: name + ".webm",
        mimeType: "video/webm",
        buffer: Buffer.from(frames),
      });
      await expect(dialog).not.toBeVisible();
      await saved(page);
    }
    const initial = await read();
    await page.getByLabel("Sang trái").click();
    await page.getByLabel("Tên phim").fill("Hai phiên bản video");
    await saved(page);
    await page.reload();
    await page.getByRole("button", { name: /Phiên bản tư liệu/ }).click();
    await expect(dialog.locator("video")).toHaveCount(2);
    await dialog.getByText("Phát cả hai từ đầu").click();
    await expect
      .poll(() =>
        dialog
          .locator("video")
          .evaluateAll((videos) =>
            videos.every((v) => v instanceof HTMLVideoElement && v.currentTime > 0),
          ),
      )
      .toBe(true);
    await dialog.getByText("Dùng bản này").click();
    await saved(page);
    const restored = await read();
    expect(restored.shots[0].asset_id).not.toEqual(initial.shots[1].asset_id);
    expect(restored.shots.slice(1)).toEqual([initial.shots[0], initial.shots[2]]);
    await page.reload();
    await expect(page.getByRole("button", { name: /Phiên bản tư liệu/ })).toContainText("B.webm");
    await page.getByRole("button", { name: /Phiên bản tư liệu/ }).click();
    await expect(dialog).toContainText("2 phiên bản");
  });
  test("Queue a real clip, close the tab and return to the exact scene from Tasks", async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(60000);
    await page.goto("/");
    await page
      .getByLabel("Cốt truyện", { exact: true })
      .fill("Gió đổi chiều. Một chiếc thuyền ra khơi.");
    await page.getByText("Tạo phân cảnh").click();
    await page.getByRole("link", { name: "Phân cảnh", exact: true }).click();
    await page.getByLabel("Chọn cảnh 2").click();
    const pid = new URL(page.url()).pathname.split("/")[2];
    const frames = await recordClip(page);
    await page.getByText("Gắn ảnh hoặc clip").click();
    await page.locator("input[type=file]").setInputFiles({
      name: "Ra khơi.webm",
      mimeType: "video/webm",
      buffer: Buffer.from(frames),
    });
    await expect(page.getByText("Thay tư liệu")).toBeVisible();
    await saved(page);
    const response = page.waitForResponse(
      (r) => r.url().endsWith("/jobs") && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Kiểm tra clip" }).click();
    const accepted = await response;
    expect(accepted.status()).toBe(202);
    const job = await accepted.json();
    await page.close();
    const tab = await context.newPage();
    await tab.goto("/tasks");
    await expect(tab.getByText("Worker đang chạy")).toBeVisible();
    await tab.getByLabel("Lọc theo phim").selectOption(pid);
    await expect(tab.getByRole("article")).toHaveCount(1);
    await expect(tab.getByText("160 × 90")).toBeVisible({ timeout: 15000 });
    await tab.reload();
    await expect(tab.getByLabel("Lọc theo phim")).toHaveValue(pid);
    const detail = await (await request.get(api + "/api/v1/jobs/" + job.id)).json();
    expect(detail.status).toBe("succeeded");
    expect(detail.result_json.duration_ms).toBeGreaterThan(400);
    await tab.getByRole("button", { name: /Cần chú ý/ }).click();
    await expect(tab.getByText("Không có tác vụ phù hợp")).toBeVisible();
    await tab.getByRole("button", { name: /Hoàn tất/ }).click();
    await expect(tab.getByRole("article")).toContainText("Ra khơi.webm");
    await tab.screenshot({ path: "test-results/tasks.png" });
    await tab.setViewportSize({ width: 375, height: 812 });
    await tab.screenshot({ path: "test-results/tasks-mobile.png" });
    expect(await tab.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await tab.getByRole("link", { name: "Mở cảnh 2" }).click();
    await expect(tab.getByLabel("Chọn cảnh 2")).toHaveAttribute("aria-pressed", "true");
    await expect(tab.getByText("160 × 90")).toBeVisible();
    await expect(tab.getByText(/Clip ngắn hơn cảnh/)).toBeVisible();
    await tab.getByText("Thay tư liệu").click();
    await tab.locator("input[type=file]").setInputFiles({
      name: "broken.webm",
      mimeType: "video/webm",
      // Preserve a real WebM header, but truncate the clip before its video frames.
      buffer: Buffer.from(frames.slice(0, 80)),
    });
    await expect(tab.getByRole("dialog")).not.toBeVisible();
    await saved(tab);
    await tab.getByRole("button", { name: "Kiểm tra clip" }).click();
    await expect(tab.getByRole("button", { name: "Thử lại" })).toBeVisible({ timeout: 12000 });
    await tab.getByRole("button", { name: "Thử lại" }).click();
    await expect
      .poll(
        async () =>
          (await (await request.get(api + "/api/v1/jobs?project_id=" + pid)).json()).items.length,
      )
      .toBe(3);
    await tab.getByRole("main").getByRole("link", { name: "Tác vụ" }).click();
    await expect(tab.getByRole("article").filter({ hasText: "Thất bại" })).toHaveCount(2, {
      timeout: 12000,
    });
    await expect(tab.getByText("Cảnh đã đổi tư liệu")).toBeVisible();
  });
  test("Import a previous browser draft with image, preserve original and prevent duplicate", async ({
    page,
    request,
  }) => {
    await page.goto("/projects");
    const id = await page.evaluate(async () => {
      const id = crypto.randomUUID();
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 16;
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open("phim-ai-studio", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("drafts", { keyPath: "id" });
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("drafts", "readwrite");
        tx.objectStore("drafts").put({
          id,
          title: "Bản gốc",
          story: "Trời lên nắng.",
          model: "local",
          style: "Điện ảnh",
          ratio: "1:1",
          messages: [{ who: "user", text: "Hãy giữ cảnh này" }],
          shots: [
            {
              title: "Nắng",
              text: "Trời lên nắng.",
              camera: "Góc cao",
              duration: 3,
              image: canvas.toDataURL(),
            },
          ],
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return id;
    });
    await page.getByText("Nhập bản nháp cũ").click();
    await page.getByRole("dialog").getByRole("button", { name: "Bản gốc", exact: true }).click();
    await expect(page.getByRole("dialog")).not.toBeVisible();
    await expect(page.getByRole("heading", { name: "Bản gốc" })).toBeVisible();
    const film = await (await request.get(api + "/api/v1/projects/" + id)).json();
    expect(film.shots[0].asset_id).toBeTruthy();
    expect(film.messages[0].text).toBe("Hãy giữ cảnh này");
    await page.getByText("Nhập bản nháp cũ").click();
    await expect(page.getByRole("dialog").getByText(/Bản gốc.*Đã nhập/)).toBeDisabled();
  });
  test("Preferences persist, invalid files are rejected, missing key returns 503", async ({
    page,
    request,
  }) => {
    await page.goto("/settings/ai");
    await page.getByLabel("Tỉ lệ").selectOption("9:16");
    await page.getByText("Lưu cài đặt").click();
    await expect(page.getByText(/Đã lưu cài đặt/)).toBeVisible();
    await page.goto("/");
    await expect(page.getByLabel("Tỉ lệ")).toHaveValue("9:16");
    const invalid = await request.post(api + "/api/v1/assets?name=fake.jpg", {
      data: Buffer.from("no image"),
    });
    expect(invalid.status()).toBe(415);
    const missing = await request.post(api + "/api/v1/storyboard", {
      data: { model: "openai/gpt-oss-20b", story: "An", seconds: 15, ratio: "16:9", style: "Kỳ ảo" },
    });
    expect(missing.status()).toBe(503);
  });
  test("Check short WebM, export in background, play and download MP4 after reopening", async ({
    page,
    context,
  }) => {
    test.setTimeout(70000);
    await page.goto("/");
    await page.getByLabel("Cốt truyện", { exact: true }).fill("Bình minh trên biển.");
    await page.getByLabel("Tỉ lệ").selectOption("16:9");
    await page.getByText("Tạo phân cảnh").click();
    const overview = page.getByRole("link", { name: "Tổng quan" });
    const base = await overview.getAttribute("href");
    if (!base) throw new Error("Missing project overview link");
    await overview.click();
    const panel = page.locator("#mp4");
    await expect(panel.getByRole("button", { name: "Xuất MP4" })).toBeDisabled();
    await panel.getByRole("link", { name: /Bình minh trên biển.*Chưa gắn clip/ }).click();
    await page.getByLabel("Thời lượng").selectOption("3");
    const frames = await recordClip(page);
    await page.getByText("Gắn ảnh hoặc clip").click();
    await page.locator("input[type=file]").setInputFiles({
      name: "Bình minh.webm",
      mimeType: "video/webm",
      buffer: Buffer.from(frames),
    });
    await expect(page.getByText("Thay tư liệu")).toBeVisible();
    await saved(page);
    await page.getByRole("button", { name: "Xuất phim" }).click();
    await page.getByRole("link", { name: "Xuất MP4 và xem lịch sử" }).click();
    await panel.getByRole("button", { name: "Kiểm tra 1 clip" }).click();
    await expect(panel.getByText(/Thiếu .* giây so với cảnh 3 giây/)).toBeVisible({ timeout: 16000 });
    const submit = panel.getByRole("button", { name: "Xuất MP4" });
    await expect(submit).toBeDisabled();
    await panel.getByRole("checkbox", { name: /Giữ khung hình cuối/ }).check();
    await panel.screenshot({ path: "test-results/mp4-short.png" });
    const accepted = page.waitForResponse(
      (r) => r.url().endsWith("/exports") && r.request().method() === "POST",
    );
    await submit.click();
    expect((await accepted).status()).toBe(202);
    await page.close();
    const next = await context.newPage();
    await next.goto(base);
    const result = next.locator("#mp4");
    const download = result.getByRole("link", { name: "Tải MP4" });
    await expect(download).toBeVisible({ timeout: 22000 });
    await next.screenshot({ path: "test-results/mp4.png", fullPage: true });
    await next.setViewportSize({ width: 375, height: 812 });
    await result.screenshot({ path: "test-results/mp4-mobile.png" });
    expect(await next.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await result.getByRole("button", { name: /Xem bản/ }).click();
    await expect
      .poll(() => next.getByLabel("Bản MP4 đã lưu").evaluate((v: HTMLVideoElement) => v.currentTime))
      .toBeGreaterThan(0);
    await next.keyboard.press("Escape");
    const transfer = next.waitForEvent("download");
    await download.click();
    const file = await transfer;
    expect(file.suggestedFilename()).toMatch(/\.mp4$/);
    const chunks: Buffer[] = [];
    for await (const chunk of await file.createReadStream()) chunks.push(chunk);
    expect(Buffer.concat(chunks).subarray(4, 8).toString()).toBe("ftyp");
    await result.getByRole("link", { name: "Tác vụ" }).click();
    const task = next.getByRole("article").filter({ hasText: "Xuất MP4" });
    await expect(task.getByRole("link", { name: "Tải MP4" })).toBeVisible();
    await task.getByRole("link", { name: "Mở bản dựng" }).click();
    await expect(download).toBeVisible();
  });
});
