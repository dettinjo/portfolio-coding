// src/components/sections/software/AnimatedProjectCard.tsx
"use client";

import { useRef } from "react";
import { Link } from "@/i18n/navigation";
import Image from "next/image";
import { motion, useScroll, useMotionValueEvent } from "framer-motion";
import type { SoftwareProject } from "@/lib/types";
import { getMediaUrl } from "@/lib/media";
import {
  ArrowRight,
  Terminal,
  Database,
  Layout,
  Smartphone,
  Cpu,
  FolderGit,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations, useLocale } from "next-intl";
import { useUmami } from "@/hooks/useUmami";

interface AnimatedProjectCardProps {
  project: SoftwareProject;
  index: number;
  isActive: boolean;
  onScrollProgressChange: (progress: number) => void;
}

function getCategoryIcon(project: SoftwareProject) {
  const category = project.categories?.[0] || "";
  switch (category) {
    case "frontend":
      return Layout;
    case "backend":
      return Database;
    case "mobile":
      return Smartphone;
    case "devops":
      return Cpu;
    case "ai":
      return Terminal;
    default:
      return FolderGit;
  }
}

export function AnimatedProjectCard({
  project,
  index,
  isActive,
  onScrollProgressChange,
}: AnimatedProjectCardProps) {
  const t = useTranslations("software.SoftwareProjectsSection");
  const cardRef = useRef<HTMLDivElement>(null);
  const { track } = useUmami();

  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ["start end", "end start"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    onScrollProgressChange(latest);
  });

  const { coverImage, slug } = project;
  const imageUrl = getMediaUrl(coverImage);
  // Technology-icon covers are SVGs — shown as a centered glyph. Screenshot
  // covers (.webp) are shown full, at their aspect, with rounded corners.
  const isIconCover =
    coverImage?.id === "cover-icon" ||
    (imageUrl ?? "").toLowerCase().endsWith(".svg");

  const locale = useLocale();

  // Use German localized fields when available, fall back to English
  const title = (locale === "de" && project.titleDe) ? project.titleDe : project.title;
  const description = (locale === "de" && project.descriptionDe) ? project.descriptionDe : project.description;
  const projectType = (locale === "de" && project.projectTypeDe) ? project.projectTypeDe : project.projectType;

  return (
    // UPDATED: The motion link handles its own animation, no staggered fade-in
    // UPDATED: Wrap Link in motion.div instead of using motion(Link)
    <motion.div
      ref={cardRef} // framer-motion ref
      data-active={isActive}
      className={cn(
        "group flex flex-col md:flex-row min-h-[410px] rounded-xl overflow-hidden shadow-lg",
        "transition-colors duration-300 ease-in-out", // Use transition for colors
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background",
        "data-[active=true]:bg-foreground"
      )}
      animate={{ scale: isActive ? 1.02 : 1 }}
      transition={{ duration: 0.3, ease: "easeInOut" }} // Transition for the scale
      whileHover={{ scale: 1.02 }}
      whileFocus={{ scale: 1.02 }}
    >
      <Link
        href={`/${slug}`}
        locale={locale}
        className="flex flex-col md:flex-row w-full h-full"
        data-umami-event="project_viewed"
        data-umami-event-slug={slug}
        data-umami-event-title={title}
        onClick={() => track("project_opened", { slug, source: "card" })}
      >
        {/* The rest of the component remains the same */}
        <div
          className={cn(
            "flex items-center justify-center",
            isIconCover
              ? "h-64 md:h-auto md:w-1/2 p-10 md:p-20"
              : "h-auto md:w-1/2 px-6 pt-6 pb-2 md:p-12",
            index % 2 === 1 ? "md:order-last" : ""
          )}
        >
          {imageUrl ? (
            isIconCover ? (
              <div className="relative w-full h-full">
                <Image
                  src={imageUrl}
                  alt={`${title} icon`}
                  fill
                  sizes="(max-width: 768px) 50vw, 25vw"
                  priority={index < 2}
                  unoptimized
                  className="object-contain"
                />
              </div>
            ) : (
              <Image
                src={imageUrl}
                alt={`Preview for ${title}`}
                width={coverImage?.width || 1200}
                height={coverImage?.height || 900}
                sizes="(max-width: 768px) 80vw, 40vw"
                priority={index < 2}
                placeholder={coverImage?.blurDataUrl ? "blur" : "empty"}
                blurDataURL={coverImage?.blurDataUrl}
                className="max-h-[260px] md:max-h-[320px] max-w-full w-auto h-auto rounded-2xl object-contain shadow-lg"
              />
            )
          ) : (
            <div className={cn(
              "w-full aspect-[4/3] max-w-[420px] rounded-2xl flex items-center justify-center border border-foreground/10 shadow-inner transition-colors duration-500",
              isActive ? "bg-background text-foreground" : "bg-foreground text-background"
            )}>
              {(() => {
                const IconComponent = getCategoryIcon(project);
                return <IconComponent className="w-16 h-16 opacity-80" />;
              })()}
            </div>
          )}
        </div>
        <div className="flex flex-col md:w-1/2 p-6 sm:p-10 md:p-16 gap-6">
          <div className="flex-grow">
            <p className="text-sm font-semibold text-muted-foreground tracking-wider uppercase transition-colors duration-500 group-data-[active=true]:text-background/70">
              {projectType}
            </p>
            <h3 className="text-3xl font-bold mt-2 text-foreground transition-colors duration-500 group-data-[active=true]:text-background">
              {title}
            </h3>
            <p className="mt-4 text-muted-foreground line-clamp-3 transition-colors duration-500 group-data-[active=true]:text-background/80">
              {description}
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground transition-colors duration-500 group-data-[active=true]:text-background">
            <span>{t("button_details")}</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-data-[active=true]:translate-x-1" />
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
