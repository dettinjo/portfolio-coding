import { type NextRequest, NextResponse } from "next/server";
import resumeData from "@/data/resume.json";
import { routing } from "@/i18n/routing";
import { renderResumePagePdf } from "@/lib/resume/pdf-generator";
import enMessages from "@/messages/en/common.json";
import deMessages from "@/messages/de/common.json";
import esMessages from "@/messages/es/common.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COMMON_MESSAGES: Record<string, { ResumePage?: { resumeFilename?: string } }> = {
  en: enMessages,
  de: deMessages,
  es: esMessages,
};

const pdfCache = new Map<string, Buffer>();
const inFlightRenders = new Map<string, Promise<Buffer>>();

function resolveLocale(raw: string | null): string {
  const requested = raw?.toLowerCase() ?? "";
  return (
    (routing.locales as readonly string[]).find((l) => l === requested) ??
    routing.defaultLocale
  );
}

function encodeRFC5987ValueChars(value: string): string {
  return encodeURIComponent(value).replace(/['()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function buildContentDisposition(locale: string): string {
  const template =
    COMMON_MESSAGES[locale]?.ResumePage?.resumeFilename ||
    COMMON_MESSAGES.en?.ResumePage?.resumeFilename ||
    "Resume_{name}";

  const rawName = (resumeData as { basics?: { name?: string } }).basics?.name || "Resume";
  const safeName = rawName.trim().replace(/\s+/g, "_");
  const baseUtf8 = template
    .replace("{name}", safeName)
    .replace(/[\x00-\x1F\x7F"\\/;]/g, "")
    .trim();
  const utf8Filename = `${baseUtf8 || "Resume"}.pdf`;

  const asciiStem = (baseUtf8 || "Resume")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const asciiFilename = `${asciiStem || "Resume"}.pdf`;

  // inline: the browser shows the PDF (preview, print, save); saving uses this file name
  return `inline; filename="${asciiFilename}"; filename*=UTF-8''${encodeRFC5987ValueChars(
    utf8Filename
  )}`;
}

async function getOfficialResumePdf(locale: string): Promise<Buffer> {
  const cached = pdfCache.get(locale);
  if (cached) {
    return cached;
  }

  const inFlight = inFlightRenders.get(locale);
  if (inFlight) {
    return inFlight;
  }

  console.info(`[Resume PDF] Rendering official resume PDF for locale=${locale}`);
  const renderPromise = renderResumePagePdf(`/${locale}/resume`)
    .then((buffer) => {
      pdfCache.set(locale, buffer);
      return buffer;
    })
    .finally(() => {
      inFlightRenders.delete(locale);
    });

  inFlightRenders.set(locale, renderPromise);
  return renderPromise;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const locale = resolveLocale(request.nextUrl.searchParams.get("locale"));

  try {
    const pdfBuffer = await getOfficialResumePdf(locale);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": buildContentDisposition(locale),
        "Content-Length": String(pdfBuffer.length),
        "Cache-Control": "public, max-age=300",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[Resume PDF] Failed to generate PDF for locale=${locale}:`, err);
    return NextResponse.json(
      { error: `PDF generation failed: ${message}` },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow",
        },
      }
    );
  }
}
