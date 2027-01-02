/**
 * The outside services of the AI assistant. Each kind can be replaced here
 * without touching the rest: the brain that writes an answer, the voice, and
 * the moving face. Keys are read from the server's environment only.
 *
 * Before you add a service, read its rules about politics. In January 2027
 * OpenAI, HeyGen and ElevenLabs did not allow campaign use, so they are not here.
 */
const env = (k) => process.env[k] || '';
const fail = (what, r, text) => { console.error(`[talk] ${what} ${r.status} ${String(text).slice(0, 300)}`); return new Error(`${what} answered ${r.status}`); };

// ─── The brain ───────────────────────────────────────────────────────────────
const claude = {
  name: 'Claude by Anthropic', ready: () => !!env('ANTHROPIC_API_KEY'), model: () => env('TALK_MODEL') || 'claude-haiku-5-5',
  // US dollars for one million tokens, for the estimate in the dashboard.
  price: () => ({ in: Number(env('TALK_PRICE_IN')) || 0.1, out: Number(env('TALK_PRICE_OUT')) || 0.5 }),
  /** Gives the answer piece by piece through `onText`, so that the voice can start with the first sentence. */
  async write({ system, messages, maxTokens, signal }, onText) {
    const r = await fetch(`${env('ANTHROPIC_API_URL') || 'https://api.anthropic.com'}/v1/messages`, {
      method: 'POST', signal, headers: { 'x-api-key': env('ANTHROPIC_API_KEY'), 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: this.model(), max_tokens: maxTokens, system, messages, stream: true }),
    });
    if (!r.ok) throw fail('Claude', r, await r.text());
    const usage = { in: 0, out: 0 };
    for await (const e of events(r.body)) {
      if (e.type === 'message_start') usage.in = e.message?.usage?.input_tokens || 0;
      if (e.type === 'message_delta') usage.out = e.usage?.output_tokens || usage.out;
      if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') onText(e.delta.text);
      if (e.type === 'error') throw new Error(`Claude: ${e.error?.type}`);
    }
    return usage;
  },
};
/** Reads server-sent events. */
export async function* events(body) {
  const d = new TextDecoder();
  let rest = '';
  for await (const chunk of body) {
    rest += d.decode(chunk, { stream: true });
    const lines = rest.split('\n');
    rest = lines.pop();
    for (const l of lines) if (l.startsWith('data:') && l.trim() !== 'data: [DONE]') { try { yield JSON.parse(l.slice(5)); } catch { /* a comment or an empty line */ } }
  }
}

// ─── The voice ───────────────────────────────────────────────────────────────
// Without this, the visitor's own browser speaks with a standard voice.
// tools/voice-server is a small server that speaks with an authorised copy of Vincent Kafula's voice.
const ownVoice = {
  name: 'Own voice server', ready: () => /^https?:\/\//.test(env('VOICE_SERVER_URL')) && !!env('VOICE_SERVER_KEY'),
  async speak({ text, language, speed }) {
    const r = await fetch(`${env('VOICE_SERVER_URL').replace(/\/$/, '')}/speak`, { method: 'POST', signal: AbortSignal.timeout(25_000), headers: { Authorization: `Bearer ${env('VOICE_SERVER_KEY')}`, 'content-type': 'application/json' }, body: JSON.stringify({ text, language, speed }) });
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !type.startsWith('audio/')) throw fail('The voice server', r, type);
    return { type, body: Buffer.from(await r.arrayBuffer()) };
  },
};

// ─── The moving face ─────────────────────────────────────────────────────────
// Tavus allows political use only with its written permission (its Acceptable Use Policy, 4.7).
// The dashboard therefore asks an administrator to confirm that permission before this can be switched on.
const HOSTS = /^https:\/\/([a-z0-9-]+\.)*(daily\.co|tavus\.io)\//;
const tavus = {
  name: 'Tavus', ready: () => !!(env('TAVUS_API_KEY') && env('TAVUS_PAL_ID') && env('TAVUS_FACE_ID') && env('TALK_VIDEO_KEY')),
  perMinute: () => Number(env('TAVUS_PRICE_MINUTE')) || 0.37,
  async call(path, body) {
    const r = await fetch(`${env('TAVUS_API_URL') || 'https://tavusapi.com'}/v2${path}`, { method: 'POST', signal: AbortSignal.timeout(20_000), headers: { 'x-api-key': env('TAVUS_API_KEY'), 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
    const text = await r.text();
    if (!r.ok) throw fail('Tavus', r, text);
    try { return JSON.parse(text); } catch { return {}; }
  },
  async start({ greeting, seconds }) {
    const c = await this.call('/conversations', { pal_id: env('TAVUS_PAL_ID'), face_id: env('TAVUS_FACE_ID'), conversation_name: 'Website visitor', custom_greeting: greeting, require_auth: true, max_participants: 2, properties: { max_call_duration: seconds, participant_left_timeout: 10, participant_absent_timeout: 60, enable_recording: false, enable_closed_captions: true } });
    const url = c.conversation_url || c.room_url || '';
    if (!HOSTS.test(url) || !c.conversation_id) throw new Error('Tavus gave no usable address');
    return { id: c.conversation_id, url: c.meeting_token ? `${url}${url.includes('?') ? '&' : '?'}t=${encodeURIComponent(c.meeting_token)}` : url };
  },
  end(id) { return this.call(`/conversations/${encodeURIComponent(id)}/end`); },
};

export const brain = claude, voice = ownVoice, video = tavus;
