import { projects } from "../../field/projects.js";
import { excerpts } from "../../../scripts/excerpts.js";

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Lagos",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
function tick() {
  document.querySelector("time").textContent =
    clock.format(new Date()) + " WAT";
}
tick();
setInterval(tick, 30000);

const find = (selector) => document.querySelector(selector);
const images = new URL("../../../assets/images/", import.meta.url).href;
const arrow = '<svg aria-hidden="true"><use href="#up"/></svg>';
const modal = find("dialog");

function inspect(p) {
  find("#project-name").textContent = p.title;
  find("#category").textContent = p.category;
  find("#description").textContent = p.description;
  find("#note").textContent = p.note || "";
  find("#preview").src = images + p.image;
  find("#preview").alt = p.alt;
  find("#tech").textContent = p.technologies.join("   /   ");
  const links = find("#links");
  links.replaceChildren();
  for (const [name, href] of [
    ["Visit website", p.url],
    ["App Store", p.appStore],
    ["Google Play", p.googlePlay],
  ]) {
    if (!href) continue;
    const link = document.createElement("a");
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.href = href;
    link.innerHTML = name + arrow;
    links.append(link);
  }
  modal.showModal();
  modal.scrollTop = 0;
}
find(".close").onclick = () => modal.close();
modal.onclick = (e) => {
  if (e.target === modal) modal.close();
};

const sequence = [
  "haven",
  "worlds",
  "parallel",
  "growlarge",
  "fredelle",
  "ember",
  "procure",
  "portfolio",
];
sequence.forEach((key, i) => {
  const p = projects[key];
  const card = document.createElement("button");
  card.className = "project";
  card.setAttribute("aria-haspopup", "dialog");
  const visual =
    key === "haven"
      ? '<span class="phones">' +
        ["welcome", "glance", "ai-ask"]
          .map(
            (screen) =>
              `<img alt="" loading="lazy" src="${images}projects/haven/${screen}.webp">`,
          )
          .join("") +
        "</span>"
      : `<img class="screen" alt="" loading="lazy" src="${images + p.image}">`;
  card.innerHTML = `<span class="details">
  <span class="type mono">0${i + 1} <span></span> ${p.category}</span>
  <span class="name">${p.title}</span>
  <span class="summary">${excerpts[key]}</span>
  <span class="see">View project ${arrow}</span>
 </span>
 <span class="art"><img src="${images}passage/${key}.webp" loading="lazy" alt="" class="cover">${visual}</span>`;
  card.onclick = () => {
    if (pinned) jump(i);
    inspect(p);
  };
  find("#gallery").append(card);
});

let timer;
find(".copy").onclick = async () => {
  const status = find(".feedback");
  try {
    await navigator.clipboard.writeText(find(".mail a").textContent);
    status.textContent = "Copied";
  } catch {
    status.textContent = "Select the email address to copy";
  }
  clearTimeout(timer);
  timer = setTimeout(() => (status.textContent = ""), 2600);
};

// Each project has one stop on the document's native sticky track.
const work = find("#work");
const stage = find(".stage");
const rail = find(".index");
const cards = [...document.querySelectorAll(".project")];
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const last = cards.length - 1;
const clamp = (n) => Math.max(0, Math.min(1, n));
const smooth = (n) => n * n * (3 - 2 * n);
const keys = sequence.map((id, i) => {
  const button = document.createElement("button");
  button.textContent = String(i + 1).padStart(2, "0");
  button.setAttribute("aria-label", "Show " + projects[id].title);
  button.onclick = () => jump(i);
  rail.append(button);
  return button;
});
rail.style.setProperty("--unit", 100 / cards.length + "%");

let pinned = false,
  step = 0,
  active = -1,
  lower = -1;
let position = 0,
  target = 0,
  following = null,
  pending = 0;
let width = innerWidth,
  place = null;

function layer(card, d) {
  // Keep the moving image within the space between the index and the caption.
  card.style.setProperty("--drift", d * 10 + "%");
  card.style.setProperty("--size", 1 - 0.21 * Math.abs(d));
  card.style.setProperty("--zoom", 1 + 0.14 * Math.abs(d));
}

