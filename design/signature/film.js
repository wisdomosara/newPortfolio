import { sculpture } from "./silver.js";
import { gallery } from "./work.js";

const get = (s) => document.querySelector(s);
const screen = get(".screen"),
  canvas = get("canvas"),
  object = get(".object"),
  paper = get(".paper"),
  shadow = get(".shadow");
const header = get("header"),
  home = get(".home img"),
  role = get(".role"),
  foot = get(".foot");
const h1 = get("h1"),
  credit = get(".credit"),
  label = get(".credit span"),
  script = get(".credit em");
const velvet = get(".velvet"),
  ring = get(".velvet img"),
  story = get(".story"),
  print = get(".print img");
const copy = [get(".caption"), get("h2"), get(".excerpt"), get(".view")];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const opening = get(".intro"),
  work = get("#work"),
  reel = get(".reel"),
  contact = get(".signoff");
const book = gallery(visit);
let pinned,
  step,
  end,
  contactTop,
  contactHeight,
  lastPosition = -1,
  midTurn = false;
const pi = Math.PI;
const clamp = (n) => Math.min(1, Math.max(0, n));
const linear = (a, b, x) => clamp((x - a) / (b - a));
function ease(a, b, x) {
  const u = linear(a, b, x);
  return u * u * (3 - 2 * u);
}
function out(a, b, x) {
  return 1 - Math.pow(1 - linear(a, b, x), 4);
}
const fade = (el, o) => (el.style.opacity = o);
const move = (el, t) => (el.style.transform = t);
const active = (el, on) => {
  const inert = !on;
  if (el.inert !== inert) el.inert = inert;
};
const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Lagos",
});
function time() {
  get("time").textContent = clock.format(new Date()) + " WAT";
}
time();
setInterval(time, 15000);
let draw;
function prepare() {
  try {
    draw = sculpture(canvas);
  } catch (err) {
    console.warn("Sculpture unavailable", err);
  }
  object.classList.toggle("fallback", !draw);
}
prepare();
const letters = [".first", ".last"].map((s) => {
  const word = get(s);
  const list = Array.from(word.textContent, (letter) => {
    const el = document.createElement("b");
    el.textContent = letter;
    return el;
  });
  word.replaceChildren(...list);
  return list;
});
let w,
  h,
  ratio,
  distance,
  start,
  elapsed = 0,
  before = 0,
  frame,
  scroll = 0,
  aim = 0,
  mouseX = 0,
  mouseY = 0,
  x = 0,
  y = 0;
let intro = 0,
  dirty = true;
