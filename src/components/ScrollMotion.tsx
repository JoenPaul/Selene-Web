import { useEffect, useRef } from "react";

export function ScrollMotion() {
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const meter = bar.current;
    if (!meter) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");

    const reveals = document.querySelectorAll<HTMLElement>("[data-reveal]");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.remove("is-waiting");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0, rootMargin: "0px 0px -4% 0px" },
    );

    const revealAll = () => {
      observer.disconnect();
      reveals.forEach((el) => el.classList.remove("is-waiting"));
    };

    if (!reduced.matches) {
      reveals.forEach((el) => {
        if (el.getBoundingClientRect().top < innerHeight * 0.94) return;
        el.classList.add("is-waiting");
        observer.observe(el);
      });
    }

    const onFocus = (event: FocusEvent) => {
      if (event.target instanceof Element) {
        event.target.closest(".is-waiting")?.classList.remove("is-waiting");
      }
    };

    const links = Array.from(
      document.querySelectorAll<HTMLAnchorElement>(".nav-rail a[href^='#']"),
      (link) => ({ link, target: document.querySelector(link.hash) }),
    ).filter((item): item is { link: HTMLAnchorElement; target: Element } =>
      Boolean(item.target),
    );

    let activeLink: HTMLAnchorElement | undefined;
    let raf = 0;

    const update = () => {
      raf = 0;
      const range = document.documentElement.scrollHeight - innerHeight;
      const progress =
        range <= 0
          ? 0
          : Math.max(
              0,
              Math.min(1, (scrollY + 1 >= range ? range : scrollY) / range),
            );
      meter.style.transform = `scaleX(${progress})`;
      meter.setAttribute("aria-valuenow", String(Math.round(progress * 100)));

      if (!links.length) return;
      const threshold = Math.max(120, Math.min(240, innerHeight * 0.25));
      let next = links[0].link;
      for (const { link, target } of links) {
        if (progress === 1 || target.getBoundingClientRect().top <= threshold) {
          next = link;
        }
      }
      if (activeLink !== next) {
        activeLink?.removeAttribute("aria-current");
        next.setAttribute("aria-current", "location");
        activeLink = next;
      }
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    const ro = new ResizeObserver(schedule);
    ro.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("focusin", onFocus);
    reduced.addEventListener("change", revealAll);
    update();

    return () => {
      revealAll();
      ro.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("focusin", onFocus);
      reduced.removeEventListener("change", revealAll);
    };
  }, []);

  return (
    <div className="scroll-track" aria-hidden="false">
      <div
        ref={bar}
        className="scroll-fill"
        role="progressbar"
        aria-label="Page reading progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
      />
    </div>
  );
}
