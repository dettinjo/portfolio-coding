"use client";

import { useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

interface PrintButtonProps {
  label: string;
  filename?: string;
  pdfUrl?: string;
}

export function PrintButton({ label, filename, pdfUrl }: PrintButtonProps) {
  const locale = useLocale();
  const isStaticDemo = process.env.NEXT_PUBLIC_STATIC_DEMO === "1";

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      const originalTitle = document.title;
      if (filename) {
        document.title = filename;
      }
      window.print();
      // Restore the original title
      if (filename) {
        document.title = originalTitle;
      }
    }
  };

  if (pdfUrl && !isStaticDemo) {
    return (
      <Button variant="outline" asChild>
        <a
          href={pdfUrl}
          download
          data-umami-event="resume_downloaded"
          data-umami-event-locale={locale}
          data-umami-event-source="resume_page"
        >
          <Download className="mr-2 h-4 w-4" />
          {label}
        </a>
      </Button>
    );
  }

  return (
    <Button
      variant="outline"
      onClick={handlePrint}
      data-umami-event="resume_downloaded"
      data-umami-event-locale={locale}
      data-umami-event-source="resume_page"
    >
      <Download className="mr-2 h-4 w-4" />
      {label}
    </Button>
  );
}
