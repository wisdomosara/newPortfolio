// Serve the portfolio on 127.0.0.1:4197. TEST_BROWSER=webkit selects WebKit.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const url = "http://127.0.0.1:4197/";
const names = [
  "Properties Haven",
  "Worlds",
  "Parallel",
  "GrowLarge Digital",
  "Fredelle Jewels",
  "EMBER",
  "Procure",
];
const last = names.length - 1;
async function exercise(p, width, height) {
  await p.setViewportSize({ width, height });
  await p.goto(url + "#work");
  await p.evaluate(() => document.fonts.ready);
  await p.waitForFunction(
    () =>
      Math.abs(document.querySelector("#work").getBoundingClientRect().top) < 2,
  );
  const buttons = p.locator(".index button");
  assert.equal(await buttons.count(), names.length);
  assert.equal(await p.locator("nav sup").textContent(), "07");
  assert.equal(await p.locator(".chapter .mono").textContent(), "07 projects");
  const current = p.locator(".project:not([inert])");
  async function check(i) {
    assert.equal(await current.count(), 1);
    assert.equal(await current.locator(".name").innerText(), names[i]);
    assert.equal(await buttons.nth(i).getAttribute("aria-pressed"), "true");
    await current.evaluate((card) =>
      Promise.all([...card.querySelectorAll("img")].map((img) => img.decode())),
    );
    const layout = await current.evaluate((card) => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const r = card.getBoundingClientRect(),
        d = card.querySelector(".details").getBoundingClientRect();
      const art = [...card.querySelectorAll(".screen,.phones img")].map((el) =>
        el.getBoundingClientRect(),
      );
      return {
        pinned: Math.abs(r.y) < 1 && Math.abs(r.height - innerHeight) <= 1,
        imagesFit: art.every(
          (rect) =>
            rect.width > 0 &&
            rect.top >= box(".chapter").bottom - 2 &&
            rect.bottom < d.top,
        ),
        textFits: d.bottom <= r.bottom && card.scrollWidth <= innerWidth,
        captions: [...document.querySelectorAll(".details")].filter(
          (el) => getComputedStyle(el).visibility === "visible",
        ).length,
        stage: box(".stage").y,
        chapter: box(".chapter").y,
      };
    });
    assert.deepEqual(
      layout,
      {
        pinned: true,
        imagesFit: true,
        textFits: true,
        captions: 1,
        stage: 0,
        chapter: 0,
      },
      names[i] + " " + JSON.stringify(layout),
    );
  }
  const stops = [];
  for (let i = 0; i < names.length; i++) {
    await buttons.nth(i).click();
    await check(i);
    stops.push(await p.evaluate(() => scrollY));
    await current.locator(".see").click();
    assert.equal(await p.locator("#project-name").textContent(), names[i]);
    await p.keyboard.press("Escape");
    await p.locator("dialog").waitFor({ state: "hidden" });
    assert.equal(await p.evaluate(() => scrollY), stops[i]);
  }
  // Real input must advance one stop, independent of the distance or momentum.
  async function landed(i) {
    await p.waitForFunction((index) => {
      const rail = document.querySelector(".index");
      return (
        parseFloat(rail.style.getPropertyValue("--cursor")) === index * 100
      );
    }, i);
    await check(i);
    assert.equal(await p.evaluate(() => scrollY), stops[i]);
  }
  if (width === 1440) {
    await buttons.first().click();
    await p.mouse.move(650, 430);
    await p.mouse.wheel(0, 20);
    await landed(1);
    for (const dy of [8, 60, 240, 440, 380, 290, 177, 90, 45, 17, 8, 3, 1]) {
      await p.mouse.wheel(0, dy);
      await p.waitForTimeout(35);
    }
    await landed(2);
    await p.mouse.wheel(0, -3000);
    await landed(1);
    await p.mouse.wheel(0, 120);
    await p.waitForTimeout(90);
    await p.mouse.wheel(0, -120);
    await landed(1);
    // A burst is one gesture. Check after it settles, since the old queue
    // briefly showed the correct project before moving two more times.
    for (let n = 0; n < 3; n++) {
      await p.mouse.wheel(0, 120);
      await p.waitForTimeout(85);
    }
    await landed(2);
    await p.waitForTimeout(750);
    await check(2);
    // Unlike pulses of one burst, a second scroll after a pause should
    // count even when the first image is still in motion.
    await p.mouse.wheel(0, 100);
    await p.waitForTimeout(240);
    await p.mouse.wheel(0, 100);
    await landed(4);
    await p.mouse.wheel(0, -100);
    await p.waitForTimeout(470);
    await p.mouse.wheel(0, -100);
    await landed(2);
    // Replay trackpad samples with precise spacing. The browser driver can
    // coalesce mouse.wheel calls and cannot flag the inertial part of a flick.
    async function trackpad(from, to, runs) {
      await buttons.nth(from).click();
      await p.evaluate((runs) => {
        const stage = document.querySelector(".stage");
        let time = performance.now();
        for (const { gap = 16, dy, dx = 0, momentum = false } of runs) {
          dy.forEach((deltaY, i) => {
            time += i === 0 ? gap : 16;
            const event = new WheelEvent("wheel", {
              bubbles: true,
              cancelable: true,
              deltaY,
              deltaX: dx,
              momentum,
            });
            Object.defineProperty(event, "timeStamp", { value: time });
            stage.dispatchEvent(event);
          });
        }
      }, runs);
      await landed(to);
    }
    // Light swipes, an interrupted fling, and a swipe starting diagonally.
    await trackpad(1, 3, [
      { dy: [2, 6, 10, 7, 3, 1] },
      { gap: 100, dy: [1, 3, 6, 9, 7, 2] },
    ]);
    await trackpad(3, 1, [
      { dy: [-100, -80, -50, -42, -33, -20, -12, -9, -8] },
      { gap: 126, dy: [-8, -15, -25, -55, -75, -16] },
    ]);
    await trackpad(1, 3, [
      { dy: [100] },
      { gap: 240, dx: 3, dy: [1] },
      { dy: [10, 18, 25] },
    ]);
    await trackpad(1, 1, [
      { dy: [2, 8, 13, 11, 6, 3, 1] },
      { gap: 60, dy: [-1, -2, -3, -3, -3, -2, -1] },
    ]);
    // A weakening bump in an unmarked tail must not start a second wipe.
    await trackpad(1, 2, [
      { dy: [10, 78, 280, 330, 190, 95, 48, 25, 15, 8, 4, 2, 1, 8, 6, 4, 1] },
    ]);
    if (
      await p.evaluate(
        () => new WheelEvent("wheel", { momentum: true }).momentum,
      )
    ) {
      await trackpad(1, 3, [
        { dy: [2, 8, 14, 9, 7] },
        { momentum: true, dy: [6, 5, 4, 4] },
        { dy: [1, 2, 2, 3, 3, 3] },
      ]);
      await trackpad(1, 2, [
        { dy: [2, 10, 20, 32, 20, 10, 7] },
        { gap: 190, momentum: true, dy: [5, 4, 3, 2, 1] },
      ]);
    }
    // Two full flicks. The second starts during the first one's light tail.
    for (let n = 0; n < 2; n++) {
      for (const dy of [8, 22, 50, 155, 270, 225, 152, 77, 44, 16, 8, 4, 2, 1])
        await p.mouse.wheel(0, dy);
    }
    await landed(4);
    // Reversing should also cancel the extra step before it starts.
    await p.mouse.wheel(0, -120);
    await p.waitForTimeout(220);
    await p.mouse.wheel(0, -120);
    await p.waitForTimeout(70);
    await p.mouse.wheel(0, 120);
    await landed(4);
    await p.waitForTimeout(350);
    await check(4);
    // Three or more distinct gestures can arrive before two ordinary
    // animations finish. Verify the entire trip without pausing at each stop.
    await buttons.first().click();
    for (const direction of [1, -1]) {
      for (let i = 1; i < names.length; i++) {
        if (i > 1) await p.waitForTimeout(280);
        await p.mouse.wheel(0, 8 * direction);
      }
      await landed(direction === 1 ? last : 0);
    }
    await buttons.nth(2).click();
    // Direction stays the same through several peaks, even after the wipe.
    for (const dy of [120, 55, 12, 16, 32, 12, 16, 32, 12, 16, 32, 1]) {
      await p.mouse.wheel(0, dy);
      await p.waitForTimeout(72);
    }
    await p.waitForTimeout(260);
    await check(3);
    assert.equal(await p.evaluate(() => scrollY), stops[3]);
    // A fresh gesture in the same direction still advances immediately.
    await p.mouse.wheel(0, 20);
    await landed(4);
    for (const dy of [120, 55, 12, 16, 32, 12, 16, 32])
      await p.mouse.wheel(0, -dy);
    await landed(3);
    for (const dy of [120, 90, 45, 12, 28, 12, 6, 1, -1])
      await p.mouse.wheel(0, -dy);
    await landed(2);
    await p.mouse.wheel(0, 100);
    await p.waitForTimeout(80);
    await p.setViewportSize({ width: width - 8, height });
    await landed(3);
    await p.setViewportSize({ width, height });
    await landed(3);
    for (const [i, direction] of [
      [0, -1],
      [last, 1],
    ]) {
      await buttons.nth(i - direction).click();
      // The second notch and a trailing diagonal movement must not release
      // the page while the first or last project is still arriving.
      await p.mouse.wheel(0, 120 * direction);
      await p.waitForTimeout(90);
      await p.mouse.wheel(0, 120 * direction);
      await p.mouse.wheel(15, 10 * direction);
      await landed(i);
      await p.mouse.wheel(0, direction * 8);
      await p.waitForFunction(
        (d) =>
          document.querySelector(".stage").getBoundingClientRect().top * d < -2,
        direction,
      );
      await p.mouse.wheel(0, -direction * 15);
      await landed(i - direction);
      for (const dy of [100, 90, 66, 20, 3])
        await p.mouse.wheel(0, dy * direction);
      await landed(i);
      await p.mouse.wheel(0, direction * 80);
      await p.waitForFunction(
        (d) =>
          document.querySelector(".stage").getBoundingClientRect().top * d < -2,
        direction,
      );
    }
  }
  if (width === 390 && p.context().browser().browserType() === chromium) {
    const session = await p.context().newCDPSession(p);
    async function swipe(distance, drift = 0) {
      const y = (height + distance) / 2;
      const send = (type, py) =>
        session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints:
            type === "touchEnd"
              ? []
              : [{ x: width / 2 + (py === y ? 0 : drift), y: py, id: 1 }],
        });
      await send("touchStart", y);
      for (let n = 1; n <= 5; n++)
        await send("touchMove", y - (distance * n) / 5);
      await send("touchEnd");
    }
    await buttons.first().click();
    await swipe(70);
    await landed(1);
    await swipe(560);
    await landed(2);
    await swipe(-85);
    await landed(1);
    await swipe(60, 18);
    await landed(2);
    // Separate touchstart/touchend pairs are unambiguously two swipes.
    await swipe(110, 26);
    await swipe(110, 26);
    await landed(4);
    await buttons.nth(last - 1).tap();
    await swipe(330);
    await swipe(340);
    await landed(last);
    await swipe(140);
    await p.waitForFunction(
      () => document.querySelector(".stage").getBoundingClientRect().top < -2,
    );
    await session.detach();
  }
  await buttons.last().click();
  // Drive the actual scroll between two measured stops and sample both directions.
  const scrub = async (from, to) =>
    p.evaluate(
      async ([a, b]) => {
        let moving = false,
          caption = false;
        // The wipe can keep playing after the scrollbar reaches its stop.
        const deadline = performance.now() + 1400;
        for (let i = 0; ; i++) {
          if (i <= 24)
            scrollTo({ top: a + ((b - a) * i) / 24, behavior: "instant" });
          else if ((moving && caption) || performance.now() > deadline) break;
          await new Promise(requestAnimationFrame);
          const name = document.querySelector(".project:not([inert]) .name");
          const visible = [...document.querySelectorAll(".details")].filter(
            (el) => getComputedStyle(el).visibility === "visible",
          );
          if (
            visible.length !== 1 ||
            Math.abs(
              document.querySelector(".stage").getBoundingClientRect().top,
            ) > 0.5
          )
            throw new Error("unstable frame");
          const header = document
            .querySelector(".chapter")
            .getBoundingClientRect();
          const captionTop = visible[0].getBoundingClientRect().top;
          for (const art of document.querySelectorAll(".phones img,.screen")) {
            if (getComputedStyle(art).visibility !== "visible") continue;
            const r = art.getBoundingClientRect();
            if (r.top < header.bottom - 2 || r.bottom > captionTop)
              throw new Error("Moving image crosses the controls or caption");
          }
          const opacity = Number(getComputedStyle(name).opacity);
          if (opacity < 0.99 && opacity > 0.01) caption = true;
          const screen = visible[0].parentElement.querySelector(".screen");
          if (
            screen &&
            Math.abs(new DOMMatrix(getComputedStyle(screen).transform).m42) > 2
          )
            moving = true;
        }
        return { caption, moving };
      },
      [from, to],
    );
  assert.deepEqual(await scrub(stops[last], stops[last - 1]), {
    caption: true,
    moving: true,
  });
  await landed(last - 1);
  await scrub(stops[last - 1], stops[last]);
  await scrub(stops[last], stops[last - 1]);
  await landed(last - 1);
  await buttons.first().click();
  await scrub(stops[0], stops[1]);
  await landed(1);
  await buttons.nth(3).click();
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.waitForFunction(
    (count) => document.querySelectorAll(".project:not([inert])").length === count,
    names.length,
  );
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.waitForFunction(
    () => document.querySelectorAll(".project:not([inert])").length === 1,
  );
  await check(3);
  if (width === 390) {
    await p.setViewportSize({ width: 844, height: 390 });
    await p.waitForTimeout(260);
    await check(3);
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(260);
    await check(3);
  }
  await p.evaluate(() =>
    document.getElementById("about").scrollIntoView({ behavior: "instant" }),
  );
  await p.waitForFunction(
    () => document.querySelector(".stage").getBoundingClientRect().bottom < 1,
  );
  const about = p.locator("#about");
  assert.doesNotMatch(
    await about.innerText(),
    /About me|I build software|University of Benin/i,
  );
  assert.deepEqual(await about.locator("strong").allTextContents(), [
    "Properties Haven",
    "Parallel",
  ]);
  assert.ok(await about.getByRole("link", { name: "View résumé" }).isVisible());
  const layout = await about.evaluate((section) => {
    const rect = (el) => el.getBoundingClientRect();
    const heading = rect(section.querySelector("h2"));
    const resume = rect(section.querySelector("a"));
    const rows = [...section.querySelectorAll(".jobs > div")];
    return {
      fullWidth:
        section.scrollWidth <= innerWidth &&
        rows.every((row) => rect(row).width >= section.clientWidth * 0.89),
      beside:
        heading.right <= resume.left &&
        heading.top < resume.bottom &&
        heading.bottom > resume.top,
      aligned: rows.every((row) => {
        const [company, role, date] = [...row.children].map(rect);
        return (
          role.right <= date.left + 1 &&
          (innerWidth <= 700
            ? company.bottom <= role.top
            : company.right <= role.left + 1)
        );
      }),
    };
  });
  assert.deepEqual(layout, { fullWidth: true, beside: true, aligned: true });
  await p.evaluate(() =>
    document.getElementById("contact").scrollIntoView({ behavior: "instant" }),
  );
  await p.waitForFunction(
    () =>
      Number(getComputedStyle(document.querySelector(".reach")).opacity) > 0.95,
  );
  await p.locator('.bottom a[href="#top"]').click();
  await p.waitForFunction(() => scrollY === 0);
  const hero = await p.locator("#top").evaluate((section) => {
    const box = (selector) =>
      section.querySelector(selector).getBoundingClientRect();
    const name = document.createRange();
    name.selectNodeContents(section.querySelector("h1"));
    return {
      lines: name.getClientRects().length,
      clear:
        box("header").top > 0 &&
        box("header a").right < box("nav").left &&
        box("nav").right < box("header .cta").left &&
        box("header").bottom < box(".title").top &&
        box(".title").bottom < box(".horizon").top &&
        box(".horizon").bottom <= innerHeight,
    };
  });
  assert.deepEqual(hero, { lines: width < height ? 2 : 1, clear: true });
  console.log("Passed", width, height);
}
(async () => {
  const b =
    process.env.TEST_BROWSER === "webkit"
      ? await webkit.launch({ executablePath: process.env.WEBKIT_PATH })
      : await chromium.launch({ channel: "chrome" });
  try {
    const errors = [];
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [820, 1180],
      [320, 568],
      [1280, 666],
    ]) {
      const p = await b.newPage({ hasTouch: width < 1000 });
      p.setDefaultTimeout(4600);
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      try {
        await exercise(p, width, height);
      } catch (e) {
        console.error({ width, height, errors });
        throw e;
      }
      await p.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
