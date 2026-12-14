import "server-only";
import { NextRequest, NextResponse } from "next/server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_RECORD_BODY_BYTES = 1024 * 1024; // 1 MB

function getInternalUrl(): string {
  return process.env.UMAMI_INTERNAL_URL?.replace(/\/+$/, "") || "";
}

function buildForwardHeaders(
  request: NextRequest,
  defaultContentType?: string
): Record<string, string> {
  const headers: Record<string, string> = {
    "User-Agent": request.headers.get("User-Agent") ?? "",
    ...(request.headers.get("x-umami-cache") ? { "x-umami-cache": request.headers.get("x-umami-cache") as string } : {}),
    "X-Forwarded-For":
      request.headers.get("x-forwarded-for") ??
      request.headers.get("x-real-ip") ??
      "",
  };
  const contentType =
    request.headers.get("Content-Type") ?? defaultContentType;
  if (contentType) {
    headers["Content-Type"] = contentType;
  }
  return headers;
}

async function readBodyWithLimit(
  request: NextRequest,
  maxBytes: number
): Promise<Uint8Array | null> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      return null;
    }
  }

  if (!request.body) {
    return new Uint8Array(0);
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;

    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const result = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await params;

  // 1. GET /api/sys-rec/recorder.js
  if (path.length === 1 && path[0] === "recorder.js") {
    const internalUrl = getInternalUrl();
    const websiteId = process.env.UMAMI_WEBSITE_ID;
    if (!internalUrl || !websiteId) {
      return new NextResponse("", {
        status: 200,
        headers: { "Content-Type": "application/javascript" },
      });
    }

    try {
      const res = await fetch(`${internalUrl}/recorder.js`, {
        headers: buildForwardHeaders(request),
        next: { revalidate: 3600 },
      });
      const text = await res.text();
      const setAttrs = `(function(){var s=document.currentScript;if(!s)return;if(!s.getAttribute("data-website-id"))s.setAttribute("data-website-id",${JSON.stringify(websiteId)});if(!s.getAttribute("data-host-url"))s.setAttribute("data-host-url","/api/sys-rec");})();\n`;
      return new NextResponse(setAttrs + text, {
        status: res.ok ? 200 : res.status,
        headers: {
          "Content-Type": "application/javascript",
          "Cache-Control": "public, max-age=3600",
        },
      });
    } catch {
      return new NextResponse("", {
        status: 200,
        headers: { "Content-Type": "application/javascript" },
      });
    }
  }

  // 2. GET /api/sys-rec/api/websites/<uuid>/recorder
  if (
    path.length === 4 &&
    path[0] === "api" &&
    path[1] === "websites" &&
    UUID_RE.test(path[2]) &&
    path[3] === "recorder"
  ) {
    const internalUrl = getInternalUrl();
    if (!internalUrl) {
      return NextResponse.json({ enabled: false });
    }

    try {
      const res = await fetch(
        `${internalUrl}/api/websites/${path[2]}/recorder`,
        {
          method: "GET",
          headers: buildForwardHeaders(request),
          cache: "no-store",
        }
      );
      return new NextResponse(res.body, {
        status: res.status,
        headers: {
          "Content-Type":
            res.headers.get("Content-Type") ?? "application/json",
        },
      });
    } catch {
      return NextResponse.json({ enabled: false });
    }
  }

  return NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await params;

  // 3. POST /api/sys-rec/api/record
  if (path.length !== 2 || path[0] !== "api" || path[1] !== "record") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const bodyBytes = await readBodyWithLimit(request, MAX_RECORD_BODY_BYTES);
  if (bodyBytes === null) {
    return NextResponse.json(
      { error: "Payload too large" },
      { status: 413 }
    );
  }

  const internalUrl = getInternalUrl();
  if (!internalUrl) {
    return NextResponse.json({ ok: true });
  }

  try {
    const res = await fetch(`${internalUrl}/api/record`, {
      method: "POST",
      headers: buildForwardHeaders(request, "application/json"),
      body: new Uint8Array(bodyBytes),
    });
    return new NextResponse(res.body, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? "application/json",
      },
    });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
