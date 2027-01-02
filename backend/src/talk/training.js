/**
 * Training the AI assistant. Two things happen here:
 *  1. Answers that were prepared for Vincent Kafula wait until he approves them.
 *     Only an approved answer becomes knowledge of the assistant.
 *  2. If an administrator switches it on, questions that had no answer are
 *     collected, without a name and without numbers, so that the office can
 *     write the next lesson. Visitors are told about this before they start.
 */
import { readFileSync } from 'fs';
import { createHash } from 'crypto';
import { kv } from '../db.js';

const LIST = JSON.parse(readFileSync(new URL('../data/trainingAnswers.json', import.meta.url), 'utf8')), byId = new Map(LIST.map(a => [a.id, a]));
// An answer that says "I" speaks for him as a person. He has to agree to each of these himself.
const OWN = /\b(I|me|my|myself)\b/;
for (const a of LIST) if (!a.open && OWN.test(a.text)) a.own = true;
const STATE = 'boz:talk:training', MISSED = 'boz:talk:missed', KEEP_DAYS = 90, now = () => new Date().toISOString();
const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const state = () => kv.get(STATE) || {};

export const list = () => { const s = state(); return LIST.map(a => ({ ...a, text: s[a.id]?.text || a.text, status: s[a.id]?.status || 'waiting', by: s[a.id]?.by || null })); };
export const approved = () => list().filter(a => a.status === 'yes');
export function decide(id, { status, text }, by) {
  const a = byId.get(id);
  if (!a || !['yes', 'no', 'waiting'].includes(status)) throw new Error('This answer was not found.');
  const t = text === undefined ? state()[id]?.text || a.text : str(text, 900);
  if (t.length < 10) throw new Error('Please write an answer.');
  kv.set(STATE, { ...state(), [id]: { status, text: t === a.text ? undefined : t, by, at: now() } });
}
/** Approves every waiting answer that follows the published plans. The open questions and those in his own name stay, each needs its own decision. */
export function approveReady(by) {
  const s = state(), add = {};
  for (const a of LIST) if (!a.open && !a.own && !s[a.id]) add[a.id] = { status: 'yes', by, at: now() };
  kv.set(STATE, { ...s, ...add });
  return Object.keys(add).length;
}

export const missed = () => { const from = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString(); return (kv.get(MISSED) || []).filter(m => m.last > from).sort((a, b) => b.count - a.count); };
export function miss(question, key) {
  const q = str(question, 200).replace(/\S+@\S+/g, '[email]').replace(/(\d[\s/-]?){5,}/g, '[number] ').trim();
  if (!key || q.length < 6) return;
  const id = createHash('sha256').update(key).digest('hex').slice(0, 12), all = missed(), old = all.find(m => m.id === id);
  kv.set(MISSED, [...all.filter(m => m.id !== id), { id, question: old?.question || q, count: (old?.count || 0) + 1, last: now() }].sort((a, b) => b.last.localeCompare(a.last)).slice(0, 500));
}
export const forgetMissed = (id) => kv.set(MISSED, id ? missed().filter(m => m.id !== id) : []);
