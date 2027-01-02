import { projects } from "../field/projects.js";

const get = (s) => document.querySelector(s);
const reel = get(".reel");
const rail = get(".rail");
const next = get(".next");
const seam = get(".seam path");
const tray = get("dialog");
const sheets = [...document.querySelectorAll(".story")];
const clamp = (x) => Math.max(0, Math.min(x, 1));
function ease(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// Keep the approved destinations, descriptions and technology lists in one place.
function inspect(p, trigger) {
  get("#project-name").textContent = p.title;
  get(".sheet .caption").textContent = p.category;
  get(".summary").textContent = p.description;
  get(".note").textContent = p.note || "";
  get(".tools").textContent = p.technologies.join("   /   ");
  get(".preview").src = "../../assets/images/" + p.image;
  get(".preview").alt = p.alt;
  const links = get(".links");
  links.replaceChildren();
  for (const [label, url] of [
    ["Visit website", p.url],
    ["App Store", p.appStore],
    ["Google Play", p.googlePlay],
  ]) {
    if (!url) continue;
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.append(label, get(".resume svg").cloneNode(true));
    links.append(a);
  }
  trigger.focus({ preventScroll: true });
  tray.showModal();
  tray.scrollTop = 0;
}
get(".close").onclick = () => tray.close();
tray.onclick = (e) => {
  if (e.target === tray) tray.close();
};

let timeout;
get(".copy").onclick = async () => {
  const status = get(".address span");
  try {
    await navigator.clipboard.writeText(get(".address a").textContent);
    status.textContent = "Copied";
  } catch {
    status.textContent = "Select the address to copy";
  }
  clearTimeout(timeout);
  timeout = setTimeout(() => (status.textContent = ""), 2200);
};

const scenes = sheets.map((element, i) => {
  const id = element.dataset.project;
  const project = projects[id];
  const number = document.createElement("button");
  number.type = "button";
  number.setAttribute("aria-label", "Show " + project.title);
  number.textContent = String(i + 1).padStart(2, "0");
  get(".numbers").append(number);
  const link = element.querySelector(".view");
  const view = document.createElement("button");
  view.className = "view";
  view.setAttribute("aria-label", link.getAttribute("aria-label"));
  view.setAttribute("aria-haspopup", "dialog");
  view.append(...link.childNodes);
  link.replaceWith(view);
  const print = element.querySelector(".print");
  // The screenshot and its text action are a single tab stop.
  const image = document.createElement("button");
  image.className = "print";
  image.tabIndex = -1;
  image.setAttribute("aria-label", "View " + project.title + " project");
  image.setAttribute("aria-haspopup", "dialog");
  image.append(...print.childNodes);
  print.replaceWith(image);
  image.onclick = view.onclick = () => inspect(project, view);
  return {
    id,
    element,
    number,
    view,
    image,
    details: element.querySelector(".details"),
    backdrop: element.querySelector(".backdrop img"),
    shots: [...image.children],
  };
});
const last = scenes.length - 1;
reel.style.setProperty("--count", last);
let selected = -1;
let shown = [];
function show(list, index) {
  if (shown.length !== list.length || shown.some((i, k) => list[k] !== i)) {
    for (const i of shown) {
      if (list.includes(i)) continue;
      const scene = scenes[i];
      scene.element.classList.remove("on");
      scene.element.style.clipPath = "";
      scene.element.style.zIndex = "";
      // Release the large transformed layers once they leave the screen.
      for (const layer of [
        scene.image,
        scene.details,
        scene.backdrop,
        ...scene.shots,
      ]) {
        if (layer) layer.style.transform = "";
      }
    }
    for (const i of list) scenes[i].element.classList.add("on");
    shown = list;
  }
  if (selected === index) return;
  const retainFocus = scenes[selected]?.element.contains(
    document.activeElement,
  );
  selected = index;
  scenes.forEach(({ element, number }, i) => {
    element.inert = i !== index;
    if (i === index) number.setAttribute("aria-current", "true");
    else number.removeAttribute("aria-current");
    if (Math.abs(i - index) <= 1)
      element
        .querySelectorAll('img[loading="lazy"]')
        .forEach((img) => (img.loading = "eager"));
  });
  const label = index === last ? "Current roles" : "Next project";
  next.querySelector("span").textContent = label;
  next.setAttribute("aria-label", label);
  if (retainFocus) scenes[index]?.view.focus({ preventScroll: true });
}

// The same Bézier edge clips the incoming scene and shapes its thin silver rim.
// Each cut has a different leading shoulder and a taper at both ends.
const curves = [
  null,
  [0.08, -0.48, -0.08, 0.12],
  [-0.08, 0.15, -0.65, 0.07],
  [0.16, -0.24, -0.38, -0.06],
  [-0.12, -0.48, 0.19, 0.15],
  [0.12, 0.13, -0.46, -0.14],
  [-0.04, -0.58, 0.15, 0.16],
];
function cut(scene, t, w, h) {
  const [a, b, c, d] = curves[scenes.indexOf(scene)] || curves[1];
  const y = (1.05 - t * 1.1) * h,
    swell = Math.sin(Math.PI * t) * Math.min(h, w);
  const left = y + a * swell,
    near = y + b * swell,
    far = y + c * swell,
    right = y + d * swell;
  const edge = `M-1 ${left} C${w * 0.28} ${near} ${w * 0.62} ${far} ${w + 1} ${right}`;
  const gleam = swell * 0.032;
  seam.setAttribute(
    "d",
    edge +
      ` C${w * 0.62} ${far - gleam} ${w * 0.28} ${near - gleam * 0.21} -1 ${left}Z`,
  );
  scene.element.style.clipPath = `path("${edge} V${h + 1} H-1 Z")`;
}

// A negative position is an entrance, positive an exit. The product and its
// setting move at different depths, and the three Haven screens land in turn.
function pose(scene, position) {
  const { id, details, image, shots, backdrop } = scene;
  const enter = position < 0;
  const d = Math.abs(position);
  const side = ["worlds", "ember", "parallel"].includes(id) ? -1 : 1;
  if (backdrop) {
    backdrop.style.opacity = 0.62 + 0.34 * d;
    backdrop.style.transform = `scale(${1 + 0.26 * d}) translateX(${side * position * 6}%)`;
  }
  const pull = enter ? ease(0, 0.78, d) : ease(0.03, 0.7, d);
  details.style.transform = `translate3d(${side * pull * 4}%,${(enter ? 1 : -1) * pull * 18}%,0)`;
  details.style.opacity = 1 - ease(0.16, 0.49, d);
  const lift = enter ? ease(0, 0.7, d) : ease(0, 0.63, d);
  const direction = enter ? 1 : -1;
  // A scrub can pause on the seam. Let the next image emerge before the
  // previous one disappears, keeping the text fades separate.
  image.style.opacity = 1 - ease(0.27, enter ? 0.88 : 0.5, d);
  if (id === "haven") {
    shots.forEach((shot, i) => {
      const x = ease(0, 0.69 - i * 0.105, d);
      shot.style.transform = `translate3d(${(i - 1) * x * -83}%,${direction * x * 22}%,0) rotate(${(i - 1) * x * 22}deg)`;
    });
  } else {
    const tilt =
      id === "worlds" ? -16 : id === "ember" ? 11 : id === "parallel" ? -8 : 0;
    const yaw = id === "procure" ? 38 : side * 17;
    image.style.transform = `translate3d(${side * lift * 12}%,${direction * lift * 23}%,0) rotateZ(${tilt * lift}deg) rotateX(${lift * direction * 19}deg) rotateY(${lift * yaw}deg) scale(${1 - lift * 0.24})`;
  }
}
function spread(from, to, t, w, h) {
  const a = scenes[from],
    b = scenes[to];
  if (t <= 0 || t >= 1) {
    const i = t >= 1 ? to : from;
    const at = scenes[i];
    show([i], i);
    at.element.style.clipPath = "none";
    at.element.style.zIndex = "";
    seam.removeAttribute("d");
    pose(at, 0);
    return;
  }
  show([from, to], t < 0.5 ? from : to);
  a.element.style.clipPath = "none";
  a.element.style.zIndex = "6";
  b.element.style.zIndex = "7";
  cut(b, t, w, h);
  pose(a, t);
  pose(b, t - 1);
}
let jump = null;
const turnDuration = 780;
const rows = [...document.querySelectorAll(".roles-heading,.job")];
export function gallery(visit) {
  scenes.forEach(({ number }, i) => (number.onclick = () => visit(i)));
  next.onclick = () => visit(selected + 1);
  return {
    last,
    fit(enabled) {
      jump = null;
      reel.classList.toggle("pinned", enabled);
      const h = get(".intro").clientHeight;
      if (enabled) {
        const bar = get("header").offsetTop + get("header").offsetHeight;
        const portrait = innerWidth <= h;
        const gap = parseFloat(getComputedStyle(sheets[0]).rowGap) || 0;
        enabled = scenes.every(({ details, image }) => {
          const body = portrait
            ? details.offsetHeight + image.offsetHeight + gap
            : Math.max(details.offsetHeight, image.offsetHeight);
          return (
            body <= h - 2 * (bar + 12) &&
            details.scrollWidth <= details.offsetWidth + 3
          );
        });
        reel.classList.toggle("pinned", enabled);
      }
      if (!enabled) {
        for (const { element, details, image, shots, backdrop } of scenes) {
          element.inert = false;
          element.classList.remove("on");
          for (const item of [element, details, image, ...shots, backdrop])
            if (item) item.style.cssText = "";
        }
        selected = -1;
        shown = [];
      }
      return enabled;
    },
    choose(i) {
      const now = performance.now();
      if (jump?.to === i) return;
      if (jump?.from === i) {
        // Reverse the same curve at the current frame.
        jump = {
          from: jump.to,
          to: i,
          start: now - Math.max(0, turnDuration - (now - jump.start)),
        };
        return;
      }
      jump =
        selected !== i && selected >= 0
          ? { from: selected, to: i, start: now }
          : null;
    },
    cancel() {
      jump = null;
    },
    position(n, w, h, now, progress) {
      const open = progress > 0.88;
      rail.inert = !open;
      rail.style.opacity = ease(0.79, 0.98, progress);
      if (progress < 1) {
        jump = null;
        if (shown.length !== 1 || shown[0] !== 0) spread(0, 1, 0, w, h);
        show([0], open ? 0 : -1);
        return false;
      }
      if (jump) {
        const { from, to, start } = jump;
        const t = ease(0, turnDuration, now - start);
        if (t >= 1) jump = null;
        spread(
          Math.min(from, to),
          Math.max(from, to),
          from < to ? t : 1 - t,
          w,
          h,
        );
      } else {
        const from = Math.min(Math.floor(n), last - 1);
        spread(from, from + 1, ease(0.04, 0.96, n - from), w, h);
      }
      return !!jump;
    },
    roles(reduced) {
      const offsets = rows.map((row) => row.getBoundingClientRect().top);
      rows.forEach((row, i) => {
        const a = reduced ? 1 : ease(0.995, 0.64, offsets[i] / innerHeight);
        row.style.setProperty("--arrive", a);
      });
    },
  };
}
