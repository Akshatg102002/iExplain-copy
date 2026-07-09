/**
 * Seed all static datasets into Firestore `dynamic_pages`.
 *
 * This is the CLI/batch equivalent of the "Sync all pages" bulk action in
 * AdminPanel.tsx (~lines 389-488). It mirrors the exact doc shape and slug
 * scheme that both the admin panel writes and the frontend / server.ts read,
 * so running it produces the same documents the app already expects — no
 * parallel schema, no competing docs.
 *
 * Idempotent: doc id = slug (with "/" -> "__"). Because the doc id is derived
 * from the slug, re-running upserts the *same* documents instead of creating
 * duplicates.
 *
 * Payload is written as a WHOLE-DOCUMENT replace (not setDoc merge:true) on
 * purpose. Firestore's { merge: true } deep-merges nested maps, so an earlier
 * bulk-sync that stored a sparser payload for a colliding slug (e.g. the legacy
 * data.ts "kazan-federal-university") would leave stale keys mixed into the
 * seeded payload — a franken-object that changes what the page renders. A
 * whole-document replace guarantees the seeded payload equals the static source
 * of truth, while staying just as idempotent (same doc id, no duplicates).
 *
 * Usage: npm run seed:firestore
 */

import {
  db,
  doc,
  setDoc,
  serverTimestamp,
} from '../firebase.ts';

import { COLLEGE_DETAILS as STRUCTURED_COLLEGE_DETAILS } from '../collegeData.ts';
import { STUDY_ABROAD_COLLEGE_DETAILS } from '../studyAbroadCollegeData.ts';
import { MBBS_IN_INDIA_DETAILS } from '../MBBSinindiadata.ts';
import { ENTRANCE_EXAM_DETAILS } from '../EntranceExamdata.ts';
import { STUDY_ABROAD_DETAILED } from '../studyAbroad_Data.ts';
import { MBBS_ABROAD_DETAILED } from '../mbbs_data.ts';
import { COLLEGE_DETAILS as LEGACY_COLLEGE_DETAILS } from '../data.ts';

type DynamicPageCategory =
  | 'MBBS Abroad'
  | 'Study Abroad'
  | 'Study in India'
  | 'MBBS in India'
  | 'Colleges'
  | 'Entrance Exams';

type SeedEntry = {
  slug: string;
  title: string;
  category: DynamicPageCategory;
  payload: Record<string, any>;
  sourceCollection: string;
};

// ── Helpers (kept identical to AdminPanel.tsx so seed == bulk-sync) ──────────

const generateSlug = (text: string) =>
  (text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

const getIntroText = (intro: any): string => {
  if (typeof intro === 'string') return intro;
  if (typeof intro?.text === 'string') return intro.text;
  if (Array.isArray(intro?.introduction)) return intro.introduction.join(' ');
  return '';
};

const trimDescription = (value: string) =>
  value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);

const buildDefaultSeo = (entry: { slug: string; title: string; payload: any }) => {
  const canonicalPath = `/${entry.slug}`;
  const description = trimDescription(getIntroText(entry.payload?.intro) || entry.title);
  return {
    focusKeyphrase: entry.title,
    seoTitle: entry.title,
    metaTitle: entry.title,
    slug: entry.slug,
    metaDescription: description,
    canonical: canonicalPath,
    canonicalUrl: canonicalPath,
    ogTitle: entry.title,
    ogDescription: description,
    ogImage: entry.payload?.heroImage || entry.payload?.image || '',
    ogType: 'website',
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: entry.title,
      url: `https://www.iexplaineducation.in${canonicalPath}`,
      description,
    },
  };
};

const toEntries = (
  source: Record<string, any>,
  category: DynamicPageCategory,
  sourceCollection: string,
  titleResolver: (slug: string, payload: any) => string = (slug, payload) =>
    payload?.title || payload?.name || slug.replace(/-/g, ' '),
  slugResolver: (slug: string, payload: any) => string = (slug, payload) =>
    payload?.slug || slug,
): SeedEntry[] =>
  Object.entries(source).map(([sourceSlug, payload]) => {
    const slug = generateSlug(slugResolver(sourceSlug, payload));
    return {
      slug,
      title: titleResolver(sourceSlug, payload),
      category,
      payload: { ...payload, slug },
      sourceCollection,
    };
  });

