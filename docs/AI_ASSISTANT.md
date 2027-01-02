# The AI assistant visitors can speak with

An AI assistant that represents Vincent Kafula on www.bozplans.org. Visitors speak or write, and it answers by voice with subtitles. It always says that it is an AI.

## What works without any key
- A spoken conversation in English: the visitor's browser turns speech into words and speaks the answer with its own standard voice. Speaking works in Chrome, Edge and Safari. Other browsers can write.
- Answers taken word for word from the party's published pages, approved information, approved documents and ready answers. If nothing fits, it says so and gives the office's contact details.
- Interrupting, repeating, subtitles, text, full screen, limits, dashboard.

## What needs a service
| What | Service | How to switch it on | Cost, January 2027 |
|---|---|---|---|
| Natural conversation, follow-up questions, other languages | Claude by Anthropic | `ANTHROPIC_API_KEY` on the backend in Railway | about $0.0005 an answer with Haiku 5.5, so about $0.50 for 1,000 answers |
| The copied voice of Vincent Kafula | our own voice server, `tools/voice-server` | rent a computer with an NVIDIA card (8 GB), start the server behind https, set `VOICE_SERVER_URL` and `VOICE_SERVER_KEY` | the rent of the computer. Check the price of the hosting company |
| A face that moves its lips | Tavus | see below | $0.32 to $0.37 a minute, plus the plan |

### Tavus, step by step
1. Ask Tavus in writing for permission to use its service for a political party. Its Acceptable Use Policy (4.7) requires this. Do not pay before you have the answer.
2. Make a face from a video of Vincent Kafula. He must give his consent in the way Tavus asks for.
3. Make a PAL. In its LLM layer set `model` to `boz-assistant`, `base_url` to `https://www.bozplans.org/make-server-8fca9621/talk/brain` and `api_key` to the same long random text as `TALK_VIDEO_KEY`.
4. On the backend set `TAVUS_API_KEY`, `TAVUS_PAL_ID`, `TAVUS_FACE_ID` and `TALK_VIDEO_KEY`.
5. In the dashboard under AI Assistant, Voice and face: confirm the permission and switch the moving face on.

If Tavus gives rooms on another address than `tavus.daily.co`, change the microphone permission in `frontend/server.js`.

## Why not the other services
Their rules did not allow a political party's public assistant when we checked on 2 January 2027:
- **OpenAI**: no public chatbots for political campaigning (help.openai.com, article 20001255).
- **HeyGen**: no political campaigning (heygen.com/terms, heygen.com/moderation-policy).
- **ElevenLabs**: its election update of 2024 bans campaigning and the voices of candidates. Check its rules again before you use it.

Rules change. Read them before every new service.

## How it works
- `backend/src/talk/talk.js`: conversations, rules, limits, counting. `knowledge.js`: what it knows and how it finds it. `extract.js`: reads documents. `providers.js`: the outside services, each one replaceable.
- `frontend/src/app/components/talk/`: the window (`TalkAssistant.tsx`) and the microphone and voice (`speech.ts`). Dashboard: `AiAssistantAdmin.tsx`.
- There is no new database table and nothing to migrate. Settings, documents and daily numbers are in `boz_kv`.
- **No vector database.** The website is a few hundred short texts. A word search (BM25) finds them in a few milliseconds and costs nothing. With thousands of long documents, change `search` in `knowledge.js` to pgvector.
- **No WebRTC of our own.** The browser listens and speaks by itself, and answers arrive as a stream. WebRTC comes with the moving face.

## Safety
- Keys stay on the server. Each conversation has its own random code that ends with it.
- The copied voice says only sentences the assistant has just said, so nobody can make it say something else.
- It makes no promises or agreements, asks for no private numbers, sends voting questions to the Electoral Commission, and does not predict results.
- Words of visitors are not kept. An administrator can change that, and then each visitor must also agree.
- Limits for time, questions and dollars. When the money is used up, it goes on for free from the website's pages.

## What nobody has tested yet
- Claude, Tavus and the voice server with real keys. Stand-ins answered on the test computer.
- Real microphones, real loudspeakers, real iPhones and Android phones, and noisy places.
- Any language other than English. Each one stays off until somebody who speaks it has tested it.
- Bemba, Nyanja, Tonga and Lozi cannot be spoken, because browsers do not offer them. They work in writing when Claude is connected.
