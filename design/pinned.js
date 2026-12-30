import { excerpts } from "../scripts/excerpts.js";

const work = document.querySelector("#work");
const stage = work.querySelector(".work-pin");
const track = work.querySelector(".work-track");
const cards = [...track.children];
const heading = stage.querySelector(".section-heading");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const digits = (n) => String(n).padStart(2, "0");

{
  const about = document.querySelector("#about");
  const approach = document.querySelector("#approach");
  about.querySelector(".about-topline p").innerHTML = "About <em>me</em>";
  about.querySelector(".about-bottom p").textContent =
    "I’m Wisdom Osara. I build web and mobile apps, from the first screen you see to the APIs and databases behind it.";
  approach.querySelector(".section-kicker").remove();
  approach.querySelector("h2").innerHTML = "How I <em>work</em>";

  // The contours are drawn once. Only the groups move with scroll progress.
  const repeat = (n, draw) =>
    Array.from({ length: n }, (_, i) => draw(i)).join("");
  const contours = repeat(72, (i) => {
    const t = (i * Math.PI) / 36;
    const x = 184 * Math.cos(t);
    const y = 112 * Math.sin(t);
    const radius = 74 + 22 * Math.sin(2 * t);
    return `<ellipse rx="77" ry="${radius.toFixed(1)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${i * 5 + 35})"/>`;
  });
  about.querySelector(".about-statement").insertAdjacentHTML(
    "afterend",
    `
    <svg class="eye" aria-hidden="true" viewBox="-290 -236 580 472" fill="none">
      <g stroke="currentColor" stroke-width="1.3">${contours}</g>
      <circle r="53" fill="var(--orange)"/>
    </svg>`,
  );

  const steps = [
    [
      "Before I sketch a screen, I ask what someone wants to do and where they get stuck.",
      `<g class="focus">${repeat(12, (i) => `<ellipse rx="88" ry="40" transform="rotate(${i * 15})"/>`)}</g>
       <circle r="21" fill="var(--orange)" stroke="none"/>`,
    ],
    [
      "I connect the interface to real data early so I can try a feature from start to finish.",
      repeat(
        5,
        (i) =>
          `<path class="layer" style="--level:${i - 2}" d="M-89 0 0-42 89 0 0 42Z" fill="${i === 2 ? "var(--orange)" : "var(--night)"}"/>`,
      ),
    ],
    [
      "I test on different screens, then fine-tune the spacing, timing and feedback on each tap.",
      `<g class="polish">${repeat(9, (i) => `<path transform="rotate(${i * 2.8 - 11.2})" d="M0-96Q0 0 96 0Q0 0 0 96Q0 0-96 0Q0 0 0-96Z"/>`)}</g>
       <path fill="var(--orange)" stroke="none" d="M0-42Q0 0 42 0Q0 0 0 42Q0 0-42 0Q0 0 0-42Z"/>`,
    ],
  ];
  approach.querySelectorAll(".process-scene").forEach((scene, i) => {
    const [description, art] = steps[i];
    scene.querySelector("h3").textContent = scene
      .querySelector("h3")
      .textContent.replace(/\.$/, "");
    scene.querySelector("p").textContent = description;
    scene.insertAdjacentHTML(
      "afterbegin",
      `<svg aria-hidden="true" viewBox="-120 -114 240 228" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round">${art}</svg>`,
    );
  });
}

const sidebar = document.createElement("div");
sidebar.className = "work-directory";
stage.prepend(sidebar);
heading.classList.remove("reveal");
heading.innerHTML = `<h2 id="work-title">Selected <em>work</em></h2>
  <div class="folio"><b>01</b> / ${digits(cards.length)}</div>`;
const count = heading.querySelector("b");
const rail = document.createElement("nav");
rail.className = "project-index";
rail.setAttribute("aria-label", "Choose a project");
sidebar.append(heading, rail);

