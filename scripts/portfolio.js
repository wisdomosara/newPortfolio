(() => {
  "use strict";

  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let motionEnabled = !reducedMotion.matches;
  root.classList.add("js-enabled");
  function syncMotionPreference() {
    motionEnabled = !reducedMotion.matches;
    root.classList.toggle("motion-off", !motionEnabled);
    root.classList.toggle("js-motion", motionEnabled);
    if (!motionEnabled)
      document.getAnimations().forEach((animation) => animation.cancel());
  }
  syncMotionPreference();
  reducedMotion.addEventListener("change", syncMotionPreference);

  // Start inside the lower-middle viewport, not at the bottom edge. Re-arm
  // only after an element has left below the screen so returning feels natural.
  const reveals = [...document.querySelectorAll(".reveal")];
  let revealFrame = 0;
  function updateReveals() {
    revealFrame = 0;
    if (root.classList.contains("intro-pending")) return;
    const height = window.innerHeight;
    const atEnd =
      window.scrollY + height >= document.documentElement.scrollHeight - 4;
    const bounds = reveals.map((element) => element.getBoundingClientRect());
    reveals.forEach((element, i) => {
      const rect = bounds[i];
      if (
        !motionEnabled ||
        rect.top <= height * 0.68 ||
        (atEnd && rect.top < height)
      ) {
        element.classList.add("is-visible");
      } else if (rect.top > height + 40) {
        element.classList.remove("is-visible");
      }
    });
  }
  function queueReveals() {
    if (!revealFrame) revealFrame = requestAnimationFrame(updateReveals);
  }
  window.addEventListener("scroll", queueReveals, { passive: true });
  window.addEventListener("resize", queueReveals, { passive: true });
  window.addEventListener("pageshow", queueReveals);
  document.addEventListener("portfolio:intro-ready", queueReveals);
  reducedMotion.addEventListener("change", queueReveals);
  document.addEventListener("focusin", (event) =>
    event.target.closest(".reveal")?.classList.add("is-visible"),
  );
  document.fonts?.ready.then(queueReveals);
  queueReveals();

  // The mobile menu stays out of the keyboard order while closed.
  const menuButton = document.querySelector(".menu-toggle");
  const menu = document.querySelector(".mobile-nav");
  const header = document.querySelector(".site-header");
  // Consume the intro once. Removing nav-active must not replay it on close.
  header.addEventListener("animationend", (event) => {
    if (event.target === header && event.animationName === "hero-content-in")
      header.classList.add("has-entered");
  });
  const main = document.querySelector("main");
  const skipLink = document.querySelector(".skip-link");
  let menuScrollY = 0;
  let menuExitTimer;
  function closeMenu(returnFocus = false) {
    if (!menu.classList.contains("is-open")) return;
    menu.classList.remove("is-open");
    menu.inert = true;
    main.inert = false;
    skipLink.inert = false;
    root.classList.remove("nav-open");
    root.style.removeProperty("--nav-scroll-top");
    const scrollBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, menuScrollY);
    root.style.scrollBehavior = scrollBehavior;
    clearTimeout(menuExitTimer);
    menuExitTimer = setTimeout(() => root.classList.remove("nav-active"),
      reducedMotion.matches ? 0 : 600);
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation");
    if (returnFocus) menuButton.focus();
  }
  menuButton.addEventListener("click", () => {
    if (menu.classList.contains("is-open")) return closeMenu(true);
    clearTimeout(menuExitTimer);
    // Also finish the entrance if the menu is opened before it has completed.
    header.classList.add("has-entered");
    menuScrollY = scrollY;
    root.style.setProperty("--nav-scroll-top", `${-menuScrollY}px`);
    root.classList.add("nav-active", "nav-open");
    main.inert = true;
    skipLink.inert = true;
    menuButton.setAttribute("aria-expanded", "true");
    menuButton.setAttribute("aria-label", "Close navigation");
    menu.classList.add("is-open");
    menu.inert = false;
  });
  header
    .querySelectorAll("a")
    .forEach((link) => link.addEventListener("click", (event) => {
      if (!menu.classList.contains("is-open")) return;
      const hash = link.getAttribute("href");
      const target = hash?.startsWith("#") && document.querySelector(hash);
      if (!target) return closeMenu(true);
      // Closing makes the menu inert; navigate explicitly so Safari does not
      // cancel the link's default action when its ancestor becomes inert.
      event.preventDefault();
      closeMenu();
      if (location.hash !== hash) history.pushState(null, "", hash);
      const directJump = (root.classList.contains("in-passage") || root.dataset.design === "pinned") &&
        Math.abs(target.getBoundingClientRect().top) > innerHeight * 1.35;
      target.scrollIntoView({ behavior: reducedMotion.matches || directJump ? "instant" : "smooth" });
      if (!target.hasAttribute("tabindex")) {
        target.setAttribute("tabindex", "-1");
        target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
      }
      target.focus({ preventScroll: true });
    }));
  document.addEventListener("keydown", (event) => {
    if (!menu.classList.contains("is-open")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
    }
    if (event.key === "Tab") {
      const controls = [...header.querySelectorAll("a, button")]
        .filter((element) => element.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".site-header")) closeMenu();
  });
  document.addEventListener("focusin", (event) => {
    if (!event.target.closest(".site-header")) closeMenu();
  });
  window
    .matchMedia("(min-width: 601px)")
    .addEventListener("change", (event) => {
      if (event.matches) closeMenu();
    });

  document.getElementById("year").textContent = new Date().getFullYear();

  const copyButton = document.querySelector(".copy-email");
  const copyStatus = document.querySelector(".copy-status");
  let copyTimeout;
  copyButton.addEventListener("click", async () => {
    clearTimeout(copyTimeout);
    try {
      await navigator.clipboard.writeText("wisdomosara@gmail.com");
      copyStatus.textContent = "EMAIL COPIED. SAY HELLO!";
    } catch {
      copyStatus.textContent = "SELECT THE EMAIL ADDRESS TO COPY IT.";
    }
    copyTimeout = setTimeout(() => {
      copyStatus.textContent = "";
    }, 4500);
  });

  const projects = {
    ember: {
      title: "EMBER",
      category: "RESTAURANT PLATFORM",
      image: "projects/ember.png",
      alt: "EMBER restaurant homepage with Good Food. Big Mood. and fire-grilled food imagery",
      description:
        "A fire-grill restaurant concept with scroll-driven animation, menu browsing, and an order-to-delivery workflow.",
      technologies: ["Next.js", "React", "TypeScript", "Express", "MongoDB", "GSAP"],
      url: "https://ember-restaurant-iota.vercel.app/",
      note: "Personal project. Public preview is live; ordering and online payments are not enabled yet.",
    },
    fredelle: {
      title: "Fredelle Jewels",
      category: "JEWELRY STOREFRONT",
      image: "projects/fredelle-homepage.webp",
      alt: "Fredelle Jewels storefront with the headline “A little gold. A lot of you.” beside a gold necklace and earrings",
      description:
        "A white-and-gold jewelry storefront with animated collections, product details, and Instagram ordering.",
      technologies: ["Next.js", "React", "TypeScript", "CSS animation"],
      url: "https://fredelle-jewels.vercel.app/",
    },
    procure: {
      title: "Procure",
      category: "PROCUREMENT PLATFORM",
      image: "projects/procure.jpg",
      alt: "Procure homepage with Less chasing, More progress and a purchasing workspace preview",
      description:
        "A procurement platform connecting requests, approvals, orders, and deliveries.",
      technologies: ["Next.js", "React", "TypeScript", "Supabase", "PostgreSQL"],
      url: "https://procure-platform-nine.vercel.app/",
      note: "Personal project. Public preview is live; company accounts are not enabled yet.",
    },
    haven: {
      title: "Properties Haven",
      category: "PROPERTY PLATFORM",
      image: "projects/properties-haven.jpg",
      alt: "Properties Haven hero with a Nigerian property search over a waterfront skyline",
      description:
        "Property discovery across Nigeria, with natural-language search.",
      technologies: ["Next.js", "Tailwind CSS", "Express", "MongoDB", "PostHog", "AI automations"],
      url: "https://www.propertieshaven.com/",
      appStore: "https://apps.apple.com/app/id6826087133",
      googlePlay: "https://play.google.com/store/apps/details?id=com.haven.marketplace",
    },
    parallel: {
      title: "Parallel",
      category: "CAREERS PLATFORM",
      image: "projects/parallel.jpg",
      alt: "Parallel hero with Find your life’s work and job search",
      description: "Helping people find work that fits.",
      technologies: ["Next.js", "Tailwind CSS", "LoopBack.js", "Node.js", "AI automations"],
      url: "https://www.useparallel.com/",
    },
    worlds: {
      title: "Worlds",
      category: "MOBILE APP + WEBSITE",
      image: "projects/worlds.jpg",
      alt: "Worlds hero with microdose humanity and early-access signup",
      description: "An iOS and Android mobile app with real-time calling, built with React Native, Express and MongoDB. The companion website is built with Next.js.",
      technologies: ["React Native", "Express", "MongoDB", "Real-time calls", "Next.js (website)"],
      url: "https://wrlds.co/",
      appStore: "https://apps.apple.com/app/id6761148487",
      googlePlay: "https://play.google.com/store/apps/details?id=com.worldsapp.worlds",
    },
    growlarge: {
      title: "GrowLarge Digital",
      category: "DIGITAL AGENCY",
      image: "projects/growlarge-digital.jpg",
      alt: "GrowLarge Digital agency hero over an elephant landscape",
      description: "A digital agency spanning brand, web, and marketing.",
      technologies: [],
      url: "https://www.growlargedigital.com/",
    },
    portfolio: {
      title: "Wisdom Osara",
      category: "PERSONAL PORTFOLIO",
      image: "projects/wisdom-osara.jpg?v=full-hero-2",
      alt: "The new Wisdom Osara portfolio hero with his name and full stack developer headline",
      description:
        "My portfolio, built around clean design and considered motion.",
      technologies: ["HTML", "CSS", "JavaScript"],
      url: "https://wisdomosara.com/",
      note: "Preview of the new portfolio redesign.",
    },
  };

  const dialog = document.querySelector(".project-dialog");
  if (typeof dialog.showModal === "function") {
    const dialogScroll = dialog.querySelector(".dialog-scroll");
    let opener;
    let pressedBackdrop = false;

    function finishClose() {
      dialog.close();
      // The queued close event can arrive after the next Tab in Passage.
      if (root.classList.contains("in-passage")) restoreProjectFocus();
    }

    function dismissProject() {
      if (!dialog.classList.contains("is-visible")) return;
      dialog.classList.remove("is-visible");
      const transitions = motionEnabled ? dialog.getAnimations() : [];
      if (!transitions.length) {
        finishClose();
        return;
      }
      // Keep the native focus trap and scroll lock in place during the exit.
      Promise.allSettled(transitions.map((transition) => transition.finished))
        .then(finishClose);
    }

    function isBackdrop(event) {
      if (event.target !== dialog) return false;
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      return event.clientX < left || event.clientX > right ||
        event.clientY < top || event.clientY > bottom;
    }

    document.querySelectorAll("[data-project]").forEach((link) => {
      const card = link.closest(".project-card");
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", (event) => {
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        )
          return;
        const project = projects[link.dataset.project];
        if (!project) return;
        event.preventDefault();
        if (dialog.open) return;
        opener = link;
        pressedBackdrop = false;
        document.getElementById("dialog-title").textContent = project.title;
        document.getElementById("dialog-category").textContent =
          project.category;
        document.getElementById("dialog-description").textContent =
          project.description;
        const screenshot = document.createElement("img");
        screenshot.id = "dialog-image";
        screenshot.src = "./assets/images/" + project.image;
        screenshot.alt = project.alt;
        document.getElementById("dialog-image").replaceWith(screenshot);
        dialog.style.setProperty(
          "--project-tone",
          card.style.getPropertyValue("--project-tone"),
        );
        document.getElementById("dialog-link").href = project.url;
        for (const [id, url] of [
          ["dialog-app-store", project.appStore],
          ["dialog-google-play", project.googlePlay],
        ]) {
          const storeLink = document.getElementById(id);
          storeLink.hidden = !url;
          if (url) storeLink.href = url;
          else storeLink.removeAttribute("href");
        }
        const tags = document.getElementById("dialog-tech");
        tags.hidden = project.technologies.length === 0;
        const note = document.getElementById("dialog-note");
        note.textContent = project.note || "";
        note.hidden = !project.note;
        tags.replaceChildren(
          ...project.technologies.map((technology) => {
            const tag = document.createElement("li");
            tag.textContent = technology;
            return tag;
          }),
        );
        root.style.setProperty(
          "--modal-scrollbar-width",
          `${window.innerWidth - root.clientWidth}px`,
        );
        // Stop any anchor or focus scroll already moving the page behind the dialog.
        window.scrollTo({ top: window.scrollY, behavior: "instant" });
        root.classList.add("modal-open");
        dialog.showModal();
        dialogScroll.scrollTop = 0;
        if (motionEnabled) {
          // Use the activation point for both the entrance and the return to the card.
          const bounds = dialog.getBoundingClientRect();
          const trigger = link.querySelector(".project-view").getBoundingClientRect();
          const x = event.detail ? event.clientX : trigger.left + trigger.width / 2;
          const y = event.detail ? event.clientY : trigger.top + trigger.height / 2;
          const percent = (offset, size) => Math.max(0, Math.min(100, 100 * offset / size));
          dialog.style.transformOrigin =
            `${percent(x - bounds.left, bounds.width)}% ${percent(y - bounds.top, bounds.height)}%`;
        }
        dialog.classList.add("is-visible");
      });
    });
    dialog.querySelector(".dialog-close").addEventListener("click", dismissProject);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      dismissProject();
    });
    dialog.addEventListener("pointerdown", (event) => {
      pressedBackdrop = isBackdrop(event);
    });
    dialog.addEventListener("click", (event) => {
      if (pressedBackdrop && isBackdrop(event)) dismissProject();
      pressedBackdrop = false;
    });
    function restoreProjectFocus() {
      if (dialog.open || !opener) return;
      opener?.focus({ preventScroll: true });
      opener = undefined;
      root.classList.remove("modal-open");
      root.style.removeProperty("--modal-scrollbar-width");
    }
    dialog.addEventListener("close", restoreProjectFocus);
  }
})();
