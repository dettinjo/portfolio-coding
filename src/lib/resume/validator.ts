import { z } from "zod";
import { ResumeData, ResumeItem } from "@/types/resume";

// ─── ZOD SCHEMAS ─────────────────────────────────────────────────────────────

export const ResumeUrlSchema = z.object({
  href: z.string().url(),
});

export const ResumeItemSchema = z.object({
  id: z.string().min(1),
  visible: z.boolean().default(true),
  institution: z.string().optional(),
  company: z.string().optional(),
  studyType: z.string().optional(),
  area: z.string().optional(),
  position: z.string().optional(),
  date: z.string().optional(),
  summary: z.string().optional(),
  score: z.string().optional(),
  url: ResumeUrlSchema.optional(),
  exchangeOf: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  name: z.string().optional(),
  level: z.number().int().min(1).max(5).optional(),
  description: z.string().optional(),
  network: z.string().optional(),
  username: z.string().optional(),
});

export const ResumeSectionSchema = z.object({
  name: z.string().min(1),
  visible: z.boolean().default(true),
  items: z.array(ResumeItemSchema),
});

export const ResumeDataSchema = z.object({
  basics: z.object({
    name: z.string().min(1).max(50),
    headline: z.string().min(1).max(65),
    email: z.string().email(),
    phone: z.string().optional(),
    location: z.string().min(1).max(50),
    url: ResumeUrlSchema,
    picture: z.object({
      url: z.string(),
    }),
  }),
  display: z
    .object({
      experience: z.number().int().min(1).max(4).optional(),
      education: z.number().int().min(1).max(3).optional(),
    })
    .catchall(z.number().optional())
    .optional(),
  sections: z.object({
    summary: z.object({
      name: z.string().default("Summary"),
      visible: z.boolean().default(true),
      content: z.string().optional().default(""),
    }),
    education: ResumeSectionSchema,
    experience: ResumeSectionSchema,
    skills: ResumeSectionSchema,
    languages: ResumeSectionSchema,
    profiles: ResumeSectionSchema.optional(),
  }),
});

// ─── LAYOUT SAFEGUARDS & BUDGET CALCULATION ───────────────────────────────────

// Total A4 page height at 96 DPI is 1123px.
// Subtracting 48px vertical print padding (24px top + 24px bottom) leaves 1075px:
export const MAX_SAFE_MAIN_HEIGHT_PX = 1075;
export const MAX_SAFE_SIDEBAR_HEIGHT_PX = 950;

export type ResumeDensity = "normal" | "compact";

export interface ResolvedEducationEntry {
  item: ResumeItem;
  exchanges: ResumeItem[];
}

/**
 * Splits visible education items into parent entries and attached exchange
 * semesters (items carrying `exchangeOf` pointing to a parent item's `id`).
 * Exchanges whose parent is missing, hidden, or excluded by `limit` are omitted.
 */
export function resolveEducationEntries(
  items: ResumeItem[] | undefined,
  limit?: number
): ResolvedEducationEntry[] {
  const visible = (items ?? []).filter((i) => i.visible !== false);
  const parents: ResumeItem[] = [];
  const exchangesByParent = new Map<string, ResumeItem[]>();

  for (const item of visible) {
    const parentId = item.exchangeOf?.trim();
    if (parentId) {
      const list = exchangesByParent.get(parentId);
      if (list) {
        list.push(item);
      } else {
        exchangesByParent.set(parentId, [item]);
      }
    } else {
      parents.push(item);
    }
  }

  const selectedParents = limit !== undefined ? parents.slice(0, limit) : parents;
  return selectedParents.map((parent) => ({
    item: parent,
    exchanges: exchangesByParent.get(parent.id) ?? [],
  }));
}

const MONTH_ABBR: Record<string, string> = {
  january: "Jan",
  jan: "Jan",
  february: "Feb",
  feb: "Feb",
  march: "Mar",
  mar: "Mar",
  april: "Apr",
  apr: "Apr",
  may: "May",
  june: "Jun",
  jun: "Jun",
  july: "Jul",
  jul: "Jul",
  august: "Aug",
  aug: "Aug",
  september: "Sep",
  sept: "Sep",
  sep: "Sep",
  october: "Oct",
  oct: "Oct",
  november: "Nov",
  nov: "Nov",
  december: "Dec",
  dec: "Dec",
};

function parseMonth(token: string): string | null {
  const cleaned = token.toLowerCase().replace(/[.,]/g, "").trim();
  return MONTH_ABBR[cleaned] ?? null;
}

