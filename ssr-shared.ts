/**
 * Shared server-side helpers for SSR: SEO resolution, initial-data resolution,
 * and HTML injection. Extracted from server.ts so the pipeline is unit-testable
 * without starting the HTTP server. Uses the shared Firestore instance from
 * firebase.ts (single, guarded initialization).
 */

import { db, collection, query, where, getDocs } from "./firebase.ts";
import { STUDY_ABROAD_DETAILED } from "./studyAbroad_Data.ts";
import { MBBS_ABROAD_DETAILED } from "./mbbs_data.ts";
import { COLLEGE_DETAILS as LEGACY_COLLEGE_DETAILS } from "./data.ts";
import { COLLEGE_DETAILS as STRUCTURED_COLLEGE_DETAILS } from "./collegeData.ts";
import { STUDY_ABROAD_COLLEGE_DETAILS } from "./studyAbroadCollegeData.ts";
import { ENTRANCE_EXAM_DETAILS } from "./EntranceExamdata.ts";

export const DEFAULT_SEO = {
  title: "iExplain Education | Global Admissions",
  description: "iExplain Education helps students with admissions, counselling, and study abroad planning for top global universities.",
  canonicalUrl: "https://www.iexplaineducation.in/",
  ogTitle: "iExplain Education | Global Admissions",
  ogDescription: "Admissions guidance, counseling, and global education pathways for students.",
  ogUrl: "https://www.iexplaineducation.in/",
  jsonLd: ""
};

export const createSlug = (value = "") =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "");

export const getIntroText = (intro: any) => {
  if (typeof intro === "string") return intro;
  if (typeof intro?.text === "string") return intro.text;
  if (Array.isArray(intro?.introduction)) return intro.introduction.join(" ");
  return "";
};

export const escapeHtml = (value = "") =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const resolveSlugFromPath = (pathname: string) => {
  const cleanPath = pathname.split("?")[0].replace(/^\/+|\/+$/g, "");
  if (!cleanPath) return "";

  if (cleanPath.startsWith("exams/")) {
    return cleanPath.replace("exams/", "");
  }

  if (cleanPath.startsWith("entrance-exams/")) {
    return cleanPath.replace("entrance-exams/", "");
  }

  if (cleanPath.startsWith("blog") || cleanPath.startsWith("admin") || cleanPath.startsWith("api")) {
    return "";
  }

  const segments = cleanPath.split("/");
  return segments[segments.length - 1] || "";
};

export const buildSlugCandidates = (slug: string) => {
  const normalized = (slug || "").toLowerCase().replace(/(^-|-$)+/g, "");
  if (!normalized) return [];

  const withoutStudyPrefix = normalized.startsWith("study-in-")
    ? normalized.replace(/^study-in-/, "")
    : normalized;
  const withoutMbbsPrefix = normalized.startsWith("mbbs-in-")
    ? normalized.replace(/^mbbs-in-/, "")
    : normalized;

  return Array.from(new Set([normalized, withoutStudyPrefix, withoutMbbsPrefix].filter(Boolean)));
};

export const buildSeoFromPayload = (seoPayload: any, pathname: string, pageTitle?: string) => {
  const seoTitle = seoPayload?.metaTitle || seoPayload?.seoTitle || pageTitle || DEFAULT_SEO.title;
  const seoDescription = seoPayload?.metaDescription || DEFAULT_SEO.description;
  const canonicalValue = seoPayload?.canonicalUrl || seoPayload?.canonical || (seoPayload?.slug ? `/${seoPayload.slug}` : pathname);
  const canonicalUrl = canonicalValue.startsWith('http')
    ? canonicalValue
    : `https://www.iexplaineducation.in${canonicalValue.startsWith('/') ? canonicalValue : `/${canonicalValue}`}`;
  const jsonLd = seoPayload?.structuredData ? JSON.stringify(seoPayload.structuredData) : "";

  return {
    title: seoTitle,
    description: seoDescription,
    canonicalUrl,
    ogTitle: seoPayload?.ogTitle || seoTitle,
    ogDescription: seoPayload?.ogDescription || seoDescription,
    ogUrl: canonicalUrl,
    jsonLd,
  };
};

