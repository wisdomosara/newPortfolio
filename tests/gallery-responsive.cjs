// Run with the local preview server on port 4197.
const assert = require("node:assert/strict");
const { chromium, webkit } = require("playwright");
const url = "http://127.0.0.1:4197/";
(async () => {
  const browser =
    process.env.TEST_BROWSER === "webkit"
      ? await webkit.launch({ executablePath: process.env.WEBKIT_PATH })
      : await chromium.launch({ channel: "chrome" });
  try {
    const errors = [];
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [768, 1024],
      [820, 1180],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        isMobile: true,
        hasTouch: true,
      });
      page.on("pageerror", (e) => errors.push(e.message));
      page.setDefaultTimeout(5000);
      const fit = async (selector) => {
        const box = await page.locator(selector).boundingBox();
        const size = page.viewportSize();
        assert.ok(
          box &&
            box.x >= -1 &&
            box.y >= -1 &&
            box.x + box.width <= size.width + 1 &&
            box.y + box.height <= size.height + 1,
          selector +
            " clipped at " +
            JSON.stringify(size) +
            " " +
            JSON.stringify(box),
        );
      };
      const rotate = async (landscape) => {
        await page.setViewportSize(
          landscape ? { width: height, height: width } : { width, height },
        );
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
        );
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      };
      await page.goto(url);
      await fit(".intro-skip");
      await page.locator(".intro-skip").tap();
      await page.locator("#work.pinned").waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() =>
        Promise.allSettled(document.getAnimations().map((a) => a.finished)),
      );
      for (const landscape of [false, true]) {
        if (landscape) await rotate(true);
        for (const el of [
          ".wordmark",
          ".header-contact",
          ".identity-name",
          ".hero-scroll",
          ".identity-actions",
        ])
          await fit(el);
      }
      await rotate(false);
      if (width < 600) {
        await page.locator(".menu-toggle").tap();
        await page.locator(".mobile-nav.is-open a[href='#work']").tap();
      } else await page.locator(".desktop-nav a[href='#work']").tap();
      await page.waitForFunction(
        () =>
          Math.abs(
            document.querySelector("#work").getBoundingClientRect().top,
          ) < 2,
      );
      await page.getByRole("button", { name: "Show Fredelle Jewels" }).tap();
      await rotate(true);
      const project = "#work-card-6";
      await fit(project + " .project-view");
      await page.locator(project + " .project-view").tap();
      await page.locator("dialog.is-visible").waitFor();
      assert.equal(
        await page.locator("#dialog-title").textContent(),
        "Fredelle Jewels",
      );
      await fit(".dialog-close");
      await rotate(false);
      await page.locator(".dialog-close").tap();
      await page.waitForSelector("html:not(.modal-open)");
      await fit(project + " .project-view");
      assert.equal(await page.locator("#about li").count(), 12);
      const resume = await page.request.get(
        await page.locator(".about-resume").evaluate((a) => a.href),
      );
      assert.equal(resume.headers()["content-type"], "application/pdf");
      const readMotion = () =>
        page.evaluate(() =>
          [
            ...document.querySelectorAll(
              "#about .eye, .process-scene svg > :first-child",
            ),
          ].map((el) => getComputedStyle(el).transform),
        );
      const start = await readMotion();
      assert.equal(start.length, 4);
      for (const id of ["about", "approach", "contact"]) {
        await page
          .locator("#" + id)
          .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
        await page.evaluate(
          () =>
            new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            ),
        );
        for (const landscape of [true, false]) {
          await rotate(landscape);
          const area = await page.locator("#" + id).boundingBox();
          assert.ok(
            area.y >= -2 &&
              area.y < page.viewportSize().height &&
              area.y + area.height > 0,
            id + " lost after rotation " + JSON.stringify(area),
          );
        }
      }
      const end = await readMotion();
      assert.ok(
        end.every((value, i) => value !== start[i]),
        "The illustrations should respond to scrolling",
      );
      await fit(".email-row");
      await fit(".footer-links");
      await page.locator(".back-top").tap();
      await page.waitForFunction(() => window.scrollY < 2);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForSelector("#work:not(.pinned)");
      assert.equal(await page.locator(".project-card[inert]").count(), 0);
      const initial = await readMotion();
      await page.locator("#approach").evaluate((el) => el.scrollIntoView());
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      assert.deepEqual(await readMotion(), initial);
      assert.equal(await page.locator("#approach h3:visible").count(), 3);
      await page.close();
      console.log(width + " × " + height + " passed");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
