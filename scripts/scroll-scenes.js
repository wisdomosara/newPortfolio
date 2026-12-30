(() => {
  "use strict";
  const root = document.documentElement;
  const customWork = root.hasAttribute("data-design") || new URLSearchParams(location.search).has("passage");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const cards = customWork ? [] : [...document.querySelectorAll(".work-track .project-card")];
  const track = document.querySelector(".work-track");
  const stages = [...document.querySelectorAll(".process-scene")];
  const statementLines = [
    ...document.querySelectorAll(
      root.dataset.design === "pinned" && !root.dataset.look
        ? ".about-section"
        : ".about-statement > span",
    ),
  ];
  const hero = document.querySelector(".hero");
  const contact = document.querySelector(".contact-section");
  const contactTitle = document.querySelector(".contact-hero");
  const clamp = (value) => Math.max(0, Math.min(1, value));
  // Layout coordinates stay stable while reveal transforms animate the element.
  function layoutTop(element) {
    let top = 0;
    for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
    return top;
  }
  let frame = 0;
  let motion = false;
  let pinned = false;
  track.style.setProperty("--stack-last-index", Math.max(0, cards.length - 1));

  function smallViewportHeight() {
    // Browser controls can change innerHeight while scrolling in either direction.
    // Measure the same stable viewport unit used to size the panels.
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:absolute;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none";
    document.body.append(probe);
    const height = probe.offsetHeight;
    probe.remove();
    return height;
  }

  function render() {
    frame = 0;
    if (!motion || document.hidden) return;
    const height = innerHeight;
    const maxScroll = Math.max(0, root.scrollHeight - height);
    function revealProgress(top) {
      // Near the footer, finish within the scroll distance that actually exists.
      const start = Math.max(0, Math.min(top - height * 0.68, maxScroll));
      const end = Math.max(start, Math.min(top - height * 0.25, maxScroll));
      if (scrollY >= end - 1) return 1;
      return clamp((scrollY - start) / Math.max(1, end - start));
    }
    // Batch geometry reads before writes; native scrolling remains untouched.
    const cardRects = cards.map((card) => card.getBoundingClientRect());
    const stageTops = stages.map(layoutTop);
    const lineTops = statementLines.map(layoutTop);
    const heroRect = hero.getBoundingClientRect();
    const contactTop = layoutTop(contactTitle);
    cards.forEach((card, i) => {
      const next = cardRects[i + 1];
      const overlap =
        pinned && next
          ? clamp((height * 0.72 - next.top) / (height * 0.72 - 90))
          : 0;
      const link = card.querySelector(".project-link");
      link.style.setProperty("--stack-scale", 1 - overlap * 0.065);
      link.style.setProperty(
        "--stack-rotate",
        `${overlap * (i % 2 ? 0.7 : -0.7)}deg`,
      );
      link.style.setProperty("--stack-light", 1 - overlap * 0.16);
      card.style.setProperty(
        "--image-scale",
        1.035 -
          clamp((height * 0.7 - cardRects[i].top) / (height * 0.5)) * 0.035,
      );
    });
    statementLines.forEach((line, i) =>
      line.style.setProperty(
        "--line-fill",
        revealProgress(lineTops[i]),
      ),
    );
    stages.forEach((stage, i) =>
      stage.style.setProperty(
        "--step-fill",
        revealProgress(stageTops[i]),
      ),
    );
    hero.style.setProperty(
      "--hero-drift",
      clamp(-heroRect.top / heroRect.height),
    );
    contact.style.setProperty(
      "--contact-progress",
      revealProgress(contactTop),
    );
  }
  function schedule() {
    if (motion && !frame) frame = requestAnimationFrame(render);
  }
  function configure() {
    motion = !reduced.matches;
    pinned = motion && !customWork;
    root.classList.toggle("scroll-motion", motion);
    root.classList.toggle("scroll-scenes", pinned);
    // Keep every card readable in short viewports or with enlarged text.
    const viewportHeight = pinned ? smallViewportHeight() : 0;
    if (pinned && cards.some((card) => {
      const link = card.querySelector(".project-link");
      return card.offsetHeight + parseFloat(getComputedStyle(card).top) + 24 > viewportHeight ||
        link.scrollHeight > link.clientHeight + 1;
    })) {
      pinned = false;
      root.classList.remove("scroll-scenes");
    }
    if (!motion) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    cards.forEach((card) => {
      card.querySelector(".project-link").style.removeProperty("--stack-scale");
      card
        .querySelector(".project-link")
        .style.removeProperty("--stack-rotate");
      card.querySelector(".project-link").style.removeProperty("--stack-light");
    });
    schedule();
  }
  // Keyboard focus on a covered card brings its natural position back into view.
  cards.forEach((card, index) =>
    card.addEventListener("focusin", (event) => {
      if (!pinned || root.classList.contains("modal-open") ||
        !event.target.matches(":focus-visible")) return;
      const gap = parseFloat(getComputedStyle(track).rowGap) || 0;
      const before = cards
        .slice(0, index)
        .reduce((sum, item) => sum + item.offsetHeight + gap, 0);
      const target =
        scrollY +
        track.getBoundingClientRect().top +
        before -
        parseFloat(getComputedStyle(card).top);
      window.scrollTo({ top: target, behavior: "smooth" });
    }),
  );
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", configure, { passive: true });
  window.addEventListener("pageshow", configure);
  document.addEventListener("visibilitychange", schedule);
  document.addEventListener("portfolio:intro-ready", schedule);
  reduced.addEventListener("change", configure);
  document.fonts?.ready.then(configure);
  configure();
})();
