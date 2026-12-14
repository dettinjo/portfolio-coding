"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

const PRIVATE_ROUTE_RE =
  /^\/(?:[a-z]{2}\/)?(?:banner|resume\/preview|cover-letter\/preview)(?:\/|$)/i;

interface UmamiRecorderScriptProps {
  websiteId?: string;
  analyticsHost?: string;
}

export function UmamiRecorderScript({
  websiteId,
  analyticsHost,
}: UmamiRecorderScriptProps) {
  const pathname = usePathname() || "/";

  if (PRIVATE_ROUTE_RE.test(pathname)) {
    return null;
  }

  return (
    <Script
      src="/api/sys-rec/recorder.js"
      data-host-url="/api/sys-rec"
      strategy="lazyOnload"
      {...(websiteId ? { "data-website-id": websiteId } : {})}
      {...(analyticsHost ? { "data-domains": analyticsHost } : {})}
    />
  );
}