/**
 * Formats English month/year date strings into compact exchange badges:
 * - `September, 2025 - February 2026` → `Sep 2025 – Feb 2026`
 * - `August, 2021 – December, 2021`   → `Aug – Dec 2021`
 * - `August – December 2021`          → `Aug – Dec 2021`
 * Returns unparseable input unchanged.
 */
export function formatCompactDate(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return raw;

  const rangeMatch = trimmed.match(
    /^([A-Za-z]+\.?)(?:,?\s+(\d{4}))?\s*[-–—]\s*([A-Za-z]+\.?),?\s+(\d{4})$/
  );
  if (rangeMatch) {
    const startMonth = parseMonth(rangeMatch[1]);
    const startYear = rangeMatch[2];
    const endMonth = parseMonth(rangeMatch[3]);
    const endYear = rangeMatch[4];
    if (startMonth && endMonth) {
      if (!startYear || startYear === endYear) {
        return startMonth === endMonth
          ? `${startMonth} ${endYear}`
          : `${startMonth} – ${endMonth} ${endYear}`;
      }
      return `${startMonth} ${startYear} – ${endMonth} ${endYear}`;
    }
    return raw;
  }

  const singleMatch = trimmed.match(/^([A-Za-z]+\.?),?\s+(\d{4})$/);
  if (singleMatch) {
    const month = parseMonth(singleMatch[1]);
    if (month) return `${month} ${singleMatch[2]}`;
  }

  return raw;
}

const HEIGHT_METRICS: Record<
  ResumeDensity,
  {
    header: number;
    sectionHeaders: number;
    date: number;
    orgLine: number;
    orgCharsPerLine: number;
    title: number;
    textLine: number;
    textCharsPerLine: number;
    gap: number;
    exchange: number;
  }
> = {
  normal: {
    header: 100,
    sectionHeaders: 2 * 36 + 16,
    date: 20,
    orgLine: 23,
    orgCharsPerLine: 42,
    title: 24,
    textLine: 23,
    textCharsPerLine: 58,
    gap: 12,
    exchange: 20,
  },
  compact: {
    header: 100,
    sectionHeaders: 2 * 36 + 16,
    date: 18,
    orgLine: 22,
    orgCharsPerLine: 42,
    title: 22,
    textLine: 18,
    textCharsPerLine: 62,
    gap: 8,
    exchange: 16,
  },
};

function countWrappedLines(text: string | undefined, charsPerLine: number): number {
  if (!text) return 0;
  const clean = text.replace(/<[^>]*>/g, "").trim();
  if (!clean) return 0;
  return Math.ceil(clean.length / charsPerLine);
}

/**
 * Estimates the rendered height (px) of the right-hand main column for the
 * given density using calibrated typography and wrapping metrics.
 */
export function estimateMainHeight(
  data: ResumeData,
  density: ResumeDensity = "normal"
): number {
  const m = HEIGHT_METRICS[density];
  const display = data.display ?? {};

  const experienceItems = (data.sections.experience?.items ?? [])
    .filter((i) => i.visible !== false)
    .slice(0, display.experience ?? undefined);

  const educationEntries = resolveEducationEntries(
    data.sections.education?.items,
    display.education
  );

  const expHeight = experienceItems.reduce((sum, item) => {
    const orgLines = Math.max(1, countWrappedLines(item.company, m.orgCharsPerLine));
    const summaryLines = countWrappedLines(item.summary, m.textCharsPerLine);
    return sum + m.date + orgLines * m.orgLine + m.title + summaryLines * m.textLine + m.gap;
  }, 0);

  const eduHeight = educationEntries.reduce((sum, { item, exchanges }) => {
    const orgLines = Math.max(1, countWrappedLines(item.institution, m.orgCharsPerLine));
    const areaLines = countWrappedLines(item.area, m.textCharsPerLine);
    const summaryLines = countWrappedLines(item.summary, m.textCharsPerLine);
    return (
      sum +
      m.date +
      orgLines * m.orgLine +
      m.title +
      areaLines * m.textLine +
      summaryLines * m.textLine +
      exchanges.length * m.exchange +
      m.gap
    );
  }, 0);

  return m.header + m.sectionHeaders + expHeight + eduHeight;
}

