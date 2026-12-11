const menuToggle = document.querySelector(".menu-toggle");
const siteNav = document.querySelector(".site-nav");

if (menuToggle && siteNav) {
  menuToggle.addEventListener("click", () => {
    const isOpen = siteNav.classList.toggle("is-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Cerrar menú" : "Abrir menú");
  });

  siteNav.addEventListener("click", (event) => {
    if (event.target instanceof HTMLAnchorElement) {
      siteNav.classList.remove("is-open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Abrir menú");
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && siteNav.classList.contains("is-open")) {
      siteNav.classList.remove("is-open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Abrir menú");
      menuToggle.focus();
    }
  });

  const normalizePage = (value) => {
    const pathname = new URL(value, window.location.origin).pathname;
    return pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "").replace(/\/$/, "") || "/";
  };
  const currentPage = normalizePage(window.location.href);
  siteNav.querySelectorAll("a").forEach((link) => {
    const linkPage = normalizePage(link.getAttribute("href"));
    if (linkPage === currentPage) {
      link.classList.add("is-active");
      link.setAttribute("aria-current", "page");
    }
  });
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Start the film when it is visible, so it does not finish above the visitor's scroll position.
document.querySelectorAll("video[data-autoplay-on-view]").forEach((video) => {
  if (reducedMotion.matches) return;
  const startVideo = () => {
    video.muted = true;
    reducedMotion.addEventListener("change", () => {
      if (reducedMotion.matches) video.pause();
    }, { once: true });
    // Keep native controls available if the browser declines automatic playback.
    video.play().catch(() => {});
  };
  if (!("IntersectionObserver" in window)) {
    startVideo();
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    // Never override playback or a pause already chosen by the visitor.
    if (!reducedMotion.matches && video.paused && video.currentTime === 0) startVideo();
  }, { threshold: 0 });
  observer.observe(video);
});

// Use the measured sticky height: on mobile, 100svh and innerHeight can differ.
const cover = document.querySelector("[data-cover]");
const story = document.querySelector("[data-film]");
const chapters = Array.from(document.querySelectorAll(".film-chapter"));
const header = document.querySelector(".video-header");
const compact = window.matchMedia("(max-width: 719px)");
const shortScreen = window.matchMedia("(max-height: 520px)");
const clamp = (x) => Math.min(1, Math.max(0, x));
const smoothStep = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));

function pinnedProgress(section) {
  const rect = section.getBoundingClientRect();
  const travel = rect.height - section.firstElementChild.offsetHeight;
  return travel > 0 ? clamp(-rect.top / travel) : 0;
}

// Each photo has 12% of extra height above and below its frame.
// Measure the stationary parent, never a layer that is moving inside it.
const layers = Array.from(document.querySelectorAll("[data-parallax], [data-inner-shift], [data-inner-float]"), (element) => {
  const floating = element.hasAttribute("data-inner-float");
  return {
    element,
    frame: element.parentElement,
    speed: Number(element.dataset.innerShift ?? element.dataset.innerFloat ?? element.dataset.parallax),
    property: floating ? "--inner-float" : "--inner-y",
    floating,
    visible: true,
  };
});

let frameId = 0;
let currentChapter = -1;
function renderMotion() {
  frameId = 0;
  if (document.hidden) return;
  const height = window.innerHeight;
  const enabled = !reducedMotion.matches;
  const pinned = enabled && !shortScreen.matches;
  const coverProgress = cover && pinned ? pinnedProgress(cover.parentElement) : 0;
  const filmProgress = story && pinned ? pinnedProgress(story) : 0;
  const measurements = [];
  if (enabled) {
    for (const layer of layers) {
      if (!layer.visible || layer.element.closest(".carousel-slide:not(.is-active)")) continue;
      const rect = layer.frame.getBoundingClientRect();
      if (rect.height === 0) continue;
      const distance = (height - 2 * rect.top - rect.height) / (height + rect.height);
      const max = layer.floating ? 48 : rect.height * 0.115;
      const speed = Math.max(-max, Math.min(max, layer.speed)) * (compact.matches ? 0.72 : 1);
      measurements.push([layer, speed * Math.max(-1, Math.min(1, distance))]);
    }
  }

  header?.classList.toggle("is-scrolled", window.scrollY > 40);
  if (!enabled) return;
  for (const [layer, y] of measurements) {
    layer.element.style.setProperty(layer.property, y.toFixed(2) + "px");
  }
  if (cover) cover.style.setProperty("--cover-progress", coverProgress.toFixed(4));
  if (!story || !pinned) return;

  // One continuous reveal per chapter. The matte slides up as the photo drifts down inside it.
  const cursor = filmProgress * (chapters.length - 1);
  const active = Math.round(cursor);
  story.style.setProperty("--film-p", filmProgress.toFixed(4));
  chapters.forEach((chapter, i) => {
    const enter = i === 0 ? 1 : smoothStep((cursor - i + 0.78) / 0.56);
    const leave = i === chapters.length - 1 ? 0 : smoothStep((cursor - i - 0.22) / 0.56);
    chapter.style.setProperty("--entry", enter.toFixed(4));
    chapter.style.setProperty("--exit", leave.toFixed(4));
    if (active !== currentChapter) chapter.inert = active !== i;
  });
  if (active !== currentChapter) {
    story.querySelector(".film-progress span").textContent = String(active + 1).padStart(2, "0");
    currentChapter = active;
  }
}

