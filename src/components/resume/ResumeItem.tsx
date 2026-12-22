import { ArrowLeftRight } from "lucide-react";
import { ResumeItem } from "@/types/resume";
import { formatCompactDate, ResumeDensity } from "@/lib/resume/validator";

interface Props {
  item: ResumeItem;
  type: "work" | "education";
  density?: ResumeDensity;
  exchanges?: ResumeItem[];
  exchangeLabel?: string;
}

export function ResumeEntry({
  item,
  type,
  density = "normal",
  exchanges = [],
  exchangeLabel = "Exchange",
}: Props) {
  if (item.visible === false) return null;

  const isCompact = density === "compact";
  const title = type === "work" ? item.position : item.studyType;
  const organization = type === "work" ? item.company : item.institution;

  // For education, area is shown as description
  const description = type === "education" ? item.area : null;

  return (
    <div className="flex flex-col gap-0 break-inside-avoid">
      {item.date && (
        <span
          className={
            isCompact
              ? "text-xs leading-[18px] opacity-60 font-mono"
              : "text-sm leading-5 opacity-60 font-mono"
          }
        >
          {item.date}
        </span>
      )}
      <h3
        className={
          isCompact
            ? "font-bold text-base leading-[22px]"
            : "font-bold text-lg leading-tight"
        }
      >
        {item.url?.href ? (
          <a
            href={item.url.href}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            {organization}
          </a>
        ) : (
          organization
        )}
      </h3>
      {title && (
        <span
          className={
            isCompact
              ? "font-semibold text-[15px] leading-[22px] opacity-80"
              : "font-semibold text-base leading-6 opacity-80"
          }
        >
          {title}
        </span>
      )}

      {/* Education Area (Description style) */}
      {description && (
        <div
          className={
            isCompact
              ? "text-[13px] leading-[18px] opacity-70"
              : "text-sm opacity-70 leading-relaxed"
          }
        >
          {description}
        </div>
      )}

      {/* Render HTML content safely since JSON summaries may contain <p> tags */}
      {item.summary && (
        <div
          className={
            isCompact
              ? "text-[13px] leading-[18px] opacity-70 [&>p]:mb-0 [&_em]:not-italic"
              : "text-sm opacity-70 leading-relaxed [&>p]:mb-0 [&_em]:not-italic"
          }
          dangerouslySetInnerHTML={{ __html: item.summary }}
        />
      )}

      {/* Attached exchange semesters (education entries only) */}
      {type === "education" && exchanges.length > 0 && (
        <div className="flex flex-col">
          {exchanges.map((ex) => {
            const compactDate = ex.date ? formatCompactDate(ex.date) : "";
            return (
              <div
                key={ex.id}
                className={`flex items-center gap-1.5 text-xs ${
                  isCompact ? "leading-4" : "leading-5"
                } opacity-70`}
              >
                <ArrowLeftRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  {exchangeLabel}:{" "}
                  {ex.url?.href ? (
                    <a
                      href={ex.url.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline"
                    >
                      {ex.institution}
                    </a>
                  ) : (
                    ex.institution
                  )}
                  {compactDate ? ` · ${compactDate}` : ""}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
