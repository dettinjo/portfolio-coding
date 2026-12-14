"use client";

import { useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

interface PrintButtonProps {
  label: string;
  filename?: string;
}

export function PrintButton({ label, filename }: PrintButtonProps) {
  const locale = useLocale();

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