export interface ResumeLayoutRestrictions {
  pageFormat: string;
  categoryLimits: {
    experience: {
      maxItems: number;
      minItems: number;
      summaryMaxChars: number;
      summaryRecommendedChars: string;
      summaryMaxLines: number;
      positionMaxChars: number;
      companyMaxChars: number;
      dateMaxChars: number;
      rationale: string;
    };
    education: {
      maxItems: number;
      minItems: number;
      areaMaxChars: number;
      areaRecommendedChars: string;
      areaMaxLines: number;
      institutionMaxChars: number;
      studyTypeMaxChars: number;
      scoreMaxChars: number;
      dateMaxChars: number;
      rationale: string;
    };
    basics: {
      headlineMaxChars: number;
      headlineRecommendedChars: string;
      nameMaxChars: number;
      locationMaxChars: number;
      emailMaxChars: number;
      rationale: string;
    };
    skills: {
      maxItems: number;
      minItems: number;
      nameMaxChars: number;
      nameRecommendedChars: string;
      rationale: string;
    };
    languages: {
      maxItems: number;
      minItems: number;
      nameMaxChars: number;
      rationale: string;
    };
  };
  budgets: {
    maxSafeMainHeightPx: number;
    maxSafeSidebarHeightPx: number;
  };
}

export const RESUME_LAYOUT_RESTRICTIONS: ResumeLayoutRestrictions = {
  pageFormat: "Exact Single-Page A4 (210mm x 297mm)",
  categoryLimits: {
    experience: {
      maxItems: 4,
      minItems: 1,
      summaryMaxChars: 200,
      summaryRecommendedChars: "120-160",
      summaryMaxLines: 4,
      positionMaxChars: 50,
      companyMaxChars: 50,
      dateMaxChars: 30,
      rationale:
        "Experience summaries wrap fully without truncation. Max 200 characters fits in at most ~4 lines; if normal density exceeds 1075px, the CV switches automatically to compact density.",
    },
    education: {
      maxItems: 2,
      minItems: 1,
      areaMaxChars: 90,
      areaRecommendedChars: "30-65",
      areaMaxLines: 2,
      institutionMaxChars: 55,
      studyTypeMaxChars: 50,
      scoreMaxChars: 20,
      dateMaxChars: 30,
      rationale:
        "Specialization/area descriptions wrap fully without truncation. Max 90 characters fits within ~2 lines without eating vertical space needed for experience entries. Exchange semesters attach via exchangeOf without counting toward display.education.",
    },
    basics: {
      headlineMaxChars: 55,
      headlineRecommendedChars: "30-48",
      nameMaxChars: 40,
      locationMaxChars: 35,
      emailMaxChars: 32,
      rationale:
        "Basics headline is rendered with whitespace-nowrap in 20px font. Exceeding 55 characters clips the title or overflows past the right page margin.",
    },
    skills: {
      maxItems: 6,
      minItems: 3,
      nameMaxChars: 28,
      nameRecommendedChars: "10-24",
      rationale:
        "Rendered in the 182px net-width sidebar without proficiency bars. Max 28 characters fits cleanly on 1-2 lines without overflow.",
    },
    languages: {
      maxItems: 3,
      minItems: 1,
      nameMaxChars: 24,
      rationale:
        "Rendered in the sidebar with CEFR proficiency level in parentheses (e.g. 'German (C2)', 'English (C1)', 'Spanish (A2)').",
    },
  },
  budgets: {
    maxSafeMainHeightPx: MAX_SAFE_MAIN_HEIGHT_PX,
    maxSafeSidebarHeightPx: MAX_SAFE_SIDEBAR_HEIGHT_PX,
  },
};

export interface LayoutValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  restrictions: ResumeLayoutRestrictions;
  budget: {
    estimatedMainHeightPx: number;
    estimatedSidebarHeightPx: number;
    maxSafeHeightPx: number;
    density: ResumeDensity;
    experienceCount: number;
    educationCount: number;
    skillCount: number;
    languageCount: number;
  };
  sanitizedData?: ResumeData;
}

/**
 * Validates that the customized resume adheres strictly to the single-page A4
 * geometry and does NOT overflow onto a second page or break whitespace / spacings.
 */