function resize() {
  w = opening.clientWidth;
  h = opening.clientHeight;
  ratio = w / h;
  distance = Math.max(1, work.offsetTop);
  end = reel.offsetHeight - h;
  step = pinned ? (end - distance) / book.last : 1;
  contactTop = get("footer").offsetTop;
  contactHeight = get("footer").offsetHeight;
  sizeCanvas();
  dirty = true;
}
function sizeCanvas() {
  const w = object.clientWidth,
    h = object.clientHeight;
  const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(2400000 / (w * h)));
  if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
  if (canvas.height !== Math.round(h * dpr))
    canvas.height = Math.round(h * dpr);
}
// Adjacent controls use the same continuous path as native scrolling.
// A distant index click still turns directly to the chosen project.
function visit(i) {
  if (i > book.last) {
    const about = get("#about");
    about.scrollIntoView({ behavior: "smooth" });
    about.focus({ preventScroll: true });
    return;
  }
  stopJourney();
  const top = Math.round(distance + i * step);
  if (!midTurn && Math.abs(top - scrollY) <= step + 1) {
    window.scrollTo({ top, behavior: "smooth" });
    return;
  }
  book.choose(i);
  window.scrollTo({ top, behavior: "instant" });
  scroll = aim = scrollY;
  midTurn = true;
  request();
}
// Only explicit keyboard navigation selects an adjacent stop. Wheel and
// touch travel freely through the pinned section, including its edges.
window.addEventListener("keydown", (e) => {
  if (!pinned || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented)
    return;
  const dir = { ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[e.key];
  if (!dir || get("dialog").open || scrollY < distance - 1 || scrollY > end + 1)
    return;
  const target = Math.round((scrollY - distance) / step) + dir;
  if (target < 0 || target > book.last) return;
  e.preventDefault();
  if (!e.repeat) visit(target);
});
// Only an explicit link click plays a timed journey. Native scrolling always
// wins, including an immediate reversal before the camera reaches the O.
let cue;
for (const link of document.querySelectorAll(
  'a[href="#top"],a[href="#work"]',
)) {
  link.addEventListener("click", (e) => {
    if (
      e.defaultPrevented ||
      e.button ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey
    )
      return;
    if (!pinned) {
      if (link.hash === "#work") {
        e.preventDefault();
        work.scrollIntoView({ behavior: "instant" });
        get(".view").focus({ preventScroll: true });
      }
      return;
    }
    const to = link.hash === "#work" ? distance : 0;
    const span = Math.abs(to - scrollY);
    if (span < 1) return;
    e.preventDefault();
    book.cancel();
    if (!to && scrollY > distance + 1) {
      // Avoid flashing through the entire project sequence on a long return.
      window.scrollTo({ top: 0, behavior: "instant" });
      scroll = aim = 0;
      dirty = true;
      request();
      get(".home").focus({ preventScroll: true });
      return;
    }
    window.addEventListener("wheel", interrupt, { passive: false });
    cue = {
      to,
      from: scrollY,
      started: performance.now(),
      duration: (to ? 2400 : 1750) * Math.sqrt(Math.min(1, span / distance)),
      position: scrollY,
    };
    request();
  });
}
function stopJourney() {
  cue = null;
  window.removeEventListener("wheel", interrupt);
}
// During link playback WebKit may discard the first wheel delta when it
// shares a frame with scrollTo. Apply it once and immediately release control.
function interrupt(e) {
  stopJourney();
  if (
    !e.cancelable ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    Math.abs(e.deltaX) > Math.abs(e.deltaY)
  )
    return;
  const units = e.deltaMode === 2 ? h : e.deltaMode === 1 ? 16 : 1;
  e.preventDefault();
  window.scrollBy({ top: e.deltaY * units, behavior: "instant" });
}
for (const input of ["touchstart", "pointerdown", "keydown"]) {
  window.addEventListener(input, stopJourney, { passive: true });
}
function readScroll() {
  if (cue && Math.abs(scrollY - cue.position) > 1) stopJourney();
  if (midTurn && Math.abs(scrollY - aim) > 1) book.cancel();
  aim = Math.max(0, scrollY);
  request();
}
function journey(now) {
  const { started, duration, from, to } = cue;
  const u = clamp((now - started) / duration);
  // Linger at the title just long enough to read it, then pass through.
  const t = to
    ? 0.425 * ease(0, 1, u) +
      0.262 * ease(0, 0.28, u) +
      0.313 * ease(0.52, 0.94, u)
    : ease(0, 1, u);
  const top = Math.round(from + (to - from) * t);
  if (top !== scrollY) window.scrollTo({ top, behavior: "instant" });
  cue.position = scrollY;
  aim = Math.max(0, scrollY);
  if (top === to || u >= 1) {
    stopJourney();
    get(to ? ".view" : ".home").focus({ preventScroll: true });
  }
}
function request() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
}

