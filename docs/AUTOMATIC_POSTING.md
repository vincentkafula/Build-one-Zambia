# Automatic posting, content library, promise tracker and news watch

Dashboard, Admin Panel, Social Media.

## Start
1. **Accounts and setup**: press "Use this one" for the right Facebook Page. Disconnect accounts that are not the party's.
2. **Promise tracker**: 14 checks are prepared from public sources. Open the sources, then press "I checked it, confirm". Unconfirmed checks are not shown or posted.
3. **Automatic posting**: press "Turn on". It is off until you do.

## How it works
- Five posts a day at 06:00, 10:00, 13:00, 17:00 and 20:00, Zambian time. You can choose up to 12 times. Each post is planned up to an hour ahead and shows on the calendar.
- It runs on the server. No browser has to be open. After a restart it continues, and one time never gives two posts.
- Messages come from the content library. No paid writing assistant is needed.
- A message is not used again within a year. A picture rests for two days.
- Facebook is tried again up to four times. If the answer was lost, a person must look, because a second try could post twice.
- **Emergency stop** holds everything, also posts you planned by hand.

## What may go out without a person
| Kind | Goes out by itself |
| --- | --- |
| The party's published plans | Yes |
| Exact words of a manifesto promise, with page | Yes |
| World Bank figures, with year | Yes |
| Your own message with a source | Yes |
| Promise check (a judgement) | After a person confirms it, for 180 days |
| Newspaper story | After a person presses "Use in a post" |
| Anything without a source | Never |

If a check that was already posted gets another result, a correction goes out by itself.

## How long the messages last
More than 1,825 different messages ship with the website: five a day for 365 days. They are 764 single messages, 31 for special days in 2027, the party's plans, the manifesto promises, 580 questions to the 116 districts, 226 to the constituencies (with figures from the 2026 voter register) and 45 for the shop. No message is used twice within a year. At 12 a day they last about five months. You get an email when less than 3 days are left. After that posting pauses, it does not repeat itself. Add more: check more promises, release news, or import a CSV file (up to 100,000 messages in one file; tested with 100,000 in PostgreSQL).

## Settings on the server (all optional)
`ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `AI_PROVIDER`, `AI_MONTHLY_BUDGET` (US dollars, default 10, also in the dashboard), `AI_PRICE_IN` and `AI_PRICE_OUT` (US dollars for one million tokens, used only for the estimate), `AI_DAILY_LIMIT`.

## Costs
Content library, news feeds, World Bank figures and Facebook posting: no fee. Writing assistant: paid, only if connected. PostgreSQL and hosting: your Railway plan.

## Outside services
Facebook Graph API; news feeds of Lusaka Times, News Diggers and Zambia Monitor; World Bank API (data under CC BY 4.0).

## Limits
- Rules sort the news by words. They make mistakes, so read a story before you release it.
- The website cannot judge promises by itself. A person must do that, with evidence.
- ZamStats, the Bank of Zambia, Parliament and the Auditor General have no feed we could find. Add their figures by hand.
- Reading a manifesto works only when the PDF holds text, not scanned pictures. Correct the found sentences before you add them.
- X costs money, YouTube needs a review by Google, WhatsApp Business does not accept political parties, TikTok is posted by hand.
- Twelve posts a day is a lot. If Facebook warns the Page or people hide the posts, choose fewer times.
- With the writing assistant connected, it writes posts and translations. Summaries of news and manifesto analysis by it are not built yet.
- Database backups: switch on daily backups for PostgreSQL in Railway.

## Long messages

- `backend/src/data/longMessages.json` holds the long messages: what was promised, what happened, and our plan, each with sources.
- "Long messages each day" in the dashboard sets how many go out (4 at the start). They take the best reading times of the day. The other times keep the short messages.
- A message with an `until` date is not posted after that day, because its facts would be old.
- The promises of the UPND manifesto for 2026 to 2031 are in the promise tracker without a judgement. Short posts are not made from them.