function paint(n) {
  position = n;
  const a = Math.floor(n);
  const t = n - a;
  const index = Math.round(n);
  if (index !== active) {
    const focused = document.activeElement === cards[active];
    active = index;
    cards.forEach((card, i) => {
      card.inert = i !== index;
      keys[i].setAttribute("aria-pressed", i === index);
      // A fully clipped slide can stay lazy until the first frame of a wipe.
      if (Math.abs(i - index) <= 1) {
        card
          .querySelectorAll('img[loading="lazy"]')
          .forEach((img) => (img.loading = "eager"));
      }
    });
    if (focused) cards[index].focus({ preventScroll: true });
  }
  if (lower !== a) {
    lower = a;
    cards.forEach((card, i) => {
      card.classList.toggle("behind", a === i);
      card.classList.toggle("front", a + 1 === i);
    });
  }
  // Both clips share the same edge. Only one caption is ever exposed.
  stage.style.setProperty("--reveal", t * 100 + "%");
  stage.style.setProperty("--light", Math.sin(Math.PI * t));
  rail.style.setProperty("--cursor", n * 100 + "%");
  layer(cards[a], -t);
  if (a < last) layer(cards[a + 1], 1 - t);
  const distance = index - n;
  stage.style.setProperty(
    "--ink",
    smooth(clamp((0.5 - Math.abs(distance)) * 3.2)),
  );
  stage.style.setProperty("--rise", distance * 80 + "px");
}

function settle(index) {
  cancelAnimationFrame(pending);
  pending = 0;
  following = null;
  target = index;
  paint(index);
}
function transition(index) {
  if (target === index) return;
  cancelAnimationFrame(pending);
  following = null;
  if (index === position) return settle(index);
  target = index;
  const from = position;
  const duration = 620 * Math.min(1, Math.abs(index - from));
  let previous = performance.now();
  let elapsed = 0;
  let speed = 1;
  function move(now) {
    // Once another swipe is waiting, finish the remaining distance within
    // 150ms so the next swipe has room without building a queue of wipes.
    if (following !== null && speed === 1)
      speed = Math.max(1, (duration - elapsed) / 150);
    elapsed += Math.max(0, now - previous) * speed;
    previous = now;
    const t = clamp(elapsed / duration);
    if (t === 1) {
      const next = following;
      settle(index);
      if (next !== null) jump(next, true);
      return;
    }
    paint(from + (index - from) * smooth(t));
    pending = requestAnimationFrame(move);
  }
  pending = requestAnimationFrame(move);
}
function nextProject(direction) {
  if (pending && (target - position) * direction < 0)
    return direction > 0 ? Math.ceil(position) : Math.floor(position);
  return target + direction;
}
function selectProject(next) {
  // Remember just one adjacent destination. A reversal or direct selection
  // cancels it, and the document stays pinned to the current wipe meanwhile.
  if (pending && (target - position) * (next - target) > 0) following = next;
  else jump(next, true);
}
function jump(i, animate = false) {
  // WebKit may lay 100svh out a fraction of a pixel short. Keep both stops
  // inside the sticky range after the browser rounds the scroll offset.
  const start = Math.ceil(scrollY + work.getBoundingClientRect().top);
  window.scrollTo({ top: start + i * step, behavior: "instant" });
  stage.style.setProperty("--enter", 1);
  if (animate) transition(i);
  else settle(i);
}