function typography(p, t) {
  const reducedMotion = reduced.matches;
  const off = ease(0.005, 0.18, p);
  fade(h1, off === 1 || t < 0.38 ? 0 : 1);
  active(h1, off < 0.94);
  const head = out(0.49, 1, t);
  const dip = ease(0.045, 0.17, p) * (1 - ease(0.645, 0.756, p));
  fade(header, head * (1 - dip));
  active(header, dip < 0.9);
  const theme = ease(0.39, 0.58, p);
  const c = Math.round(22 + 228 * theme);
  header.style.color = "rgb(" + c + "," + c + "," + c + ")";
  home.style.filter = "invert(" + (1 - theme) + ")";
  fade(foot, head * (1 - ease(0, 0.095, p)));
  active(foot, p < 0.08);
  fade(role, 1 - off);
  if (!reducedMotion) {
    move(foot, "translateY(" + (1 - head) * 26 + "px)");
    move(header, "translateY(" + (head - 1) * 26 + "px)");
    letters.forEach((word, n) =>
      word.forEach((el, i) => {
        const appear = out(
          0.385 + 0.024 * i + 0.075 * n,
          0.88 + 0.018 * i + 0.044 * n,
          t,
        );
        const order = n ? word.length - 1 - i : i;
        const exit = ease(order * 0.009, 0.18 + order * 0.01, p);
        fade(el, appear * (1 - off));
        const way = n === 0 ? -1 : 1;
        move(
          el,
          "translate3d(" +
            way * (exit * 26) +
            "vw," +
            way * (exit * 37 - 55 * (1 - appear)) +
            "%,0) rotate(" +
            (1 - appear) * way * 12 +
            "deg)",
        );
      }),
    );
  }
  const inTitle = ease(0.276, 0.337, p),
    outTitle = ease(0.42, 0.475, p);
  fade(credit, inTitle * (1 - outTitle));
  move(label, "translateY(" + ((inTitle - 1) * 10 - outTitle * 36) + "%)");
  move(script, "translateY(" + ((1 - inTitle) * 15 + outTitle * 38) + "%)");
  move(
    credit,
    "scale(" + (0.58 + 0.42 * ease(0.24, 0.34, p) + 0.3 * outTitle) + ")",
  );
  if (!pinned) return;
  const end = ease(0.66, 0.79, p);
  fade(story, end);

  copy.forEach((el, i) => {
    const shift = ease(0.665 + 0.034 * i, 0.88 + 0.037 * i, p);
    fade(el, shift);
    move(el, "translateY(" + (1 - shift) * h * 0.09 + "px)");
  });
  const lift = out(0.795, 1, p);
  fade(print, lift);
  move(
    print,
    "translate3d(0," +
      (1 - lift) * 49 +
      "%,0) rotateX(" +
      (1 - lift) * 34 +
      "deg) rotateY(" +
      (1 - lift) * -12 +
      "deg)",
  );
}
function stage(p, t) {
  const dawn = ease(0.09, 0.65, t);
  const crossing = ease(0.454, 0.553, p),
    settle = ease(0.686, 0.988, p);
  paper.style.filter =
    "brightness(" + (0.038 + 0.962 * dawn - 0.92 * ease(0.52, 0.68, p)) + ")";
  fade(velvet, crossing);
  const retreat = 1 - ease(0.49, 0.87, p);
  move(
    ring,
    "translateX(" +
      -retreat * Math.min(34, Math.max(0, (ratio - 0.6) * 34)) +
      "%) scale(" +
      (1 + 0.81 * retreat) +
      ")",
  );
  ring.style.opacity = 1 - settle * 0.45;
  fade(shadow, dawn * (1 - ease(0.03, 0.24, p)));
  fade(object, 1 - ease(0.614, 0.716, p));
}
function camera(p, t) {
  if (p >= 0.716) {
    velvet.style.clipPath = "none";
    return;
  }
  // Frame the complete signature, turn to the final loop, then move
  // through it. The pivot and lens share a timeline with the photo mask.
  const wide = ratio >= 0.8,
    still = reduced.matches;
  const breeze = still ? 0 : Math.sin(elapsed * 0.79);
  const orbit = ease(0, 0.374, p),
    pass = ease(0.075, 0.326, p),
    sink = ease(0.385, 0.711, p);
  const crop = Math.pow(1 - ease(0, 1, t), 2.65);
  const span = Math.max(
    wide ? 66 : 72,
    (wide ? 99 : 77 + 10 * ease(0.6, 0.8, ratio)) / ratio,
  );
  const wave = still ? 0 : Math.sin(elapsed * 0.58 + 0.9);
  const toward = 1 - orbit;
  const travel = span * Math.pow(Math.max(36, 36 / ratio) / span, orbit);
  const zoom = travel * Math.pow(6 / travel, sink);
  const scene = {
    pitch:
      (0.1 + 0.08 * breeze + 0.13 * y) * toward +
      0.83 * crop -
      0.37 * Math.sin(pi * orbit) +
      0.06 * orbit,
    yaw:
      (-0.095 + 0.077 * wave + 0.15 * x) * toward -
      0.59 * crop +
      0.67 * Math.sin(pi * orbit) +
      0.11 * orbit,
    roll:
      ((wide ? 0.34 : 0.44) + 0.035 * breeze) * toward -
      0.85 * crop -
      0.25 * orbit +
      1.19 * sink,
    x: (-0.25 + 1.1 * x) * (1 - pass) + 17.5 * pass - 12 * crop,
    y: (0.3 + 0.51 * breeze + 0.62 * y) * (1 - pass) + 0.7 * pass + 1.6 * crop,
    z: 2 + pass,
    span: zoom * Math.pow(14 / span, crop),
    tint: ease(0.302, 0.52, p),
    reveal: t,
    key: 0.19 * wave + 0.18 * x + 0.87 * crop + 0.45 * orbit - 0.84 * sink,
  };
  move(
    shadow,
    "translate(" +
      (-5 + wave * 1.65 + x * 2) +
      "%," +
      breeze * 9 +
      "%) rotate(-6deg) scale(" +
      (1 + orbit) +
      ")",
  );
  if (draw) {
    velvet.style.clipPath = draw(scene, p > 0.45 && p < 0.695);
  } else {
    velvet.style.clipPath = "none";
    move(
      get(".still"),
      "translate(-50%,-50%) scale(" + (1 + orbit * 0.14 + sink * 2) + ")",
    );
    fade(object, 1 - ease(0.12, 0.26, p));
  }
}

