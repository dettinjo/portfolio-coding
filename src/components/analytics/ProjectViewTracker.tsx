"use client";

import { useEffect, useRef } from "react";

export function ProjectViewTracker({ slug }: { slug: string }) {
  const trackedSlugRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !slug) return;
    if (trackedSlugRef.current === slug) return;

    const tryTrack = (): boolean => {
      if (window.umami?.track) {
        trackedSlugRef.current = slug;
        window.umami.track("project_opened", { slug, source: "detail" });
        return true;
      }
      return false;
    };

    if (tryTrack()) return;

    let attempts = 0;
    const maxAttempts = 40;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (tryTrack() || attempts >= maxAttempts) {
        window.clearInterval(timer);
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [slug]);

  return null;
}