// ── Build entries (mirror bulk-sync slug schemes) ────────────────────────────
//
// Ordering note: within the deduped Map (last-wins), college datasets are
// ordered so that the richly-structured collegeData.ts entries WIN over the
// sparser legacy data.ts placeholders for any colliding slug (e.g.
// "kazan-federal-university"). This keeps the public page identical to the
// current local render, which also prefers collegeData.ts.

const rawEntries: SeedEntry[] = [
  ...toEntries(
    MBBS_ABROAD_DETAILED,
    'MBBS Abroad',
    'mbbs_data.ts (MBBS_ABROAD_DETAILED)',
    (slug, payload) => payload?.title || `MBBS in ${slug.replace(/-/g, ' ')}`,
    (slug, payload) => payload?.seo?.slug || `mbbs-in-${slug}`,
  ),
  ...toEntries(
    STUDY_ABROAD_DETAILED,
    'Study Abroad',
    'studyAbroad_Data.ts (STUDY_ABROAD_DETAILED)',
    (slug, payload) => payload?.title || `Study in ${slug.replace(/-/g, ' ')}`,
    (slug, payload) => payload?.seo?.slug || `study-in-${slug}`,
  ),
  ...toEntries(
    MBBS_IN_INDIA_DETAILS,
    'MBBS in India',
    'MBBSinindiadata.ts (MBBS_IN_INDIA_DETAILS)',
    (slug, payload) => payload?.title || payload?.name || slug.replace(/-/g, ' '),
    (slug, payload) => `mbbs-india-${payload?.slug || slug}`,
  ),
  ...toEntries(
    ENTRANCE_EXAM_DETAILS,
    'Entrance Exams',
    'EntranceExamdata.ts (ENTRANCE_EXAM_DETAILS)',
    (slug, payload) => payload?.title || slug.replace(/-/g, ' '),
    (slug) => `exams-${slug}`,
  ),
  // Colleges — lowest priority first so collegeData.ts wins the dedupe.
  ...toEntries(LEGACY_COLLEGE_DETAILS, 'Colleges', 'data.ts (legacy COLLEGE_DETAILS)'),
  ...toEntries(STUDY_ABROAD_COLLEGE_DETAILS, 'Colleges', 'studyAbroadCollegeData.ts (STUDY_ABROAD_COLLEGE_DETAILS)'),
  ...toEntries(STRUCTURED_COLLEGE_DETAILS, 'Colleges', 'collegeData.ts (COLLEGE_DETAILS)'),
];

// Dedupe by slug (last-wins) — matches AdminPanel bulk-sync behaviour.
const uniqueEntries = Array.from(
  new Map(rawEntries.map((entry) => [entry.slug, entry])).values(),
);

const run = async () => {
  console.log(`Preparing to seed ${uniqueEntries.length} unique pages (${rawEntries.length} raw entries before dedupe)...`);

  const perCollection = new Map<string, number>();
  let written = 0;

  for (const entry of uniqueEntries) {
    // Seed derives SEO fresh from the static payload (the current source of
    // truth). This is a whole-document replace, so the payload matches static
    // exactly. Admin edits in Phase 2 write their own seo; the seed is a
    // "reset from static" tool and is not meant to be re-run over live edits.
    const seo = buildDefaultSeo(entry);

    await setDoc(
      doc(db, 'dynamic_pages', entry.slug.replace(/\//g, '__')),
      {
        slug: entry.slug,
        title: entry.title,
        category: entry.category,
        payload: {
          ...entry.payload,
          seo,
        },
        seo,
        source: 'seed',
        updatedAt: serverTimestamp(),
      },
    );

    written += 1;
    perCollection.set(entry.sourceCollection, (perCollection.get(entry.sourceCollection) || 0) + 1);

    if (written % 25 === 0) {
      console.log(`  ...${written}/${uniqueEntries.length} written`);
    }
  }

  console.log('\n──────── Seed summary (after dedupe) ────────');
  for (const [source, count] of perCollection) {
    console.log(`  ${count.toString().padStart(4)}  ${source}`);
  }
  console.log('─────────────────────────────────────────────');
  console.log(`  Total documents upserted into dynamic_pages: ${written}`);
  console.log('Done.');
};

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
