/**
 * Backfill: sanitize rich-text corruption (Google-Docs markup, <font>, inline
 * style, etc.) already stored in dynamic_pages, using the same allowlist the
 * admin editor and public renderer use (richText.ts).
 *
 * Dry-run by default — prints what WOULD change. Pass --apply to write.
 *
 *   npm run clean:richtext           # dry run (default)
 *   npm run clean:richtext -- --apply
 */

import { db, collection, getDocs, doc, updateDoc, serverTimestamp } from '../firebase.ts';
import { sanitizeRichHtml } from '../richText.ts';

const APPLY = process.argv.includes('--apply');

// Only rewrite fields that carry real corruption — Google-Docs/Word artifacts,
// <font>, <span>/<div> wrappers, or inline style/class/id/dir. Clean allowlisted
// HTML (<p>, <br>, <strong>, <a>, …) is left untouched so we don't churn docs
// whose markup is already fine.
const CORRUPTION_RE = /(<font\b|docs-internal-guid|style\s*=|class\s*=|\bid\s*=|\bdir\s*=|aria-|<span\b|<div\b|<o:p|mso-|face\s*=|color\s*:|<meta\b|<style\b|<script\b)/i;

type Change = { path: string; before: string; after: string };

// Recursively sanitize every string in a payload; collect what changed.
const sanitizeDeep = (value: any, path: string, changes: Change[]): any => {
  if (typeof value === 'string') {
    if (!CORRUPTION_RE.test(value)) return value;
    const cleaned = sanitizeRichHtml(value);
    if (cleaned !== value) changes.push({ path, before: value, after: cleaned });
    return cleaned;
  }
  if (Array.isArray(value)) {
    return value.map((item, i) => sanitizeDeep(item, `${path}[${i}]`, changes));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = sanitizeDeep(v, path ? `${path}.${k}` : k, changes);
    }
    return out;
  }
  return value;
};

const truncate = (s: string, n = 120) => (s.length > n ? `${s.slice(0, n)}…` : s).replace(/\n/g, '\\n');

const run = async () => {
  console.log(`Mode: ${APPLY ? 'APPLY (writing changes)' : 'DRY RUN (no writes — pass --apply to write)'}\n`);
  const snap = await getDocs(collection(db, 'dynamic_pages'));
  console.log(`Scanning ${snap.size} dynamic_pages documents...\n`);

  let affectedDocs = 0;
  let totalFields = 0;

  for (const d of snap.docs) {
    const data: any = d.data();
    const changes: Change[] = [];
    const cleanedPayload = sanitizeDeep(data.payload || {}, '', changes);
    if (changes.length === 0) continue;

    affectedDocs += 1;
    totalFields += changes.length;
    console.log(`● ${d.id}  (${changes.length} field${changes.length > 1 ? 's' : ''})`);
    for (const c of changes.slice(0, 5)) {
      console.log(`    ${c.path}`);
      console.log(`      - ${truncate(c.before)}`);
      console.log(`      + ${truncate(c.after)}`);
    }
    if (changes.length > 5) console.log(`    …and ${changes.length - 5} more field(s)`);

    if (APPLY) {
      try {
        await updateDoc(doc(db, 'dynamic_pages', d.id), { payload: cleanedPayload, updatedAt: serverTimestamp() });
      } catch (error) {
        console.error(`    ! Failed to write ${d.id}:`, error);
      }
    }
  }

  console.log('\n──────── Summary ────────');
  console.log(`  Documents with corruption : ${affectedDocs}`);
  console.log(`  Total fields sanitized    : ${totalFields}`);
  console.log(APPLY ? '  Changes written to Firestore.' : '  Dry run — re-run with --apply to write.');
};

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('clean:richtext failed:', error);
    process.exit(1);
  });
