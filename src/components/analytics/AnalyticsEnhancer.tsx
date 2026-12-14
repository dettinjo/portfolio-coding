"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const SCROLL_THRESHOLDS = [25, 50, 75, 100] as const;
const ENGAGED_THRESHOLDS = [10, 30, 60, 180] as const;
const DOWNLOAD_EXTENSIONS = /\.(pdf|zip|vcf|ics|jpg|png)$/i;

function getTheme(): "light" | "dark" {
  const root = document.documentElement;
  if (root.classList.contains("dark")) return "dark";
  if (root.classList.contains("light")) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getDeviceType(): "mobile" | "tablet" | "desktop" {
  const width = window.innerWidth;
  if (width < 768) return "mobile";
  if (width < 1024) return "tablet";
  return "desktop";
}

export function AnalyticsEnhancer({ locale }: { locale: string }) {
  const pathname = usePathname() || "/";
  const identifiedRef = useRef(false);

  // Identify session once per page load when Umami loads
  useEffect(() => {
    if (typeof window === "undefined" || identifiedRef.current) return;

    const tryIdentify = (): boolean => {
      const umami = window.umami;
      if (!umami || typeof umami.identify !== "function") return false;

      identifiedRef.current = true;
      umami.identify({
        locale,
        theme: getTheme(),
        device: getDeviceType(),
        lang: navigator.language || "",
      });
      return true;
    };

    if (tryIdentify()) return;

    let attempts = 0;
    const maxAttempts = 40;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (tryIdentify() || attempts >= maxAttempts) {
        window.clearInterval(timer);
      }
    }, 250);

    return () => {
      window.clearInterval(timer);
    };
  }, [locale]);

  // Document click delegation for outbound links, downloads, mailto, tel
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;

      const rawHref = anchor.getAttribute("href")?.trim() || "";
      if (!rawHref) return;

      const lowerHref = rawHref.toLowerCase();
      if (lowerHref.startsWith("mailto:")) {
        window.umami?.track("mailto_click");
        return;
      }
      if (lowerHref.startsWith("tel:")) {
        window.umami?.track("tel_click");
        return;
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      const isDownload =
        anchor.hasAttribute("download") ||
        DOWNLOAD_EXTENSIONS.test(parsedUrl.pathname);

      if (isDownload) {
        const lastSegment = parsedUrl.pathname.split("/").pop() || "";
        let decodedFile = lastSegment;
        try {
          decodedFile = decodeURIComponent(lastSegment);
        } catch {
          // keep raw segment if malformed percent encoding
        }
        const downloadAttr = anchor.getAttribute("download") || "";
        const file = decodedFile || downloadAttr;
        const extMatch =
          file.match(/\.([a-z0-9]+)$/i) ||
          parsedUrl.pathname.match(/\.([a-z0-9]+)$/i);
        const ext = extMatch ? extMatch[1].toLowerCase() : "";

        window.umami?.track("download", { file, ext });
      }

      if (
        (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") &&
        parsedUrl.host !== window.location.host
      ) {
        const rawText =
          anchor.textContent || anchor.getAttribute("aria-label") || "";
        const text = rawText.trim().replace(/\s+/g, " ").slice(0, 60);
        window.umami?.track("outbound_link", {
          url: parsedUrl.href,
          host: parsedUrl.host,
          text,
        });
      }
    };

    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  // Scroll depth tracking per route
  useEffect(() => {
    const fired = new Set<number>();
    let rafId: number | null = null;

    const checkScroll = () => {
      rafId = null;
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || 0;
      const viewportHeight = window.innerHeight || doc.clientHeight || 0;
      const docHeight = doc.scrollHeight || 0;

      if (scrollTop <= 0 || docHeight <= viewportHeight) return;

      const percent = Math.min(
        100,
        Math.round(((scrollTop + viewportHeight) / docHeight) * 100)
      );

      for (const threshold of SCROLL_THRESHOLDS) {
        if (percent >= threshold && !fired.has(threshold)) {
          fired.add(threshold);
          window.umami?.track("scroll_depth", {
            depth: threshold,
            path: pathname,
          });
        }
      }
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(checkScroll);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [pathname]);

  // Section view tracking per route (50% visibility)
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;

    const seen = new Set<string>();
    let observer: IntersectionObserver | null = null;

    const rafId = window.requestAnimationFrame(() => {
      const elements = document.querySelectorAll("main > [id], section[id]");
      if (elements.length === 0) return;

      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
            const sectionId = entry.target.id;
            if (!sectionId || seen.has(sectionId)) continue;
            seen.add(sectionId);
            window.umami?.track("section_view", { section: sectionId });
            observer?.unobserve(entry.target);
          }
        },
        { threshold: 0.5 }
      );

      elements.forEach((el) => observer?.observe(el));
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [pathname]);

  // Engaged time tracking per route (tab visible duration)
  useEffect(() => {
    const fired = new Set<number>();
    let accumulatedMs = 0;
    let visibleSince: number | null =
      document.visibilityState === "visible" ? Date.now() : null;

    const checkThresholds = () => {
      const now = Date.now();
      const totalMs =
        accumulatedMs + (visibleSince !== null ? now - visibleSince : 0);
      const elapsedSec = totalMs / 1000;

      for (const seconds of ENGAGED_THRESHOLDS) {
        if (elapsedSec >= seconds && !fired.has(seconds)) {
          fired.add(seconds);
          window.umami?.track("engaged_time", {
            seconds,
            path: pathname,
          });
        }
      }

      if (fired.size === ENGAGED_THRESHOLDS.length) {
        window.clearInterval(intervalId);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        if (visibleSince === null) visibleSince = Date.now();
      } else if (visibleSince !== null) {
        accumulatedMs += Date.now() - visibleSince;
        visibleSince = null;
        checkThresholds();
      }
    };

    const intervalId = window.setInterval(checkThresholds, 1000);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [pathname]);

  return null;
}
