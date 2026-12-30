/** Text typed into the admin panel is shown to visitors without long dashes. The saved text is not changed. */
const SKIP = /^(id|.*Id|.*Url|url|originalName)$/;

const clean = (s: string) => s
  .replace(/(\d)\s*[–—]\s*(\d)/g, '$1 to $2')
  .replace(/^\s*[–—]\s*/gm, '')
  .replace(/\s*—\s*|\s+–\s+/g, ', ')
  .replace(/–/g, '-')
  .replace(/([,.;:!?]),/g, '$1');

export function plainDashes<T>(value: T): T {
  if (typeof value === 'string') return clean(value) as T;
  if (Array.isArray(value)) return value.map(plainDashes) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SKIP.test(k) ? v : plainDashes(v)])) as T;
  }
  return value;
}