const wheelGap = 170;
let stroke = null;
function recentStroke(time) {
  return stroke && time - stroke.time < wheelGap;
}
function continuesWheel(time, direction, amount) {
  if (recentStroke(time)) {
    if (direction !== stroke.direction) {
      // A gentle reversal can arrive a pixel at a time. Ignore a lone bounce.
      stroke.reverse += amount;
      if (stroke.reverse < 4) return true;
    } else {
      // Without a momentum marker, look for a slowdown followed by two
      // stronger, non-decreasing samples. A single spike isn't a new push.
      stroke.time = time;
      stroke.reverse = 0;
      stroke.peak = Math.max(stroke.peak, amount);
      if (amount <= Math.min(8, stroke.peak / 3))
        stroke.low = Math.min(stroke.low, amount);
      const renewed =
        time - stroke.start >= wheelGap &&
        stroke.previous >= Math.max(stroke.low * 2, stroke.low + 2) &&
        amount >= stroke.previous;
      stroke.previous = amount;
      if (!renewed) return true;
    }
  }
  stroke = {
    direction,
    time,
    start: time,
    peak: amount,
    low: Infinity,
    previous: amount,
    reverse: 0,
  };
  return false;
}
function onWheel(event) {
  if (
    !pinned ||
    modal.open ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    !event.deltaY
  )
    return;
  // A marked inertial event ends finger contact. The next physical input
  // is a new gesture, even if it interrupts the fling immediately.
  if (event.momentum) stroke = null;
  if (!event.cancelable) return;
  const top = work.getBoundingClientRect().top;
  const end = top + last * step;
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
    // A diagonal lead-in must not erase the pause between vertical strokes.
    if (
      top <= 1 &&
      end >= -1 &&
      (pending || event.momentum || recentStroke(event.timeStamp))
    )
      event.preventDefault();
    return;
  }
  const direction = Math.sign(event.deltaY);
  const unit =
    event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
  const amount = Math.abs(event.deltaY * unit);
  const continuing =
    event.momentum || continuesWheel(event.timeStamp, direction, amount);
  if (top > 1 || end < -1) {
    const distance = top > 1 ? top : -end;
    if (direction !== (top > 1 ? 1 : -1)) return;
    // Catch an incoming flick on the edge project. If it's already almost
    // flush with the viewport, a fresh gesture should advance from it.
    const advance = !continuing && distance <= 32;
    if (!advance && amount < distance) return;
    event.preventDefault();
    const edge = top > 1 ? 0 : last;
    jump(advance ? edge + direction : edge, true);
    return;
  }
  const next = nextProject(direction);
  // The document is already at the edge while the last wipe is playing.
  // Only a fresh gesture after it lands should release the sticky stage.
  if (next < 0 || next > last) {
    if (pending || continuing) event.preventDefault();
    return;
  }
  event.preventDefault();
  if (!continuing) selectProject(next);
}
addEventListener("wheel", onWheel, { passive: false });

let swipe = null;
// Only use native snap stops to catch a fling *into* the gallery. Leaving
// snapping enabled at the edge would pull an outward swipe back to it.
const snap = document.documentElement.classList;
addEventListener(
  "touchstart",
  (event) => {
    const top = work.getBoundingClientRect().top;
    const usable = pinned && !modal.open && event.touches.length === 1;
    const inside = top <= 1 && top + last * step >= -1;
    snap.toggle("entering-work", usable && !inside);
    swipe =
      usable && inside
        ? {
            x: event.touches[0].clientX,
            y: event.touches[0].clientY,
            handled: false,
          }
        : null;
  },
  { passive: true },
);
addEventListener("scrollend", () => snap.remove("entering-work"));
stage.addEventListener(
  "touchmove",
  (event) => {
    if (!swipe || !pinned || event.touches.length !== 1 || !event.cancelable)
      return;
    if (swipe.handled) return event.preventDefault();
    const dy = swipe.y - event.touches[0].clientY;
    const dx = swipe.x - event.touches[0].clientX;
    const next = nextProject(Math.sign(dy));
    if (next < 0 || next > last) {
      if (pending) {
        swipe.handled = true;
        event.preventDefault();
      } else swipe = null;
      return;
    }
    // A thumb often starts slightly sideways. Keep the gesture until it
    // has travelled far enough to tell which way the user is swiping.
    if (Math.abs(dx) >= 24 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      swipe = null;
      return;
    }
    event.preventDefault();
    if (Math.abs(dy) >= 18 && Math.abs(dy) > Math.abs(dx)) {
      swipe.handled = true;
      selectProject(next);
    }
  },
  { passive: false },
);