function scheduleMotion() {
  if (!frameId && !document.hidden && (header || !reducedMotion.matches)) {
    frameId = requestAnimationFrame(renderMotion);
  }
}

if ("IntersectionObserver" in window && layers.length) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      for (const layer of layers) {
        if (layer.frame === entry.target) layer.visible = entry.isIntersecting;
      }
    }
    scheduleMotion();
  }, { rootMargin: "120px" });
  layers.forEach(({ frame }) => observer.observe(frame));
}

function syncMotion() {
  const pin = !reducedMotion.matches && !shortScreen.matches;
  cover?.parentElement.classList.toggle("cover-ready", pin);
  story?.classList.toggle("film-ready", pin);
  if (!pin) {
    cover?.style.removeProperty("--cover-progress");
    chapters.forEach((chapter) => { chapter.inert = false; });
    currentChapter = -1;
  }
  if (reducedMotion.matches) {
    document.querySelectorAll(".will-reveal").forEach((el) => el.classList.remove("will-reveal"));
    layers.forEach(({ element, property }) => element.style.removeProperty(property));
  }
  scheduleMotion();
}
window.addEventListener("scroll", scheduleMotion, { passive: true });
window.addEventListener("resize", scheduleMotion);
window.addEventListener("pageshow", scheduleMotion);
document.addEventListener("visibilitychange", () => {
  cancelAnimationFrame(frameId);
  frameId = 0;
  scheduleMotion();
});
reducedMotion.addEventListener("change", syncMotion);
shortScreen.addEventListener("change", syncMotion);
syncMotion();

// Content remains visible without JavaScript or IntersectionObserver support.
const revealElements = document.querySelectorAll("[data-reveal]");
if ("IntersectionObserver" in window && !reducedMotion.matches) {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-revealed");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });
  revealElements.forEach((element) => {
    element.classList.add("will-reveal");
    revealObserver.observe(element);
  });
}