const buttons = cards.map((card, i) => {
  card.classList.remove("reveal");
  const link = card.querySelector("a");
  const id = link.dataset.project;
  const excerpt = card.querySelector("p");
  excerpt.textContent = excerpts[id];
  excerpt.id = id + "-summary";
  link.setAttribute("aria-describedby", excerpt.id);
  const preview = link.querySelector(".project-image");
  if (id === "haven") {
    preview.classList.add("phones");
    preview.innerHTML = ["welcome", "glance", "ai-ask"]
      .map(
        (screen, n) =>
          `<span><img width="690" height="1500" src="./assets/images/projects/haven/${screen}.webp" alt="${n ? "" : "Haven welcome, home details and AI questions on mobile"}"></span>`,
      )
      .join("");
  } else if (["parallel", "portfolio", "growlarge", "procure"].includes(id)) {
    const screen = document.createElement("span");
    screen.className = ["growlarge", "procure"].includes(id)
      ? "tablet"
      : "display";
    screen.append(preview.querySelector("img"));
    preview.append(screen);
    if (id === "portfolio") {
      preview.insertAdjacentHTML(
        "beforeend",
        '<span class="handset"><img src="./assets/images/projects/wisdom-mobile.jpg" width="780" height="1688" alt="Mobile version of the portfolio" loading="lazy"></span>',
      );
    }
  }

  const name = card.querySelector("h3").textContent;
  const button = document.createElement("button");
  button.type = "button";
  button.title = name;
  button.setAttribute("aria-label", "Show " + name);
  button.innerHTML = `<small>${digits(i + 1)}</small><span></span>`;
  button.querySelector("span").textContent = name;
  button.addEventListener("click", () => jumpTo(card));
  rail.append(button);
  return button;
});

// One native sticky stage spans the whole sequence. Read its outer section,
// since the stage itself stops moving as soon as it reaches the viewport.
work.style.setProperty("--projects", cards.length);
let active = -1;
let step = 0;
function activate(index) {
  if (index === active) return;
  const transferFocus = cards[active]?.contains(document.activeElement);
  active = index;
  count.textContent = digits(index + 1);
  cards.forEach((card, i) => {
    card.inert = i !== index;
    buttons[i].setAttribute("aria-pressed", String(i === index));
  });
  if (transferFocus)
    cards[index].querySelector("a").focus({ preventScroll: true });
}
// Interpolate one position for the entire shot. Reversing scroll retraces
// the same two layers without starting or cancelling per-card animations.
let frame = 0;
let position = 0;
let target = 0;
let velocity = 0;
let lastTick = 0;
let lastInput = 0;
let pair = -1;
const clamp = (n) => Math.max(0, Math.min(1, n));
const ease = (n) => n * n * (3 - 2 * n);

function paint(next) {
  position = next;
  const lower = Math.floor(position);
  const mix = position - lower;
  const start = mix === 0 ? -1 : lower;
  if (start !== pair) {
    if (pair >= 0) {
      cards[pair].classList.remove("departing");
      cards[pair + 1].classList.remove("arriving");
    }
    pair = start;
    if (pair >= 0) {
      cards[pair].classList.add("departing");
      cards[pair + 1].classList.add("arriving");
    }
  }
  const index = Math.round(position);
  activate(index);
  if (pair < 0) return;
  const shift = index - position;
  track.style.setProperty("--mix", mix);
  track.style.setProperty("--shift", shift);
  track.style.setProperty("--ink-in", ease(clamp((0.5 - Math.abs(shift)) * 3)));
}

function tick(now) {
  frame = 0;
  const elapsed = Math.min(50, Math.max(1, now - lastTick));
  lastTick = now;
  // Let a paused wheel or trackpad land on a readable, complete project.
  const settling = now - lastInput > 105;
  const goal = settling ? Math.round(target) : target;
  // Critically damped motion softens large wheel steps and keeps velocity
  // continuous when the visitor changes direction.
  const delta = position - goal;
  const rate = 1 / 43;
  const decay = Math.exp(-elapsed * rate);
  const slope = velocity + delta * rate;
  velocity = (velocity - slope * rate * elapsed) * decay;
  const next = goal + (delta + slope * elapsed) * decay;
  if (
    Number.isInteger(goal) &&
    Math.abs(next - goal) < 0.001 &&
    Math.abs(velocity) < 0.0001
  ) {
    finish(goal);
    return;
  }
  paint(Math.max(0, Math.min(cards.length - 1, next)));
  frame = requestAnimationFrame(tick);
}

function finish(index) {
  cancelAnimationFrame(frame);
  frame = 0;
  velocity = 0;
  target = index;
  paint(index);
}

