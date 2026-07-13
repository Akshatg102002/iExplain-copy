/**
 * Single source of truth for rich-text sanitization.
 *
 * Imported by:
 *  - the admin RichTextEditor (sanitize on paste + on change),
 *  - the public renderer (defense-in-depth sanitize at render time),
 *  - scripts/clean-rich-text.ts (backfill existing corruption).
 *
 * The allowlist is intentionally strict: no <font>, <span>, style/class/id/dir,
 * or Google-Docs artifacts survive, so pasted content inherits the site's own
 * typography instead of carrying inline overrides.
 */

import DOMPurify from 'isomorphic-dompurify';

export const RICH_TEXT_ALLOWED_TAGS = [
  'p', 'br', 'strong', 'b', 'em', 'i', 'u',
  'ul', 'ol', 'li', 'a', 'h2', 'h3', 'h4', 'blockquote',
];

export const RICH_TEXT_ALLOWED_ATTR = ['href', 'target', 'rel'];

// Force rel="noopener noreferrer" on target=_blank links (reverse-tabnabbing).
let hookAdded = false;
const ensureHook = () => {
  if (hookAdded) return;
  hookAdded = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node: any) => {
    if (node.tagName === 'A' && node.getAttribute && node.getAttribute('target') === '_blank') {
      node.setAttribute('rel', 'noopener noreferrer');
    }
  });
};

export const sanitizeRichHtml = (html: string): string => {
  if (!html || typeof html !== 'string') return '';
  ensureHook();
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: RICH_TEXT_ALLOWED_TAGS,
    ALLOWED_ATTR: RICH_TEXT_ALLOWED_ATTR,
    // Drop the aria-*/data-* noise Google Docs/Word inject (e.g. aria-level).
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    // Belt-and-suspenders: these are also excluded by the allowlist above, but
    // FORBID makes intent explicit and drops the wrappers while keeping text.
    FORBID_TAGS: ['font', 'span', 'style', 'script', 'meta', 'link'],
    FORBID_ATTR: ['style', 'class', 'id', 'dir', 'face', 'color', 'size', 'align'],
  });
};

// Recognized markup — used to decide whether a value is HTML (sanitize + render
// as HTML) or legacy plain text (keep the newline→paragraph behavior). Matches
// both allowlisted tags and the legacy artifacts we strip (div/span/font).
const HTML_TAG_RE = /<\/?(p|br|strong|b|em|i|u|ul|ol|li|a|h2|h3|h4|h5|h6|blockquote|div|span|font|table|tr|td)\b[^>]*>/i;

export const hasHtmlTags = (value: unknown): value is string =>
  typeof value === 'string' && HTML_TAG_RE.test(value);

/**
 * Plain-text-to-plain-text convenience: strip ALL tags, returning readable text.
 * Used by the "Paste as plain text" path.
 */
export const stripToPlainText = (html: string): string => {
  if (!html || typeof html !== 'string') return '';
  return DOMPurify.sanitize(html, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
};

/**
 * Recursively sanitize every HTML-bearing string in a payload (objects/arrays
 * walked). Used when importing static content into Firestore so no unsanitized
 * markup is ever written. Plain-text values are left untouched.
 */
export const sanitizePayloadDeep = (value: any): any => {
  if (typeof value === 'string') return hasHtmlTags(value) ? sanitizeRichHtml(value) : value;
  if (Array.isArray(value)) return value.map(sanitizePayloadDeep);
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) out[k] = sanitizePayloadDeep(v);
    return out;
  }
  return value;
};
