import { sanitizeDocumentationHtml } from "@/lib/documentation";

const cleaned = new Map<string, string>();
const CLEANED_LIMIT = 50;

/**
 * sanitizeDocumentationHtml, remembered per page version: the same id and
 * updatedAt always mean the same content, so a saved edit -- a new
 * updatedAt -- is never served stale. Keeps the 50 most recently read.
 */
export function sanitizeDocumentationHtmlCached(id: string, updatedAt: Date, html: string) {
  const key = `${id}:${updatedAt.getTime()}`;
  const hit = cleaned.get(key);

  if (hit !== undefined) {
    // Most recently used goes to the end.
    cleaned.delete(key);
    cleaned.set(key, hit);
    return hit;
  }

  const result = sanitizeDocumentationHtml(html);
  cleaned.set(key, result);

  if (cleaned.size > CLEANED_LIMIT) {
    cleaned.delete(cleaned.keys().next().value as string);
  }

  return result;
}
