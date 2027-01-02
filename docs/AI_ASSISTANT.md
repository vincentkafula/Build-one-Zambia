# The AI assistant visitors can speak with

An AI assistant that represents Vincent Kafula on www.bozplans.org. Visitors speak or write, and it answers by voice with subtitles. It always says that it is an AI.

## What it speaks about
Only what is possible for Zambia: the party's plans, work, farming, roads, energy, and ending the system of tenders to middlemen and foreign firms. It does not speak about other parties, their people or earlier governments, and it insults nobody. Articles that complain about the past are not in its knowledge, only the part that says what the party would do.

## What works without any key
- A spoken conversation in English. The visitor's browser turns speech into words. Speaking works in Chrome, Edge and Safari. Other browsers can write.
- **62 answers in the copied voice of Vincent Kafula.** The words are in `backend/src/data/talkAnswers.json` and the recordings in `frontend/public/voice`. `library.js` finds the right one, also when people ask it in other words. A recorded answer costs nothing.
- Other questions are answered in writing from the party's published plans, approved documents and ready answers, and his voice says that the answer is on the screen. If nothing fits, it says so and names the office.
- Visitors never hear the standard voice of their browser, unless an administrator switches "Speak only with the voice of Vincent Kafula" off.
- Interrupting, repeating, subtitles, text, full screen, limits, dashboard.

To change or add a recorded answer: change the text in `talkAnswers.json`, make the new recording with the voice server and put it in `frontend/public/voice`. The name of the file holds a mark of the text, and a test checks that every recording is there. Without a recording, write a ready answer in the dashboard. It comes first, in writing.

## What it says about other parties

- It may talk about the record of UNIP, the MMD, the PF and the UPND, and say why our plan is better.
- Every fact comes from our sourced articles or from the Promise Tracker. If a promise was kept, it says so when somebody asks.
- It criticises decisions and results, never the person, a tribe or the supporters. It calls nobody a thief.
- If a fact changes, correct the article or the tracker and the answer in `backend/src/data/talkAnswers.json`, and record that answer again. `say` holds the words as the voice has to read them.

## Training it, step by step

1. Dashboard, AI Assistant, Training. There are 316 prepared answers. None of them is used before it is approved.
2. "From your plans" follows what the party has published. Read them, then approve one by one or all together.
   "In your name" holds answers that say "I". Vincent Kafula approves each one himself.
3. "Your decision" has no published position of the party yet. Each one is approved alone.
4. Switch on "Questions it could not answer". Each week, write the answers to the questions asked most. Each answer works at once.
5. With `ANTHROPIC_API_KEY` the assistant uses what it learned for questions in any words. Without the key it only finds questions that are close to the prepared ones.

The lessons have no recording. They are shown in writing until he records them under My videos or a voice server is connected.

## The video conversation with his own recordings, step by step

This needs no other company and no key. Nothing in the picture is made by a computer.

1. Dashboard, AI Assistant, **My videos**. Use Chrome, Edge or Safari on a computer, in a quiet room with light on the face. Use the same place and clothes for all videos.
2. Record **Listening quietly**: 20 seconds without speaking. It is shown while a visitor speaks.
3. Record **Your welcome**, then as many answers as you like. The words stand next to the camera. Change them first if they do not sound like you. The saved words are the subtitles.
4. **Switch the video conversation on**. Visitors then see "Start video call".

- An approved lesson appears in the list too. If an approved answer is changed later, its old video is not used until it is recorded again.
- A question without a video is answered with the copied voice or in writing, and the picture stays quiet. The label on the picture always says which of the two it is.
- The videos are in the table `boz_media`, at most 30 MB each and 1.5 GB together. Watch the size of the database volume in Railway.
- Code: `backend/src/talk/clips.js`, `frontend/src/app/components/talk/clips.ts`, `frontend/src/app/components/OwnVideos.tsx`.

## What needs a service
| What | Service | How to switch it on | Cost, January 2027 |
|---|---|---|---|
| Natural conversation, follow-up questions, other languages | Claude by Anthropic | `ANTHROPIC_API_KEY` on the backend in Railway | about $0.0005 an answer with Haiku 5.5, so about $0.50 for 1,000 answers |
| The copied voice for every other answer | our own voice server, `tools/voice-server` | rent a computer with an NVIDIA card (8 GB), start the server behind https, set `VOICE_SERVER_URL` and `VOICE_SERVER_KEY` | the rent of the computer. Check the price of the hosting company |
| A live video call, the face moves while it speaks | Anam | `ANAM_API_KEY`, see below | $12 a month with 50 minutes and one call at a time, $49 with 250 minutes and three calls at a time, more minutes $0.14 to $0.16 each |
| Another service for the face | Tavus | see below | $0.32 to $0.37 a minute, plus the plan |

### The live video call with Anam, step by step
1. Open an account at lab.anam.ai. The free plan has 30 minutes a month for testing. A public website needs a paid plan.
2. In Anam, switch recordings off, so that no call is kept there.
3. Make an API key. In Railway, open the **backend** service, Variables, and add `ANAM_API_KEY`. Never send the key to anybody and never put it in the website code.
4. In the dashboard under AI Assistant, Voice and face: **I confirm this**, then **Make my moving face**, then **Switch the video call on**.

How it works: the browser of the visitor turns his voice into words, our server finds the answer, and the recording in Vincent Kafula's voice goes to Anam, which sends back the moving face. Anam gets neither the microphone nor the camera of the visitor. If the minutes are used up, too many people call at once or the connection drops, the conversation goes on with the voice and the photo. The limit "video minutes a month" in the dashboard protects the bill.

Rules, read on 2 January 2027 (anam.ai/acceptable-use-policy): no stock actors in political campaigns, no propaganda or disinformation, and visitors must be told that it is an AI. A person's own face in a campaign is not mentioned. Ask Anam in writing, so that the account is not closed later.

The face is made from `frontend/public/images/vincent-kafula-video.jpg`. A sharp new photo (square, at least 1152 x 1152, head, shoulders and chest, mouth closed, no hands, plain background) gives a better picture.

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

## If Claude does not answer
Overview, **Test it now** shows the reason in plain words, for example that the account has no credit. While it fails, the assistant answers from the approved answers and pages, and tries Claude again after five minutes.

## Safety
- Keys stay on the server. Each conversation has its own random code that ends with it.
- The copied voice says only sentences the assistant has just said, so nobody can make it say something else.
- It makes no promises or agreements, asks for no private numbers, sends voting questions to the Electoral Commission, and does not predict results.
- Words of visitors are not kept. An administrator can change that, and then each visitor must also agree.
- Limits for time, questions and dollars. When the money is used up, it goes on for free from the website's pages.

## What nobody has tested yet
- Claude, Anam, Tavus and the voice server with real keys. Stand-ins answered on the test computer.
- Real microphones, real loudspeakers, real iPhones and Android phones, and noisy places.
- Any language other than English. Each one stays off until somebody who speaks it has tested it.
- Bemba, Nyanja, Tonga and Lozi cannot be spoken, because browsers do not offer them. They work in writing when Claude is connected.
