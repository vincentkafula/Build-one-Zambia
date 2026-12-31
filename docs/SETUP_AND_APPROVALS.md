# Setup, approvals and technical notes

## What only the party can do

| What | Where | Then |
|---|---|---|
| Safe storage key | Any long random text (40 characters or more) | `SECRETS_KEY` on the Backend service in Railway |
| Facebook and Instagram | developers.facebook.com, new app of type Business. Instagram must be a professional account linked to the Facebook Page | `META_APP_ID`, `META_APP_SECRET` |
| Threads | developers.facebook.com, use case "Access the Threads API" | `THREADS_APP_ID`, `THREADS_APP_SECRET` |
| Writing assistant | console.anthropic.com, a key and a payment card | `ANTHROPIC_API_KEY` |
| Database backups | Railway, the Postgres service, Backups: switch on a daily backup | Nothing |

Return addresses to enter in the Meta apps:
- `https://www.bozplans.org/make-server-8fca9621/social/callback/meta`
- `https://www.bozplans.org/make-server-8fca9621/social/callback/threads`

Permissions to ask for: `pages_show_list`, `pages_manage_posts`, `pages_read_engagement`, `read_insights`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, and for Threads `threads_basic`, `threads_content_publish`, `threads_manage_insights`. An app that is used only by its own administrators, for accounts the party owns, needs Standard Access, which Meta gives without a review. The app must be switched to Live: posts made in Development mode are seen only by people with a role in the app. If Meta still asks for App Review or Business Verification, the party has to send its documents.

## Not possible, because of the platforms' rules
- **WhatsApp Business Platform**: political parties, politicians, candidates and campaigns may not use it (whatsappbusiness.com/policy, "Policy on Government and Political Use"). The website assistant does the same work.
- **TikTok Content Posting API**: tools that post to accounts of the team that runs them are not accepted, and logos may not be added (developers.tiktok.com/doc/content-sharing-guidelines). Posts are prepared here and posted by hand.

## Left out on purpose
- **Pictures made by AI**: realistic made-up pictures of leaders, crowds or projects could mislead voters. The studio works with the party's own photos.
- **Database fields encrypted one by one**: account access and two-step keys are encrypted. Membership data is protected by login, roles and Railway's own storage. Encrypting it separately needs a key that, if lost, loses all members. Decide this with your technical and legal advisers.

## To decide with a lawyer
Registration with the Data Protection Commissioner, and permission to keep sensitive data outside Zambia (Data Protection Act 2021, sections 70 and 71). Platform and electoral rules also change near an election.

## How it works
- `backend/src/social/`: `posts.js` (states, checks, queue), `platforms.js` (Facebook, Instagram, Threads), `facts.js` (approved information), `ai.js` (writing), `media.js` (files, designs), `vault.js` (encryption).
- `backend/src/assistant.js` (website assistant), `stock.js`, `reports.js`, `mfa.js`, `campaigns.js`.
- Data stays in the existing `boz_kv` table. Pictures and videos are in a new table, `boz_media`, which the server creates by itself. There is nothing to migrate by hand.
- The queue runs every 10 seconds and is saved after every step, so it continues after a restart. If the answer to the last step is lost, a person has to look. It never posts again by itself.
- Our own daily limits: 25 on Facebook, 25 on Instagram, 50 on Threads.
- Conversations with the assistant are deleted after 90 days.

## Deploying
A merge into `main` deploys both services on Railway. Tests: `cd backend && npm test`.
To go back, redeploy the version before it in Railway. Saved data is not harmed.

## Tests, 30 December 2026
All platform, email and AI calls were answered by stand-ins on the test computer. **Nothing was tried on a real social media account**, because none is connected yet.
- Automatic tests: approval cannot be skipped, a change cancels approval, one publication per platform, lost answers, restarts, limits, repeated posts, unknown numbers, encrypted access, applications with and without consent, one application per phone number, card only after approval, stock, two-step codes.
- In a browser: design to published post, video, application to downloaded card, office answer, reports in three formats, two-step login, on computer and phone.
- Security: administration addresses refuse visitors without a login, files are checked by their content, sign-in links from platforms work once.
- An independent security test by a specialist is still advised before an election.
