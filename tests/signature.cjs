// Serve the portfolio on 127.0.0.1:4197. TEST_BROWSER=webkit selects WebKit.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");

const titles = [
  "Fredelle Jewels",
  "Properties Haven",
  "Worlds",
  "GrowLarge Digital",
  "EMBER",
  "Procure",
  "Parallel",
];
(async () => {
  const browser =
    process.env.TEST_BROWSER === "webkit"
      ? await webkit.launch({ executablePath: process.env.WEBKIT_PATH })
      : await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    page.setDefaultTimeout(5600);
    await page.goto("http://127.0.0.1:4197/");
    const top = () =>
      page.waitForFunction(
        () =>
          scrollY <= 1 &&
          +getComputedStyle(document.querySelector(".foot")).opacity > 0.99,
      );
    // Check the actual rendered heading and image at rest, independently
    // of where the scroll handler thinks the current project is.
    const work = async (index) => {
      await page.waitForFunction((title) => {
        const shown = document.querySelectorAll(".story.on");
        if (shown.length !== 1) return false;
        const el = shown[0];
        const shot = el.querySelector(".print img");
        return (
          Math.abs(el.getBoundingClientRect().top) < 1.1 &&
          !el.inert &&
          el.querySelector("h2").textContent.trim().replace(/\s+/g, " ") ===
            title &&
          shot.complete &&
          shot.naturalWidth &&
          +getComputedStyle(shot).opacity > 0.99 &&
          +getComputedStyle(el.querySelector(".details")).opacity > 0.99 &&
          +getComputedStyle(el.querySelector(".view")).opacity > 0.99
        );
      }, titles[index]);
    };
    const explore = page.getByRole("link", { name: "Scroll to explore" });
    await top();
    await explore.press("Enter");
    await work(0);
    await page.locator(".home").click();
    await top();
    await page.mouse.wheel(0, 640);
    await page.waitForFunction(() => scrollY > 100);
    await page.mouse.wheel(0, -1100);
    await top();
    // A single opposing gesture stops the guided move and travels back.
    await explore.click();
    await page.waitForFunction(() => scrollY > 480);
    const before = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, -350);
    await page.waitForFunction((y) => scrollY < y - 100, before);
    await page.waitForTimeout(500);
    assert.ok(await page.evaluate((y) => scrollY < y - 100, before));

    await page.goto("http://127.0.0.1:4197/#work");
    await work(0);
    await page.mouse.move(640, 420);
    const start = await page.evaluate(() => scrollY);
    const step = await page.evaluate(
      () =>
        (document.querySelector("#about").getBoundingClientRect().top -
          innerHeight) /
        6,
    );

    // A partial trackpad movement reveals part of the next project. Pausing
    // must hold that frame, and reversing must retrace the same curve.
    const frame = () =>
      page.evaluate(() => {
        const slides = [...document.querySelectorAll(".story.on")];
        return {
          y: scrollY,
          pin: document.querySelector(".screen").getBoundingClientRect().top,
          titles: slides.map((s) => s.querySelector("h2").textContent.trim()),
          cut: document.querySelector(".seam path").getAttribute("d"),
          images: slides.map(
            (s) => +getComputedStyle(s.querySelector(".print")).opacity,
          ),
          text: slides.map(
            (s) => getComputedStyle(s.querySelector(".details")).transform,
          ),
        };
      });
    const scrub = async (dy) => {
      await page.mouse.wheel(0, dy);
      await page.waitForTimeout(520);
      return frame();
    };
    const partial = await scrub(step / 3);
    assert.equal(
      partial.y,
      start + step / 3,
      "a short scroll jumped a full project",
    );
    assert.equal(partial.pin, 0);
    assert.deepEqual(partial.titles, titles.slice(0, 2));
    assert.ok(partial.cut);
    await page.waitForTimeout(500);
    assert.deepEqual(
      await frame(),
      partial,
      "the reveal continued after scrolling stopped",
    );
    const middle = await scrub(step / 6);
    assert.notEqual(middle.cut, partial.cut);
    assert.notDeepEqual(middle.text, partial.text);
    assert.ok(
      middle.images.some((opacity) => opacity > 0.3),
      "both projects disappeared",
    );
    assert.deepEqual(await scrub(-step / 6), partial);
    await page.locator(".fredelle .print").click();
    await page.getByRole("dialog", { name: titles[0] }).waitFor();
    await page.keyboard.press("PageDown");
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.deepEqual(
      await frame(),
      partial,
      "closing details lost the partial reveal",
    );
    await page.setViewportSize({ width: 1350, height: 900 });
    await page.waitForFunction(() => innerWidth === 1350);
    assert.equal(
      (await frame()).y,
      partial.y,
      "resize rounded the reveal to a whole slide",
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: "Next project" }).click();
    await work(1);
    await page.waitForFunction(
      (stop) => Math.abs(scrollY - stop) < 1,
      start + step,
    );
    for (let i = 1; i < titles.length; i++) {
      if (i > 1) {
        await page.mouse.wheel(0, step);
        await work(i);
      }
      const pos = await page.evaluate(() => scrollY);
      await page.locator(".story.on .view").press("Enter");
      const dialog = page.getByRole("dialog", { name: titles[i] });
      await dialog.waitFor();
      assert.equal(await dialog.getByRole("link").count(), i <= 2 ? 3 : 1);
      await page.keyboard.press("Escape");
      assert.ok(
        await page
          .locator(".story.on .view")
          .evaluate((el) => document.activeElement === el),
      );
      assert.equal(await page.evaluate(() => scrollY), pos);
    }
    const reverse = await scrub(-step / 3);
    assert.equal(reverse.y, start + 6 * step - step / 3);
    assert.equal(reverse.pin, 0);
    assert.deepEqual(reverse.titles, titles.slice(5));
    await page.mouse.wheel(0, (-step * 2) / 3);
    await work(5);
    await page.getByRole("button", { name: "Show Fredelle Jewels" }).click();
    await work(0);
    await page.locator(".fredelle .print").click();
    await page.getByRole("dialog", { name: titles[0] }).waitFor();
    await page.getByRole("button", { name: "Close project" }).click();
    await page.keyboard.press("ArrowDown");
    await work(1);
    await page.keyboard.press("ArrowUp");
    await work(0);
    await page.getByRole("button", { name: "Show Parallel" }).click();
    await work(6);
    const lastStop = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, 180);
    await page.waitForFunction((y) => scrollY > y + 50, lastStop);
    await page.mouse.wheel(0, -180);
    await work(6);
    await page.getByRole("button", { name: "Current roles" }).click();
    await page.waitForFunction(
      () =>
        Math.abs(
          document.getElementById("about").getBoundingClientRect().top,
        ) <= 1,
    );
    await page.keyboard.press("End");

    // The monogram must never obscure contact details or controls.
    for (const [width, height] of [
      [1440, 900],
      [835, 850],
      [768, 1024],
      [390, 844],
      [320, 568],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(
        () =>
          Math.abs(
            document.getElementById("contact").getBoundingClientRect().bottom -
              innerHeight,
          ) <= 1 && document.querySelector(".signoff canvas"),
      );
      const issues = await page.evaluate(() => {
        const r = document
          .querySelector(".signoff canvas")
          .getBoundingClientRect();
        const warnings = [];
        if (r.width < 150 || r.height < 100) warnings.push("no sculpture");
        for (const el of document.querySelectorAll(
          "footer a, footer button, .invite h2 svg",
        )) {
          const a = el.getBoundingClientRect();
          if (
            a.left < 0 ||
            a.right > innerWidth + 1 ||
            a.top < -1 ||
            a.bottom > innerHeight + 1
          )
            warnings.push("clipped " + el.textContent);
          if (
            a.right > r.left + 1 &&
            a.left < r.right - 1 &&
            a.top < r.bottom - 1 &&
            a.bottom > r.top + 1
          )
            warnings.push("overlap " + el.textContent);
        }
        return warnings;
      });
      assert.deepEqual(issues, [], width + "x" + height + " " + issues);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".back").click();
    await top();
    await explore.press("Enter");
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelectorAll(".story:not([inert])").length === 7 &&
          document.querySelector(".fredelle .view") ===
            document.activeElement &&
          +getComputedStyle(document.querySelector(".fredelle h2")).opacity ===
            1 &&
          document.getAnimations().length === 0,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Signature opening, continuous scrolling in both directions, all seven projects, roles, contact and reduced motion passed.",
    );
  } finally {
    await browser.close();
  }
})();
