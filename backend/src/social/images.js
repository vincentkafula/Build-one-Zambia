/**
 * Pictures from our own website for automatic posts, chosen by subject. All of
 * them are illustrations, so every post that carries one says so.
 */
import { readFileSync } from 'fs';
import { kv } from '../db.js';
import * as media from './media.js';

const LIST = JSON.parse(readFileSync(new URL('../data/siteImages.json', import.meta.url), 'utf8'));
const KEY = 'boz:site-images', USED = 'boz:site-images:used', REST_HOURS = 48;
export const NOTE = 'The picture is an illustration, not a finished project.';
export const all = () => (kv.get(KEY) || []).filter(i => media.get(i.id));

/** Puts the website's pictures in the library once. */
export async function seed() {
  const have = kv.get(KEY) || [];
  for (const i of LIST) {
    if (have.some(h => h.file === i.file)) continue;
    const m = await media.add(readFileSync(new URL(`../../assets/social/${i.file}`, import.meta.url)), 'image/jpeg', { name: `Website: ${i.name}`, width: i.width, height: i.height, credit: 'Illustration from the Build One Zambia website' }, 'website');
    have.push({ file: i.file, id: m.id, name: i.name, topics: i.topics, illustration: true });
    kv.set(KEY, [...have]);
  }
}
export function setTopics(id, { topics, illustration }, known) {
  const m = media.get(id);
  if (m?.mime !== 'image/jpeg') throw new Error('Please choose a JPG picture from the library.');
  const t = (Array.isArray(topics) ? topics : []).filter(x => known[x]), rest = (kv.get(KEY) || []).filter(i => i.id !== id), old = (kv.get(KEY) || []).find(i => i.id === id);
  kv.set(KEY, t.length ? [...rest, { file: old?.file || '', id, name: m.name, topics: t, illustration: illustration !== false }] : old?.file ? [...rest, { ...old, topics: [] }] : rest);
}
/** A fitting picture that has rested for two days, the longest rested first. Otherwise none. */
export function pick(topic, now = Date.now()) {
  const used = kv.get(USED) || {};
  return all().filter(i => i.topics.includes(topic) && (used[i.id] || 0) < now - REST_HOURS * 3_600_000).sort((a, b) => (used[a.id] || 0) - (used[b.id] || 0))[0] || null;
}
export const markUsed = (id, now = Date.now()) => kv.set(USED, { ...(kv.get(USED) || {}), [id]: now });