const hero = find("#top");
const about = find("#about");
const contact = find("#contact");
const roles = [...about.querySelectorAll(".jobs > div")];
function update(immediate = false) {
  if (modal.open || innerWidth !== width) return;
  const box = work.getBoundingClientRect();
  const vh = stage.clientHeight;
  const footerTop = contact.getBoundingClientRect().top;
  if (!motion.matches) {
    // Drive the exit on separate properties so it can run during the intro.
    const away = clamp(scrollY / hero.offsetHeight);
    const enter = clamp(1 - box.top / hero.offsetHeight);
    const end = clamp(
      (innerHeight - footerTop) / Math.min(innerHeight, contact.offsetHeight),
    );
    const aboutVisible = box.bottom < innerHeight && footerTop > 0;
    const offsets = aboutVisible ? roles.map((item) => item.offsetTop) : [];
    roles.forEach((item, i) => {
      const progress = aboutVisible
        ? clamp((1 - (box.bottom + offsets[i]) / innerHeight) * 3.4)
        : Number(footerTop <= 0);
      item.style.setProperty("--arrival", smooth(progress));
    });
    hero.style.setProperty("--away", away);
    stage.style.setProperty("--enter", enter);
    contact.style.setProperty("--arrive", smooth(clamp(end * 1.45)));
  }
  if (!pinned) return;
  const index = Math.round(clamp(-box.top / (last * step)) * last);
  place =
    box.top > 1
      ? null
      : box.bottom >= vh - 1
        ? work
        : footerTop < innerHeight * 0.45
          ? contact
          : about;
  // Scrollbar drags, keyboard navigation and anchor links use the same stops.
  if (immediate || Math.abs(index - target) > 1 || place !== work) {
    if (position !== index || pending || active < 0) settle(index);
  } else transition(index);
}

function layout() {
  const old = pinned;
  const previous = step;
  const resized = width !== innerWidth;
  const restore =
    old && place === work
      ? target
      : !old
        ? cards.findIndex((card) => {
            const box = card.getBoundingClientRect();
            return (
              box.top <= innerHeight * 0.5 && box.bottom > innerHeight * 0.5
            );
          })
        : -1;
  width = innerWidth;
  cancelAnimationFrame(pending);
  pending = 0;
  following = null;
  pinned = !motion.matches;
  work.classList.toggle("pinned", pinned);
  const h = stage.clientHeight;
  if (pinned) {
    // Reserve the tallest caption so artwork never jumps as copy changes.
    const caption = Math.max(
      ...cards.map((c) => c.querySelector(".details").offsetHeight),
    );
    const bottom = parseFloat(getComputedStyle(find(".details")).bottom);
    const bar = find(".chapter").offsetHeight;
    const gap = Math.max(14, h * 0.044);
    work.style.setProperty("--caption", Math.ceil(caption + gap) + "px");
    pinned =
      h - bar - bottom - caption - gap >= 155 &&
      rail.scrollWidth <= rail.clientWidth + 1 &&
      cards.every((card) => card.scrollWidth <= width + 1);
  }
  if (pinned) {
    step = Math.round(h * 0.82);
    work.style.setProperty("--length", step * last + 1 + "px");
    if (restore >= 0 && (!old || resized || Math.abs(step - previous) > 1))
      jump(restore);
  } else {
    work.classList.remove("pinned");
    step = 0;
    cards.forEach((c) => {
      c.inert = false;
      c.classList.remove("behind", "front");
    });
    active = lower = -1;
    if (old && restore >= 0)
      cards[restore].scrollIntoView({ block: "center", behavior: "instant" });
  }
  if (old && resized && (place === about || place === contact)) {
    window.scrollTo({
      top: scrollY + place.getBoundingClientRect().top,
      behavior: "instant",
    });
  }
  update(true);
}
layout();
document.fonts.ready.then(layout);
addEventListener("scroll", () => update(), { passive: true });
addEventListener("pageshow", () => update(true));
addEventListener("resize", () => {
  // A collapsing mobile browser bar can fire resize on every scroll frame.
  if (
    pinned &&
    width === innerWidth &&
    step === Math.round(stage.clientHeight * 0.82)
  )
    return;
  layout();
});
motion.addEventListener("change", layout);