// Remember the section before rotation. After a resize WebKit can clamp
// scrollY to the new page end before the resize handler runs.
const following = [
  ...document.querySelectorAll("#about, #approach, #contact"),
].reverse();
let layoutWidth = innerWidth;
let reading;
function rememberPlace(progress) {
  if (progress <= cards.length) {
    reading = progress >= 0 ? work : null;
    return;
  }
  reading =
    innerHeight + scrollY >= document.documentElement.scrollHeight - 1
      ? following[0]
      : (following.find((el) => el.getBoundingClientRect().top <= 1) ?? work);
}
function select(immediate = false) {
  if (!step) return;
  const progress = -work.getBoundingClientRect().top / step;
  if (innerWidth === layoutWidth) rememberPlace(progress);
  const edge = Math.round(progress);
  const index = Math.max(0, Math.min(cards.length - 1, Math.floor(progress)));
  // Leave each project at rest for the middle of its scroll range.
  const next =
    edge <= 0 || edge >= cards.length
      ? index
      : edge - 1 + ease(clamp(0.5 + (progress - edge) / 0.52));
  if (
    immediate ||
    progress <= 0 ||
    progress >= cards.length ||
    Math.abs(next - position) > 1.65
  ) {
    if (frame || index !== active) finish(index);
    return;
  }
  if (target === next) return;
  target = next;
  lastInput = performance.now();
  if (!frame) {
    lastTick = lastInput;
    frame = requestAnimationFrame(tick);
  }
}
function schedule() {
  if (
    step &&
    innerWidth === layoutWidth &&
    !document.documentElement.classList.contains("modal-open")
  )
    select();
}
// Keep the selected project behind its details dialog even on a mid-wipe click.
track.addEventListener(
  "click",
  () => {
    if (frame) finish(active);
  },
  true,
);
function jumpTo(target) {
  const index = cards.indexOf(target);
  // Scroll just this document, including inside a comparison frame.
  const offset =
    step && index >= 0
      ? work.getBoundingClientRect().top + (index + 0.5) * step
      : target.getBoundingClientRect().top;
  scrollTo({ top: Math.ceil(scrollY + offset), behavior: "instant" });
  select(true);
}
function configure() {
  const previous = step;
  const rect = work.getBoundingClientRect();
  const inside = rect.top <= 0 && rect.bottom >= stage.clientHeight - 1;
  const resized = previous && layoutWidth !== innerWidth;
  layoutWidth = innerWidth;
  const selected = resized
    ? reading === work
      ? cards[active]
      : reading
    : inside && previous
      ? cards[active]
      : null;
  work.classList.toggle("pinned", !reduced.matches);
  if (!reduced.matches) {
    // Reserve the tallest text slots once per layout, so a longer caption
    // never nudges the preview or button when the project changes.
    stage.style.removeProperty("--summary-height");
    stage.style.removeProperty("--title-height");
    const tallest = (selector) =>
      Math.max(
        ...cards.map(
          (c) => c.querySelector(selector).getBoundingClientRect().height,
        ),
      );
    const summary = tallest("p");
    const title = tallest("h3");
    stage.style.setProperty("--summary-height", summary + "px");
    stage.style.setProperty("--title-height", title + "px");
    const fits =
      rail.scrollWidth <= rail.clientWidth + 1 &&
      sidebar.scrollHeight <= sidebar.clientHeight + 1 &&
      cards.every((card) => {
        const link = card.querySelector("a");
        return (
          link.querySelector(".project-image").clientHeight >= 172 &&
          link.scrollHeight <= link.clientHeight + 1 &&
          link.querySelector(".project-info").offsetHeight <= link.clientHeight
        );
      });
    work.classList.toggle("pinned", fits);
  }
  if (!work.classList.contains("pinned")) {
    step = 0;
    if (frame) finish(active);
    active = -1;
    cards.forEach((card) => (card.inert = false));
    if (selected) jumpTo(selected);
    return;
  }
  step =
    (work.getBoundingClientRect().height -
      stage.getBoundingClientRect().height) /
    cards.length;
  if (selected && (resized || previous !== step)) jumpTo(selected);
  else select(true);
}
addEventListener("scroll", schedule, { passive: true });
addEventListener("pageshow", schedule);
addEventListener("resize", configure);
reduced.addEventListener("change", () => {
  const middle = innerHeight / 2;
  const current =
    !step &&
    cards.find((card) => {
      const rect = card.getBoundingClientRect();
      return rect.top <= middle && rect.bottom > middle;
    });
  configure();
  if (current && step) jumpTo(current);
});
configure();
document.fonts.ready.then(configure);
function followHash() {
  const target = document.getElementById(location.hash.slice(1));
  if (target) jumpTo(target);
}
addEventListener("hashchange", followHash);
followHash();