export const resolveSeoForRequest = async (pathname: string) => {
  const slug = resolveSlugFromPath(pathname);
  if (!slug) return DEFAULT_SEO;
  const slugCandidates = buildSlugCandidates(slug);

  try {
    for (const candidate of slugCandidates) {
      const dynamicSnapshot = await getDocs(query(collection(db, "dynamic_pages"), where("slug", "==", candidate)));
      if (!dynamicSnapshot.empty) {
        const data = dynamicSnapshot.docs[0].data();
        const seoPayload = data?.payload?.seo || data?.seo || {};
        return buildSeoFromPayload(seoPayload, pathname, data?.title);
      }
    }

    for (const candidate of slugCandidates) {
      const collegeSnapshot = await getDocs(query(collection(db, "colleges"), where("slug", "==", candidate)));
      if (!collegeSnapshot.empty) {
        const data = collegeSnapshot.docs[0].data();
        return buildSeoFromPayload(data?.seo || {}, pathname, data?.name);
      }
    }
  } catch (error) {
    console.error("SEO resolution failed for path:", pathname, error);
  }

  const localStudyAbroad = Object.values(STUDY_ABROAD_DETAILED).find((item: any) =>
    slugCandidates.includes(createSlug(item?.title || ""))
  );
  if (localStudyAbroad) {
    return buildSeoFromPayload(
      { metaTitle: localStudyAbroad.title, metaDescription: getIntroText(localStudyAbroad.intro) || DEFAULT_SEO.description },
      pathname,
      localStudyAbroad.title
    );
  }

  const localMbbsAbroad = Object.values(MBBS_ABROAD_DETAILED).find((item: any) =>
    slugCandidates.includes(createSlug(item?.title || ""))
  );
  if (localMbbsAbroad) {
    return buildSeoFromPayload(
      { metaTitle: localMbbsAbroad.title, metaDescription: getIntroText(localMbbsAbroad.intro) || DEFAULT_SEO.description },
      pathname,
      localMbbsAbroad.title
    );
  }

  const localExam = Object.values(ENTRANCE_EXAM_DETAILS).find((item: any) =>
    slugCandidates.includes(createSlug(item?.title || ""))
  );
  if (localExam) {
    return buildSeoFromPayload(
      { metaTitle: localExam.title, metaDescription: getIntroText(localExam.intro) || DEFAULT_SEO.description },
      pathname,
      localExam.title
    );
  }

  const localCollege =
    Object.values(STUDY_ABROAD_COLLEGE_DETAILS).find((item: any) => slugCandidates.includes(createSlug(item?.title || ""))) ||
    Object.values(STRUCTURED_COLLEGE_DETAILS).find((item: any) => slugCandidates.includes(createSlug(item?.title || item?.name || ""))) ||
    Object.values(LEGACY_COLLEGE_DETAILS).find((item: any) => slugCandidates.includes(createSlug(item?.title || item?.name || "")));

  if (localCollege) {
    const collegeTitle = localCollege.title || localCollege.name || DEFAULT_SEO.title;
    return buildSeoFromPayload(
      { metaTitle: collegeTitle, metaDescription: getIntroText(localCollege.intro) || DEFAULT_SEO.description },
      pathname,
      collegeTitle
    );
  }

  return DEFAULT_SEO;
};

// Fetch the matched page's Firestore doc up front so entry-server can render its
// content and the client can hydrate from window.__INITIAL_DATA__ (no refetch).
export const resolveInitialDataForRequest = async (pathname: string) => {
  const slug = resolveSlugFromPath(pathname);
  if (!slug) return null;
  const normalizedSlug = createSlug(slug);
  const slugCandidates = buildSlugCandidates(slug);
  try {
    for (const candidate of slugCandidates) {
      const snapshot = await getDocs(query(collection(db, "dynamic_pages"), where("slug", "==", candidate)));
      if (!snapshot.empty) {
        const data = snapshot.docs[0].data();
        return { slug: normalizedSlug, page: { ...data, slug: data?.slug || candidate } };
      }
    }
  } catch (error) {
    console.error("Initial data resolution failed for path:", pathname, error);
  }
  return null;
};

export const injectSeoIntoHtml = (html: string, seo: typeof DEFAULT_SEO) => {
  const titleTag = `<title>${escapeHtml(seo.title)}</title>`;
  const descriptionTag = `<meta name="description" content="${escapeHtml(seo.description)}">`;
  const canonicalTag = `<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}">`;
  const ogTitleTag = `<meta property="og:title" content="${escapeHtml(seo.ogTitle)}">`;
  const ogDescriptionTag = `<meta property="og:description" content="${escapeHtml(seo.ogDescription)}">`;
  const ogUrlTag = `<meta property="og:url" content="${escapeHtml(seo.ogUrl)}">`;
  const ogTypeTag = `<meta property="og:type" content="website">`;

  const jsonLdScript = seo.jsonLd
    ? `<script type="application/ld+json" id="server-jsonld-schema">${seo.jsonLd}</script>`
    : "";

  return html
    .replace(/<title>[\s\S]*?<\/title>/i, titleTag)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, descriptionTag)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, canonicalTag)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, ogTitleTag)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, ogDescriptionTag)
    .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, ogUrlTag)
    .replace("</head>", `${ogTypeTag}${jsonLdScript}</head>`);
};

// Serialize for inline <script> injection (guards </script> / line separators).
export const serializeInitialData = (data: any) =>
  JSON.stringify(data ?? null)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

export const injectAppHtml = (template: string, appHtml: string, initialData: any) => {
  const dataScript = `<script>window.__INITIAL_DATA__ = ${serializeInitialData(initialData)};</script>`;
  return template
    .replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`)
    .replace("</body>", `${dataScript}</body>`);
};
