/**
 * Takes the words out of an uploaded document. PDF, Word (.docx), Excel (.xlsx)
 * and plain text. Only the words are kept, never the file, and nothing in a
 * file is ever run.
 */
import { inflateRawSync } from 'zlib';

const MAX_TEXT = 400_000, MAX_PART = 30 * 1024 * 1024;
const tidy = (s) => s.replace(/\r/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_TEXT);
const ENT = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, h, n) => (d || h ? String.fromCodePoint(Math.min(parseInt(d || h, d ? 10 : 16), 0x10ffff)) : ENT[n] ?? m));

/** The files inside a Word or Excel document, by name. Each one is unpacked only when it is asked for, and never beyond a fixed size. */
function unzip(b) {
  let e = b.length - 22;
  while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This file is damaged or is not a real document.');
  const files = new Map();
  let p = b.readUInt32LE(e + 16);
  for (let i = b.readUInt16LE(e + 10); i > 0 && p + 46 <= b.length && b.readUInt32LE(p) === 0x02014b50; i--) {
    const n = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42);
    files.set(b.toString('utf8', p + 46, p + 46 + n), { method: b.readUInt16LE(p + 10), size: b.readUInt32LE(p + 20), at });
    p += 46 + n + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return {
    names: [...files.keys()],
    read(name) {
      const f = files.get(name);
      if (!f) return '';
      const from = f.at + 30 + b.readUInt16LE(f.at + 26) + b.readUInt16LE(f.at + 28), raw = b.subarray(from, from + f.size);
      return (f.method === 0 ? raw : inflateRawSync(raw, { maxOutputLength: MAX_PART })).toString('utf8');
    },
  };
}
function word(b) {
  const z = unzip(b), x = z.read('word/document.xml');
  if (!x) throw new Error('This is not a Word document.');
  return plain(x.replace(/<w:tab\/>/g, ' ').replace(/<\/w:tc>/g, ' | ').replace(/<w:br[^>]*\/>|<\/w:p>|<\/w:tr>/g, '\n'));
}
function excel(b) {
  const z = unzip(b), sheets = z.names.filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, c) => parseInt(a.match(/\d+/)[0]) - parseInt(c.match(/\d+/)[0]));
  if (!sheets.length) throw new Error('This is not an Excel document.');
  const words = [...z.read('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => plain(m[1]));
  let out = '';
  for (const s of sheets) {
    for (const [, row] of z.read(s).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const cells = [...row.matchAll(/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map(([, a, v = '']) => { const t = v.match(/<v>([\s\S]*?)<\/v>/)?.[1]; return /t="s"/.test(a) ? words[Number(t)] ?? '' : /t="inlineStr"/.test(a) ? plain(v) : plain(t || ''); });
      if (cells.some(Boolean)) out += `${cells.join(' | ')}\n`;
      if (out.length > MAX_TEXT) return out;
    }
    out += '\n';
  }
  return out;
}
async function pdf(b) {
  const { getDocumentProxy, extractText } = await import('unpdf');
  const { text } = await extractText(await getDocumentProxy(new Uint8Array(b)), { mergePages: false });
  return text.join('\n\n');
}
export const TYPES = { pdf: 'PDF', docx: 'Word', xlsx: 'Excel', txt: 'Text', md: 'Text', csv: 'Table' };
export async function textOf(buffer, name) {
  const ext = String(name).toLowerCase().split('.').pop();
  if (['doc', 'xls'].includes(ext)) throw new Error('This is an old Word or Excel file. Please save it as .docx or .xlsx and upload it again.');
  if (!TYPES[ext]) throw new Error('Please use a PDF, Word (.docx), Excel (.xlsx) or text file.');
  const zip = buffer.length > 30 && buffer.readUInt32LE(0) === 0x04034b50, isPdf = buffer.subarray(0, 1024).includes('%PDF-');
  if ((ext === 'pdf') !== isPdf || ['docx', 'xlsx'].includes(ext) !== zip) throw new Error('The inside of this file does not match its name.');
  let t;
  try { t = ext === 'pdf' ? await pdf(buffer) : ext === 'docx' ? word(buffer) : ext === 'xlsx' ? excel(buffer) : buffer.toString('utf8'); }
  catch (e) { throw new Error(/^This/.test(e.message) ? e.message : 'This file could not be read. It may be damaged or locked with a password.'); }
  t = tidy(t);
  if (t.length < 40) throw new Error('There are no words in this file that can be read. A scanned picture of a page does not work.');
  return t;
}
