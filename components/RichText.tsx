import React from 'react';
import { sanitizeRichHtml, hasHtmlTags } from '../richText.ts';

/**
 * Renders a rich-text field consistently across every public detail page.
 * Sanitized HTML is rendered via dangerouslySetInnerHTML (defense in depth —
 * the stored value is never trusted). Legacy plain-text values (no HTML tags)
 * keep the newline→paragraph behavior so seeded pages render unchanged.
 */
const RichText: React.FC<{ text?: string; className?: string }> = ({
  text,
  className = 'mb-4 leading-relaxed text-justify',
}) => {
  if (!text || typeof text !== 'string') return null;
  if (hasHtmlTags(text)) {
    return <div className={`rich-content ${className}`} dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(text) }} />;
  }
  return (
    <>
      {text.split('\n\n').map((para, i) => (
        <p key={i} className={className}>{para}</p>
      ))}
    </>
  );
};

export default RichText;