// Use the same mesh, GPU buffers and canvas at the other end of the page.
function signoff(progress) {
  const u = reduced.matches ? 1 : ease(0, 1, progress);
  const span = Math.max(55, (75 * canvas.height) / canvas.width);
  if (draw)
    draw(
      {
        pitch: -0.12 + 0.54 * (1 - u) + 0.09 * y,
        yaw: -0.09 + 0.88 * (1 - u) + 0.13 * x,
        roll: 0.32 - 0.88 * (1 - u),
        x: 0,
        y: 0,
        z: 2,
        span: span * (1 + 0.15 * (1 - u)),
        tint: 0,
        reveal: 1,
        key: 0.16 + x * 0.28 - 1.47 * (1 - u),
      },
      false,
    );
  fade(object, ease(0.14, 0.76, u));
  const invite = get(".invite");
  fade(invite, ease(0, 0.65, u));
  move(invite, "translateY(" + (1 - u) * 16 + "%)");
}

function paint(now) {
  frame = 0;
  const dt = before ? Math.min(0.08, (now - before) / 1000) : 0;
  if (!start) start = now;
  before = now;
  if (reduced.matches) intro = 1;
  const prev = intro;
  intro = Math.max(
    intro,
    clamp((now - start) / 1870),
    aim > 0 ? Math.min(1, intro + dt * 3.6) : 0,
  );
  const prevScroll = scroll;
  if (cue) journey(now);
  // A light amount of damping smooths mouse-wheel ticks. There is no
  // destination beyond the actual scroll offset, even halfway through a wipe.
  const inWork = pinned && scroll >= distance && aim >= distance;
  const delta = inWork ? Math.min(dt, 1 / 30) * 28 : dt * 15;
  scroll += (aim - scroll) * (1 - Math.exp(-delta));
  if (
    Math.abs(aim - scroll) < 0.54 ||
    !pinned ||
    aim > end + 1 ||
    Math.abs(aim - scroll) > step * 1.8
  )
    scroll = aim;
  const p = pinned ? clamp(scroll / distance) : 0;
  const changed = dirty || prevScroll !== scroll || prev !== intro;
  const footerProgress = clamp((aim + h - contactTop) / contactHeight);
  const closing = footerProgress > 0;
  const container = closing ? contact : opening;
  if (object.parentElement !== container) {
    container.append(object);
    sizeCanvas();
    dirty = true;
  }
  if (changed || dirty || midTurn) {
    if (dirty || p !== lastPosition || prev !== intro) {
      typography(p, intro);
      stage(p, intro);
      lastPosition = p;
    }
    if (pinned) {
      const n = Math.min(book.last, Math.max(0, (scroll - distance) / step));
      midTurn = book.position(n, w, h, now, p);
    }
    if (aim >= end - h || dirty || !pinned) book.roles(reduced.matches);
    dirty = false;
  }
  elapsed += dt;
  x += (mouseX - x) * (1 - Math.exp(-dt * 5));
  y += (mouseY - y) * (1 - Math.exp(-dt * 5));
  if (closing) signoff(footerProgress);
  else if (p < 0.716 && aim < h * 1.5) camera(p, intro);
  else if (changed) velvet.style.clipPath = "none";
  const tracking = closing
    ? Math.abs(mouseX - x) + Math.abs(mouseY - y) > 0.001
    : p < 0.615 && aim < h * 1.3;
  if (
    cue ||
    midTurn ||
    aim !== scroll ||
    intro < 1 ||
    (!reduced.matches && tracking && draw)
  )
    request();
}
function reset() {
  stopJourney();
  const previous = pinned;
  const after = aim - end - h;
  const footerOffset = aim - contactTop;
  const atFooter = footerOffset >= -1;
  const max = aim + h >= contactTop + contactHeight - 1;
  const index =
    pinned && aim >= distance - 1 && aim <= end + 1
      ? clamp((aim - distance) / (end - distance)) * book.last
      : -1;
  const stackedIndex =
    previous === false
      ? [...document.querySelectorAll(".story")].findIndex((item) => {
          const r = item.getBoundingClientRect();
          return r.top <= innerHeight * 0.5 && r.bottom >= innerHeight * 0.5;
        })
      : -1;
  pinned = book.fit(!reduced.matches);
  resize();
  if (!pinned) {
    midTurn = false;
    for (const el of copy) el.style.cssText = "";
  }
  if (max || atFooter || after >= -1) {
    window.scrollTo({
      top: max
        ? contactTop + contactHeight - h
        : atFooter
          ? contactTop + footerOffset
          : end + h + after,
      behavior: "instant",
    });
  }
  if (pinned && (index >= 0 || stackedIndex >= 0))
    window.scrollTo({
      top: Math.round(distance + Math.max(index, stackedIndex) * step),
      behavior: "instant",
    });
  if (!pinned && index >= 0)
    document
      .querySelectorAll(".story")
      [Math.round(index)].scrollIntoView({
        block: "center",
        behavior: "instant",
      });
  if (!pinned && location.hash === "#work" && previous === undefined)
    work.scrollIntoView();
  aim = scroll = Math.max(0, scrollY);
  if (aim > 0 || reduced.matches) intro = 1;
  if (reduced.matches) {
    mouseX = mouseY = x = y = 0;
    for (const el of [...letters.flat(), foot, header]) el.style.cssText = "";
  }
  request();
}
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  draw = null;
  object.classList.add("fallback");
  request();
});
canvas.addEventListener("webglcontextrestored", () => {
  prepare();
  reset();
});
window.addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType !== "mouse" || reduced.matches) return;
    mouseX = (e.clientX / w) * 2 - 1;
    mouseY = (e.clientY / h) * 2 - 1;
    if (aim + h > contactTop) request();
  },
  { passive: true },
);
document.documentElement.addEventListener("pointerleave", () => {
  mouseX = mouseY = 0;
  if (aim + h > contactTop) request();
});
window.addEventListener("scroll", readScroll, { passive: true });
// Wake the paused scene on the first input. Keeping a passive listener
// attached also avoids WebKit dropping the first wheel event after playback.
window.addEventListener("wheel", request, { passive: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopJourney();
    cancelAnimationFrame(frame);
    frame = 0;
  } else {
    before = 0;
    request();
  }
});
reduced.addEventListener("change", reset);
window.addEventListener("resize", () => {
  // Mobile browser bars change the visible height during a gesture.
  if (w === screen.clientWidth && matchMedia("(pointer: coarse)").matches) {
    resize();
    readScroll();
  } else reset();
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) reset();
});
document.fonts.ready.then(reset);
reset();