if (cover) {
  const slides = Array.from(cover.querySelectorAll("[data-cover-slide]"));
  const pauseButton = cover.querySelector("[data-cover-pause]");
  let activeIndex = 0;
  let timerId = 0;
  let userPaused = false;
  let inView = true;
  const show = (index) => {
    activeIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.classList.toggle("is-active", i === activeIndex);
      slide.setAttribute("aria-hidden", String(i !== activeIndex));
    });
    cover.querySelector("[data-cover-number]").textContent = `${String(activeIndex + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
    cover.querySelector("[data-cover-caption]").textContent = slides[activeIndex].dataset.caption;
  };
  const syncPlayback = () => {
    clearInterval(timerId);
    const paused = userPaused || reducedMotion.matches;
    pauseButton.setAttribute("aria-pressed", String(paused));
    pauseButton.setAttribute("aria-label", paused ? "Reanudar presentación de portada" : "Pausar presentación de portada");
    pauseButton.textContent = reducedMotion.matches ? "Manual" : userPaused ? "Reanudar" : "Pausar";
    pauseButton.disabled = reducedMotion.matches;
    cover.querySelector(".cover-caption").setAttribute("aria-live", paused ? "polite" : "off");
    if (!paused && inView && !document.hidden) {
      timerId = window.setInterval(() => show(activeIndex + 1), 6500);
    }
  };
  cover.querySelector("[data-cover-prev]").addEventListener("click", () => manualStep(-1));
  cover.querySelector("[data-cover-next]").addEventListener("click", () => manualStep(+1));
  pauseButton.addEventListener("click", () => { userPaused = !userPaused; syncPlayback(); });
  cover.addEventListener("focusin", (event) => {
    if (event.target !== pauseButton && event.target.matches(":focus-visible")) {
      userPaused = true;
      syncPlayback();
    }
  });
  const manualStep = (direction) => {
    userPaused = true;
    show(activeIndex + direction);
    syncPlayback();
  };
  cover.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    manualStep(event.key === "ArrowRight" ? 1 : -1);
  });
  let origin;
  cover.addEventListener("touchstart", (event) => {
    origin = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  cover.addEventListener("touchend", (event) => {
    if (!origin || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - origin.clientX;
    const dy = event.changedTouches[0].clientY - origin.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.6)) manualStep(dx < 0 ? 1 : -1);
    origin = null;
  }, { passive: true });
  document.addEventListener("visibilitychange", syncPlayback);
  reducedMotion.addEventListener("change", syncPlayback);
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; syncPlayback(); });
    observer.observe(cover);
  }
  show(0);
  syncPlayback();
}

document.querySelectorAll("[data-carousel]").forEach((carousel) => {
  const slides = Array.from(carousel.querySelectorAll(".carousel-slide"));
  const prev = carousel.querySelector("[data-carousel-prev]");
  const next = carousel.querySelector("[data-carousel-next]");
  const dotsWrap = carousel.querySelector(".carousel-dots");
  let activeIndex = 0;
  let autoplayId;
  let touchStartX = 0;
  let userPaused = false;
  const playback = document.createElement("button");
  playback.type = "button";
  playback.className = "carousel-playback";
  carousel.querySelector(".carousel-controls")?.append(playback);
  const updatePlayback = () => {
    playback.textContent = reducedMotion.matches ? "Manual" : userPaused ? "Reanudar" : "Pausar";
    playback.setAttribute("aria-label", userPaused ? "Reanudar carrusel" : "Pausar carrusel");
    playback.setAttribute("aria-pressed", String(userPaused || reducedMotion.matches));
    playback.disabled = reducedMotion.matches;
  };

  const setActive = (index) => {
    activeIndex = (index + slides.length) % slides.length;

    slides.forEach((slide, slideIndex) => {
      slide.classList.toggle("is-active", slideIndex === activeIndex);
      slide.inert = slideIndex !== activeIndex;
      slide.setAttribute("aria-hidden", String(slideIndex !== activeIndex));
    });

    scheduleMotion();
    dotsWrap?.querySelectorAll("button").forEach((dot, dotIndex) => {
      dot.classList.toggle("is-active", dotIndex === activeIndex);
      dot.setAttribute("aria-current", dotIndex === activeIndex ? "true" : "false");
    });
  };

  const pauseAutoplay = () => {
    userPaused = true;
    updatePlayback();
    if (autoplayId) {
      window.clearInterval(autoplayId);
    }
  };

  slides.forEach((_, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", `Ver imagen ${index + 1}`);
    dot.addEventListener("click", () => {
      pauseAutoplay();
      setActive(index);
    });
    dotsWrap?.append(dot);
  });

  prev?.addEventListener("click", () => {
    pauseAutoplay();
    setActive(activeIndex - 1);
  });

  next?.addEventListener("click", () => {
    pauseAutoplay();
    setActive(activeIndex + 1);
  });

  carousel.addEventListener("touchstart", (event) => {
    touchStartX = event.changedTouches[0].clientX;
  });

  carousel.addEventListener("touchend", (event) => {
    const deltaX = event.changedTouches[0].clientX - touchStartX;

    if (Math.abs(deltaX) > 42) {
      pauseAutoplay();
      setActive(activeIndex + (deltaX < 0 ? 1 : -1));
    }
  });

  setActive(0);

  const syncAutoplay = () => {
    window.clearInterval(autoplayId);
    updatePlayback();
    if (!reducedMotion.matches && !document.hidden && !userPaused && slides.length > 1) autoplayId = window.setInterval(() => setActive(activeIndex + 1), 5200);
  };
  playback.addEventListener("click", () => { userPaused = !userPaused; syncAutoplay(); });
  carousel.addEventListener("focusin", (event) => { if (event.target !== playback) pauseAutoplay(); });
  reducedMotion.addEventListener("change", syncAutoplay);
  document.addEventListener("visibilitychange", syncAutoplay);
  syncAutoplay();
});

// WhatsApp stays a native link. The existing pixel owns loading, consent and PageView.
(() => {
  const maxAge = 180 * 24 * 60 * 60 * 1000;
  let lastContact = -Infinity;

  document.addEventListener("click", (event) => {
    if (!event.isTrusted || event.defaultPrevented || event.button !== 0) return;
    const link = event.target.closest("a[href]");
    if (!link || link.protocol !== "https:" || !["wa.me", "api.whatsapp.com"].includes(link.hostname)) return;
    if (typeof window.fbq !== "function" || !window.onicMarketingConsent) return;

    try {
      // Read again at click time, including after a revocation in another tab.
      const saved = JSON.parse(localStorage.getItem("onic-marketing-consent-v1"));
      if (saved?.accepted !== true || !Number.isFinite(saved.time)) return;
      const age = Date.now() - saved.time;
      if (age < 0 || age >= maxAge) return;

      const now = performance.now();
      if (now - lastContact < 800) return;
      lastContact = now;
      // Never pass the telephone number, message, URL or other parameters.
      window.fbq("track", "Contact");
    } catch {
      // Storage and tracking may be blocked. Never delay or cancel navigation.
    }
  }, { passive: true });
})();

// Keep the original consent panel and its controls in the document flow.
// The deferred consent script has created the panel by DOMContentLoaded.
document.addEventListener("DOMContentLoaded", () => {
  const panel = document.querySelector("#onic-cookie-panel");
  const settings = document.querySelector(".onic-cookie-settings");
  const hero = document.querySelector(".cover-sticky, .inner-hero-copy, .hero-content, .focus-copy");
  if (!panel || !settings || !hero) return;

  hero.insertBefore(panel, hero.querySelector(".cover-bottom"));
  // Move the same panel next to the footer before the existing handler focuses it.
  settings.addEventListener("click", () => {
    settings.after(panel);
    requestAnimationFrame(() => {
      if (!panel.hidden) panel.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
  }, { capture: true });
});