export function validateResumeLayout(raw: unknown): LayoutValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const parseResult = ResumeDataSchema.safeParse(raw);
  if (!parseResult.success) {
    const formatted = parseResult.error.format();
    return {
      valid: false,
      errors: [
        "Schema validation failed",
        JSON.stringify(formatted, null, 2),
      ],
      warnings: [],
      restrictions: RESUME_LAYOUT_RESTRICTIONS,
      budget: {
        estimatedMainHeightPx: 0,
        estimatedSidebarHeightPx: 0,
        maxSafeHeightPx: MAX_SAFE_MAIN_HEIGHT_PX,
        density: "normal",
        experienceCount: 0,
        educationCount: 0,
        skillCount: 0,
        languageCount: 0,
      },
    };
  }

  const data = parseResult.data as ResumeData;

  // 1. Check Basics description & header limits
  if (data.basics.headline.length > 55) {
    errors.push(
      `Headline is ${data.basics.headline.length} chars (maximum 55 chars allowed). Headline is rendered with whitespace-nowrap and will clip or overflow the page.`
    );
  } else if (data.basics.headline.length > 48) {
    warnings.push(
      `Headline is ${data.basics.headline.length} chars (recommended ≤ 48) — long headlines may press against the page margin.`
    );
  }

  if (data.basics.location.length > 35) {
    errors.push(
      `Location '${data.basics.location}' is ${data.basics.location.length} chars (maximum 35 chars allowed). Must fit on a single line in the sidebar.`
    );
  }

  // 2. Active item counts (respecting display limits)
  const display = data.display ?? {};
  const visibleExperiences = data.sections.experience.items.filter((i) => i.visible);
  const activeExpLimit = display.experience ?? visibleExperiences.length;
  const renderedExperiences = visibleExperiences.slice(0, activeExpLimit);

  const renderedEducationEntries = resolveEducationEntries(
    data.sections.education.items,
    display.education
  );
  const renderedEducations = renderedEducationEntries.map((entry) => entry.item);

  const renderedSkills = data.sections.skills.items.filter((i) => i.visible);
  const renderedLanguages = data.sections.languages.items.filter((i) => i.visible);

  // 3. Strict Item Count Bounds
  if (renderedExperiences.length > 4) {
    errors.push(
      `Too many experience items (${renderedExperiences.length}). Maximum allowed for single-page A4 is 4 items.`
    );
  } else if (renderedExperiences.length === 0) {
    errors.push("At least 1 experience item is required.");
  }

  if (renderedEducations.length > 2 && renderedExperiences.length > 3) {
    errors.push(
      `Combined experience (${renderedExperiences.length}) and education (${renderedEducations.length}) exceeds vertical budget. If experience has 4 items, education must have at most 2.`
    );
  }

  if (renderedSkills.length > 6) {
    errors.push(
      `Too many skills (${renderedSkills.length}). Maximum allowed is 6 items to prevent sidebar overflow.`
    );
  } else if (renderedSkills.length < 3) {
    warnings.push(`Only ${renderedSkills.length} skills provided (recommended 4-6).`);
  }

  if (renderedLanguages.length > 3) {
    errors.push(
      `Too many languages (${renderedLanguages.length}). Maximum allowed is 3 items.`
    );
  }

  // 4. Character Length & Line-Clamp Guards on Experience descriptions & titles
  renderedExperiences.forEach((exp, idx) => {
    if (!exp.position) {
      errors.push(`Experience item #${idx + 1} (${exp.company || "unknown"}) is missing position.`);
    } else if (exp.position.length > 50) {
      errors.push(`Experience item #${idx + 1} position '${exp.position}' is too long (${exp.position.length} chars, maximum 50 chars).`);
    }

    if (!exp.company) {
      errors.push(`Experience item #${idx + 1} is missing company.`);
    } else if (exp.company.length > 50) {
      errors.push(`Experience item #${idx + 1} company '${exp.company}' is too long (${exp.company.length} chars, maximum 50 chars).`);
    }

    if (exp.summary) {
      // Strip HTML tags to estimate actual rendered text length
      const cleanSummary = exp.summary.replace(/<[^>]*>/g, "").trim();
      if (cleanSummary.length > 200) {
        errors.push(
          `Experience #${idx + 1} (${exp.company}): summary is ${cleanSummary.length} chars (maximum 200 chars allowed, wraps to at most ~4 lines). Longer summaries risk overflowing the single-page A4 layout.`
        );
      } else if (cleanSummary.length > 160) {
        warnings.push(
          `Experience #${idx + 1} (${exp.company}): summary is ${cleanSummary.length} chars (recommended 120-160 chars; text wraps to at most ~4 lines without truncation).`
        );
      }
    }
  });

  // 5. Character Length Guards on Education descriptions, titles & attached exchanges
  renderedEducationEntries.forEach(({ item: edu, exchanges }, idx) => {
    if (edu.institution && edu.institution.length > 55) {
      errors.push(`Education #${idx + 1} institution '${edu.institution}' is too long (${edu.institution.length} chars, maximum 55 chars).`);
    }
    if (edu.studyType && edu.studyType.length > 50) {
      errors.push(`Education #${idx + 1} degree/studyType '${edu.studyType}' is too long (${edu.studyType.length} chars, maximum 50 chars).`);
    }
    if (edu.area) {
      const cleanArea = edu.area.replace(/<[^>]*>/g, "").trim();
      if (cleanArea.length > 90) {
        errors.push(
          `Education #${idx + 1} (${edu.institution || "item"}): area/specialization is ${cleanArea.length} chars (maximum 90 chars allowed).`
        );
      } else if (cleanArea.length > 65) {
        warnings.push(
          `Education #${idx + 1} (${edu.institution || "item"}): area is ${cleanArea.length} chars (recommended 30-65 chars).`
        );
      }
    }
    exchanges.forEach((ex, exIdx) => {
      if (ex.institution && ex.institution.length > 55) {
        errors.push(
          `Education #${idx + 1} exchange #${exIdx + 1} institution '${ex.institution}' is too long (${ex.institution.length} chars, maximum 55 chars).`
        );
      }
    });
  });

  // 6. Guards on Skills & Languages (Sidebar width is 182px net)
  renderedSkills.forEach((skill) => {
    if (skill.name && skill.name.length > 28) {
      errors.push(
        `Skill '${skill.name}' is too long (${skill.name.length} chars, maximum 28 chars allowed). Must fit in the 182px sidebar.`
      );
    } else if (skill.name && skill.name.length > 24) {
      warnings.push(`Skill '${skill.name}' is ${skill.name.length} chars (recommended ≤ 24 chars).`);
    }
  });

  renderedLanguages.forEach((lang) => {
    if (lang.name && lang.name.length > 24) {
      errors.push(`Language '${lang.name}' is too long (${lang.name.length} chars, maximum 24 chars allowed).`);
    }
  });

  // 7. Height Budget Calculation (shared estimator with automatic compact fallback)
  const normalHeight = estimateMainHeight(data, "normal");
  let density: ResumeDensity = "normal";
  let estimatedMainHeightPx = normalHeight;

  if (normalHeight > MAX_SAFE_MAIN_HEIGHT_PX) {
    const compactHeight = estimateMainHeight(data, "compact");
    density = "compact";
    estimatedMainHeightPx = compactHeight;
    if (compactHeight > MAX_SAFE_MAIN_HEIGHT_PX) {
      errors.push(
        `Total main column height exceeds single-page A4 threshold (${MAX_SAFE_MAIN_HEIGHT_PX}px) in both normal (${normalHeight}px) and compact (${compactHeight}px) densities. Reduce experience count or trim summaries.`
      );
    } else {
      warnings.push(
        `Normal density main column height (${normalHeight}px) exceeds ${MAX_SAFE_MAIN_HEIGHT_PX}px; compact density (${compactHeight}px) will be used automatically to fit one A4 page.`
      );
    }
  }

  // Left Column (Sidebar):
  // Avatar: 176px + margins (24px) = 200px
  // Contact: Heading (30px) + 5 lines * 22px = 140px
  // Skills: Heading (30px) + N * 24px
  // Languages: Heading (30px) + M * 24px
  // Card padding: 48px
  const sidebarBase = 200 + 140 + 48;
  const skillsHeight = 30 + renderedSkills.length * 24;
  const languagesHeight = 30 + renderedLanguages.length * 24;
  const estimatedSidebarHeightPx = sidebarBase + skillsHeight + languagesHeight;

  if (estimatedSidebarHeightPx > MAX_SAFE_SIDEBAR_HEIGHT_PX) {
    errors.push(
      `Total sidebar height (${estimatedSidebarHeightPx}px) exceeds safe single-page threshold (${MAX_SAFE_SIDEBAR_HEIGHT_PX}px). Reduce skill or language count.`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    restrictions: RESUME_LAYOUT_RESTRICTIONS,
    budget: {
      estimatedMainHeightPx,
      estimatedSidebarHeightPx,
      maxSafeHeightPx: MAX_SAFE_MAIN_HEIGHT_PX,
      density,
      experienceCount: renderedExperiences.length,
      educationCount: renderedEducations.length,
      skillCount: renderedSkills.length,
      languageCount: renderedLanguages.length,
    },
    sanitizedData: data,
  };
}
