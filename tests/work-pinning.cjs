// Preview server on port 4197, with Playwright available to Node.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const url = "http://127.0.0.1:4197/";
(async () => {
  const b =
    process.env.TEST_BROWSER === "webkit"
      ? await webkit.launch({ executablePath: process.env.WEBKIT_PATH })
      : await chromium.launch({ channel: "chrome" });
  try {
    const errors = [];
    const p = await b.newPage();
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [320, 568],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      await p.goto(url, { waitUntil: "domcontentloaded" });
      await p.waitForSelector(".intro-screen");
      await p.waitForSelector("#work.pinned");
      if (width !== 1440) await p.keyboard.press("Escape");
      await p.locator(".intro-screen").waitFor({ state: "detached" });
      await p.evaluate(() => document.fonts.ready);
      const hero = p.locator("#home");
      assert.ok((await hero.innerText()).includes("Wisdom Osara"));
      assert.equal(await hero.locator(".project-card").count(), 0);
      if (process.env.CAPTURE && width === 1440) {
        await p.waitForTimeout(1500);
        await p.screenshot({ path: "output/pinned-hero.jpg", quality: 94 });
      }
      await p.locator(".hero-button").first().click();
      await p.waitForFunction(
        () =>
          Math.abs(
            document.querySelector("#work").getBoundingClientRect().top,
          ) < 1,
      );
      await p.waitForTimeout(120);
      const directory = p.locator(".work-directory");
      const rail = p.locator(".project-index button");
      assert.equal(await rail.count(), 8);
      assert.equal(await rail.locator("span:visible").count(), 0);
      assert.deepEqual(await rail.locator("small:visible").allTextContents(), [
        "01",
        "02",
        "03",
        "04",
        "05",
        "06",
        "07",
        "08",
      ]);
      const origin = await p.evaluate(() => scrollY);
      const step = await p
        .locator("#work")
        .evaluate(
          (el) => (el.getBoundingClientRect().height - innerHeight) / 8,
        );
      assert.ok(step > 0);
      const go = async (fraction) =>
        p.evaluate(
          async (y) => {
            scrollTo({ top: y, behavior: "instant" });
            await new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            );
          },
          origin + step * fraction,
        );
      const positions = () =>
        p.evaluate(() => {
          const active = document.querySelector("#work article:not([inert])");
          return [
            ...document.querySelectorAll(".work-pin,.project-index button"),
            ...active.querySelectorAll(
              ".project-image,.project-info p,.project-view",
            ),
          ].map((el) => {
            const rect = el.getBoundingClientRect();
            return [rect.x, rect.y, rect.width, rect.height];
          });
        });
      const fixed = await positions();
      const check = async (i) => {
        const card = p.locator("#work-card-" + i);
        const title = await card.locator("h3").textContent();
        await p.waitForFunction((n) => {
          const card = document.getElementById("work-card-" + n);
          const caption = card.querySelector(".project-info > div");
          return (
            !card.inert &&
            getComputedStyle(caption).transform === "none" &&
            document
              .querySelectorAll(".project-index button")
              [n].getAttribute("aria-pressed") === "true"
          );
        }, i);
        assert.equal(await p.locator("#work .project-link:visible").count(), 1);
        assert.equal(await p.locator(".folio b").innerText(), "0" + (i + 1));
        assert.equal(await rail.nth(i).getAttribute("title"), title);
        assert.deepEqual(await positions(), fixed, "pinned work frame drifted");
        assert.ok(Math.abs((await directory.boundingBox()).y) < 1);
        const preview = card.locator(".project-image");
        await preview
          .locator("img")
          .evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
        const box = await preview.boundingBox();
        assert.ok(
          Math.abs(box.x) < 1 &&
            Math.abs(box.y) < 1 &&
            Math.abs(box.width - width) < 1 &&
            Math.abs(box.height - height) < 1,
          title + " should fill the viewport",
        );
        const caption = await card
          .locator(".project-type, h3, p, .project-view")
          .evaluateAll((parts) =>
            parts.map((part) => part.getBoundingClientRect().toJSON()),
          );
        assert.equal(caption.length, 4);
        for (const [j, rect] of caption.entries()) {
          assert.ok(
            rect.width > 1 &&
              rect.height > 1 &&
              rect.left >= 0 &&
              rect.top > height / 2 &&
              rect.right <= width + 1 &&
              rect.bottom <= height + 1,
            title + " caption must be visible at the bottom",
          );
          for (const other of caption.slice(j + 1)) {
            assert.ok(
              rect.right <= other.left ||
                other.right <= rect.left ||
                rect.bottom <= other.top ||
                other.bottom <= rect.top,
              title + " caption elements overlap",
            );
          }
        }
        assert.ok((await card.locator("p").innerText()).length > 45);
        assert.equal(
          await p.evaluate(() => document.documentElement.scrollWidth),
          width,
        );
        return title;
      };
      // Reverse while the next image is only partly revealed. At no point
      // should two captions be readable or two projects be interactive.
      const samples = await p.evaluate(
        async ({ origin, step }) => {
          const nextFrame = () =>
            new Promise((resolve) => requestAnimationFrame(resolve));
          const cards = [...document.querySelectorAll("#work article")];
          const states = [];
          for (const stop of [1.14, 0.88, 1.02]) {
            scrollTo({ top: origin + step * stop, behavior: "instant" });
            for (let i = 0; i < 6; i++) {
              await nextFrame();
              const visible = cards.filter(
                (card) =>
                  getComputedStyle(card.querySelector("p")).visibility ===
                  "visible",
              );
              const selected = visible[0];
              const image = getComputedStyle(
                selected.querySelector(".project-image"),
              );
              const text = getComputedStyle(
                selected.querySelector(".project-info > div"),
              );
              states.push({
                one:
                  visible.length === 1 &&
                  !selected.inert &&
                  cards.filter((card) => !card.inert).length === 1,
                pinned: document
                  .querySelector(".work-pin")
                  .getBoundingClientRect().top,
                clip: image.clipPath,
                alpha: Number(text.opacity),
                transform: text.transform,
              });
            }
          }
          return states;
        },
        { origin, step },
      );
      assert.ok(samples.every((s) => s.one && Math.abs(s.pinned) < 1));
      assert.ok(
        new Set(samples.map((s) => s.clip)).size > 3,
        "image should reveal gradually",
      );
      assert.ok(
        samples.some(
          (s) => s.alpha > 0 && s.alpha < 1 && s.transform !== "none",
        ),
        "caption should move and fade",
      );
      await check(1);
      await go(0.98);
      await check(0);
      for (let i = 0; i < 8; i++) {
        await go(i + 0.32);
        const title = await check(i);
        const card = p.locator("#work-card-" + i);
        const start = await card.locator(".project-image").boundingBox();
        await go(i + 0.68);
        await check(i);
        const end = await card.locator(".project-image").boundingBox();
        assert.ok(Math.abs(end.y - start.y) < 1, title + " moved while pinned");
        if (
          process.env.CAPTURE &&
          (i === 0 || width === 1440 || width === 390)
        ) {
          await p.screenshot({
            path: "tmp/review/folio-" + width + "-" + i + ".jpg",
            quality: 92,
          });
        }
        if (width > 900 || width === 390) {
          const y = await p.evaluate(() => scrollY);
          await card.locator(".project-view").click();
          await p.locator("dialog[open]").waitFor();
          assert.equal(await p.locator("#dialog-title").textContent(), title);
          await p.locator("#dialog-image").evaluate((img) => img.decode());
          if (i % 2) await p.keyboard.press("Escape");
          else await p.locator(".dialog-close").click();
          await p.waitForSelector("html:not(.modal-open)");
          assert.equal(await p.evaluate(() => scrollY), y);
        }
      }
      await p
        .locator("#about")
        .evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
      assert.ok((await directory.boundingBox()).y < 0);
      for (let i = 7; i >= 0; i--) {
        await go(i + 0.38);
        await check(i);
      }
      await rail.last().click();
      await check(7);
      await rail.first().focus();
      await p.keyboard.press("Enter");
      await check(0);
      console.log(width, "passed");
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(url + "#work-card-4");
    await p.waitForSelector(
      ".project-index button:nth-child(5)[aria-pressed=true]",
    );
    assert.ok(
      (await p.locator("#work-card-4 .project-view").boundingBox()).y < 844,
    );
    assert.equal(await p.locator(".intro-screen").count(), 0);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForSelector("#work:not(.pinned)");
    assert.equal(await p.locator(".project-card[inert]").count(), 0);
    const tops = await p
      .locator(".project-card")
      .evaluateAll((cards) =>
        cards.map((card) => card.getBoundingClientRect().top),
      );
    assert.ok(tops.every((top, i) => !i || top > tops[i - 1]));
    const current = await p.locator("#work-card-4").boundingBox();
    assert.ok(
      current.y >= -1 && current.y + current.height <= 845,
      "lost the current project on reduced motion",
    );
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.waitForSelector(
      ".project-index button:nth-child(5)[aria-pressed=true]",
    );
    assert.deepEqual(errors, []);
    console.log("Section links and reduced motion passed");
  } finally {
    await b.close();
  }
})();
