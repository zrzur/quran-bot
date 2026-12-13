# Quran bot for Zrzur

A Quran bot for Zrzur servers, in seven languages (English, Arabic, German, French, Spanish,
Russian, Simplified Chinese). Every server sets it up for itself.

- **A whole Quran server in one command.** `/setup server` turns the server it is run in into a
  Quran server: rooms for videos, the ayah of the day, azkar, duas and prayer times, a room where
  members send their own clips (made into Quran videos), the recitation panel and its 24-hour
  voice room, a hidden review room and a "Video reviewer" role, all switched on, with a welcome.
  Run again, it adds only what is missing.
- **Two languages in one server.** `/setup server second:English` gives each language its own
  rooms and a role. Members pick their language in the server's lobby and then see
  only that language's rooms. Posts, the adhan, the panel, video replies and command answers all
  come in that language; the recitation room is shared.
- **More than one voice.** Helper bots (`QURAN_HELPER_TOKENS`) are only voices: the main bot
  sends a free one to a Quran room when someone comes in, and frees it a minute after the room
  empties. Each other language's 24-hour room has one, and every language a listening room.
  `/quran start` in a second room while the bot recites elsewhere takes a helper too.
- **Or just the recitation.** `/setup create` makes a *Holy Quran* category with a
  read-only text room for the live panel and a listen-only voice room, and starts the recitation.
- **A live panel** pinned in a text room: the surah now reciting, since when, its ayahs, juz and
  place of revelation, the reciter, the room, the volume and what comes next. It updates by
  itself and comes back if deleted. Buttons: previous, start/stop, next, quieter, louder, a
  reciter menu, choose a surah by name or number, read the surah in the mushaf, join the room.
- **Recitation in voice, around the clock.** Surah after surah from Al-Fatihah to An-Nas,
  then the whole Quran again. Five well-known reciters, the whole mp3quran.net catalogue
  (about 300 recordings of 245 reciters, every riwaya), or one of 177 live Quran radios.
  It reconnects by itself and, after a restart, carries on from the second where it stopped.
- **The Quran text.** Any ayah in Uthmani script with a translation in the reader's language,
  Tafsir al-Muyassar, the next and previous ayah, its recitation and its page.
- **Search** in Arabic (diacritics and letter forms ignored) or in the translation.
- **The Madinah mushaf**, all 604 pages, page by page or straight to a page or an ayah.
- **Azkar** of Hisn al-Muslim, all 132 chapters, with how many times to say each and its
  recording; **duas** from the Quran; the **99 names** of Allah; a **tasbih** counter.
- **Prayer times** for any city, the next prayer, and the **Hijri date**.
- **Automatic posts** (moderators): azkar, duas or an ayah with its image every 15 minutes to
  24 hours, adhan notices for a city, and the morning and evening azkar after Fajr and Asr,
  each in its channel, with an optional role to mention.
- **A quiz** made from the Quran (which surah is this ayah from, complete the ayah, how many
  ayahs, Makkah or Madinah, the order of a surah), with points and a leaderboard per server.

**One language per server.** `/setup language` (Arabic until changed) sets the language of
everything the bot writes in that server: replies, the panel, cards, automatic posts. Nothing
mixes: surah, reciter, riwaya and radio names come from mp3quran.net in each language; the
Hisn al-Muslim chapter titles, the meanings of the 99 names and the calculation methods were
translated for this bot; the English meaning of a dhikr shows only in English (the source has
no other). In direct messages the bot follows the person's app language.

**Image posts.** The automatic posts (ayahs of the hour, azkar, duas, the morning and evening
azkar, adhan notices and the Friday posts) come as a picture: the text in the calm sky of a nature
photo, the meaning in the server's language under the ayah, the reference in brackets and the
surah or the post's name at the foot. The adhan's photo follows the hour. Commands and the panel
answer in text. Arabic is set in Amiri (Scheherazade New for the Uthmani text: it places every mark), the
other languages in Noto Sans (Noto Serif for the meanings on the videos) (Noto Sans CJK for Chinese, installed in the Docker image). Photos: `assets/photos`
(Unsplash licence, listed in its README).

**Friday.** `/jumuah setup` posts in a channel, at the city's times: Surat Al-Kahf half an hour
after sunrise, the sunnahs of Friday an hour before the Friday prayer, and the hour of answered
prayer an hour before Maghrib. With `khutbah:true` the voice room plays Saudi Quran Radio live
from a little before Makkah's Dhuhr until the prayer is over (the Friday khutbah and prayer of
Masjid al-Haram), then goes on with the recitation where it stopped.

**Status.** The bot's status line shows the surah and reciter playing, the live Friday prayer,
or how many voice rooms it recites in. Zrzur shows bots a status text, not an activity.

## Commands

Everyone may read, search, use the azkar, the prayer times, the tasbih and play the quiz.
Starting, stopping and changing the recitation, stopping a quiz and `/setup` need the
**Manage Channel** permission. Most answers take `private:true` to show them only to you.

| Command | Does |
|---|---|
| `/quran start channel:` | join the voice channel and recite (the channel is remembered) |
| `/quran stop` | stop and leave (stays stopped after a restart) |
| `/quran surah surah:` | play a surah (type its name or number) |
| `/quran reciter who:` | any reciter of the catalogue, or several in turn |
| `/quran radio station:` | a live Quran radio instead of the surahs |
| `/quran next`, `/quran previous` | next or previous surah |
| `/quran volume percent:` | 0–100, heard at once |
| `/quran now` | what plays now |
| `/quran 247 on:` | start again after An-Nas (default) or stop there |
| `/ayah show surah: ayah:`, `/ayah random` | an ayah with its translation; buttons for tafsir, next, previous, listen, page |
| `/tafsir surah: ayah:` | the ayah with Tafsir al-Muyassar |
| `/search query:` | ayahs that contain the words |
| `/mushaf page:` or `surah:` | the Madinah mushaf at a page; buttons to turn pages or jump |
| `/azkar chapter:` | a chapter of Hisn al-Muslim (morning and evening if left empty) |
| `/duas` | duas from the Quran |
| `/names` | the 99 names of Allah |
| `/tasbih dhikr:` | a counter for a dhikr, goal 33 |
| `/prayer city: country: method:` | today's prayer times and the next prayer |
| `/hijri` | today's Hijri date (Umm al-Qura) |
| `/jumuah show` | the sunnahs of Friday, with buttons to read and hear Al-Kahf |
| `/quiz start rounds: seconds:`, `/quiz stop` | a quiz in this channel; the first right answer wins a point |
| `/quiz points user:`, `/quiz top` | points and the leaderboard of this server |
| `/setup azkar`, `/setup duas`, `/setup ayat` `channel: every: role:` | automatic posts (a first one is sent at once) |
| `/setup adhan channel: city: country: method: role: morning_evening:` | adhan notices, and morning and evening azkar |
| `/jumuah setup channel: city: country: role: khutbah:`, `/jumuah stop` | Friday posts, and the live Friday prayer from Makkah in the voice room |
| `/setup server city: country:` | the whole Quran server: rooms, reviewer role, features, welcome (adhan for Makkah unless a city is given) |
| `/setup create everyone:` | the Quran category, its panel room and 24/7 voice room, all at once |
| `/setup panel channel: everyone:` | the live panel in a text channel you choose (`everyone`: anyone may use its buttons) |
| `/setup off feature:`, `/setup language`, `/setup show` | turn a post off, the posts' language, all settings |
| `/help` | all commands |

## Set up

1. In the Zrzur developer portal, create a bot and copy its token.
2. Invite the bot to your server. In the voice channel it needs **View Channel**, **Connect**
   and **Speak**; in the channels it posts to, **View Channel** and **Send Messages**.
   Use a normal voice channel: on a stage only speakers are heard, and a "room maker"
   channel makes a new room for whoever joins.
3. On a machine that is always on (a VPS):

   ```sh
   cp .env.example .env        # fill in ZRZUR_BOT_TOKEN
   docker compose up -d --build
   docker compose logs -f
   ```

4. In your server: `/setup server` for everything (needs Manage Channels, Manage Roles and
   Manage Permissions), or `/setup create` for the recitation alone (needs the bot to have Manage Channels and Manage
   Permissions), or `/quran start channel:<voice channel>` and `/setup panel channel:<text channel>`
   in rooms you already have. Then `/setup …` as you like.

Docker restarts the bot if it crashes or the machine reboots (`restart: unless-stopped`).
Per playing server: about 10–15 % of one CPU core (MP3 decode, Opus encode) and 64 kbit/s out.

Without Docker: Node.js 22.13 or newer and FFmpeg on the `PATH`, then `npm ci && npm start`.

### Settings (`.env`)

| Name | |
|---|---|
| `ZRZUR_BOT_TOKEN` | required |
| `ZRZUR_API_URL`, `ZRZUR_WS_URL` | only for a self-hosted or local Zrzur |
| `QURAN_DATA_DIR` | settings, points and the text cache; `/data` in Docker |
| `QURAN_STATUS_LANG` | language of the status text, default `ar` |
| `QURAN_SYNC_COMMANDS` | `0` to not register the slash commands |
| `FFMPEG_PATH` | if FFmpeg is not on the `PATH` |
| `QURAN_MUSHAF_PAGES` | another copy of the mushaf pages: `{page}` or `{page3}` (e.g. `https://quran.ksu.edu.sa/png_big/{page}.png`) |
| `QURAN_APP_URL` | web app address for the panel's "join the room" link, default `https://app.zrzur.com` |
| `QURAN_IMAGE_PROXY` | `none` to send page and ayah images without the white background of wsrv.nl |
| `QURAN_CHANNEL_ID` | only for bots set up with version 0.1: its voice channel and `state.json` are taken over once |

Everything else is chosen in the server with `/quran` and `/setup` and kept in
`quran-bot.sqlite` in the data folder.

## Quran videos for social media

**Every day, by itself** (`src/daily.js`): at `VIDEO_TIMES` the bot makes a video from a short,
whole passage (`src/passages.js`), the next reciter in turn and nature footage, posts it in a
Zrzur review channel with Publish / Make another / Skip, and publishes it on Instagram, TikTok
(and YouTube) when a reviewer presses Publish. Setting up the accounts and the keys, step by
step: [docs/SOCIAL-SETUP.md](docs/SOCIAL-SETUP.md).

The bot can make short Quran videos for TikTok, Instagram Reels and YouTube Shorts: nature footage
(or one of its photos), the camera pushing in slowly, the footage's own sound dropped and a
recitation in its place, each ayah written on the video while it is recited (the Uthmani text,
the meaning under it, the reference). 1080x1920, 30 fps, under a minute.

    node src/video-cli.js --surah 94 --from 1 --to 8 --bg assets/photos/sea.jpg --lang en --out out.mp4

`--bg` takes a video or an image, `--reciter` one of `ar.alafasy`, `ar.husarymujawwad`,
`ar.minshawimujawwad`, `ar.abdulbasitmurattal`, `ar.mahermuaiqly`, `--brand` the name under each ayah (default `zrzur.com`, `none` for nothing),
small under each ayah. The caption for the post is written next to the video (`out.txt`). In Docker:
`docker run --rm -v quran-data:/data -v "$PWD/out:/out" zrzur-quran-bot node src/video-cli.js ... --out /out/x.mp4`.

**Footage.** With `COVERR_API_KEY` (coverr.co/developers), `PEXELS_API_KEY` (pexels.com/api)
and/or `PIXABAY_API_KEY` (pixabay.com/api/docs), all free, the bot takes calm nature clips from
them in turn, portrait first, no people, never AI-made; without keys, its photos. Coverr asks to
be credited: the caption names it. Never from
YouTube, TikTok or Instagram: their terms forbid it and the videos belong to their makers.

**Publishing** (`src/social.js`), each platform on only when its keys are set. The accounts and
the developer apps are made by a person; the keys go into `.env`, never into a chat or the repo.

| Platform | Keys | Note |
|---|---|---|
| YouTube Shorts | `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`, `YOUTUBE_PRIVACY` | private until the Google app is verified |
| TikTok | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REFRESH_TOKEN`, `TIKTOK_PRIVACY` | private (`SELF_ONLY`) until TikTok audits the app |
| Instagram Reels | `INSTAGRAM_USER_ID`, `INSTAGRAM_TOKEN` | a professional account linked to a Facebook page |

## Sources

Read from these services; nothing of them is shipped with the bot except the fonts Amiri, Scheherazade New (SIL Global), Noto Sans and Noto Serif, all under the SIL Open Font License 1.1 (`assets/fonts/OFL.txt`, `OFL-ScheherazadeNew.txt`, `OFL-NotoSans.txt`, `OFL-NotoSerif.txt`). The city suggestions use `assets/cities.json`, made from GeoNames (geonames.org, CC BY 4.0): cities of 100,000 people and more, with their names in Arabic, Russian and Chinese. Texts are downloaded once
and kept in the data folder.

| What | From |
|---|---|
| Quran text (Uthmani, simple), translations, Tafsir al-Muyassar | api.alquran.cloud |
| Translations | Saheeh International (en), Bubenheim & Elyas (de), Hamidullah (fr), Cortés (es), Kuliev (ru), Ma Jian (zh) |
| Recitations; reciter, riwaya, radio and surah names in seven languages | mp3quran.net |
| Ayah recitation and ayah images | cdn.islamic.network |
| Mushaf pages | files.quran.app (King Fahd Complex pages of Quran for Android), on a white background by wsrv.nl |
| Azkar, their recordings | hisnmuslim.com (Arabic, and an English meaning shown on English servers) |
| Prayer times, the 99 names | api.aladhan.com |
| Hijri date | the Umm al-Qura calendar built into Node.js |

## How it works

```
mp3quran.net MP3 ──► FFmpeg (48 kHz mono PCM) ──► @livekit/rtc-node AudioSource ──► Zrzur voice (LiveKit)
                                                        ▲
             @zrzur/sdk: sign-in, slash commands, buttons, forms, posts, status, voice ticket
```

## A whole Quran server

Any server that adds the bot can run `/setup server` (a member who may manage the server). The
bot makes, in that server's language: the rooms (welcome, Quran videos, ayah of the day, azkar,
duas, prayer times; send a video, member videos, chat, quiz; the recitation panel and its voice
room; a hidden review room), a "Video reviewer" role, and the features (ayahs, azkar, duas, the
adhan and Friday posts for the city given, Makkah by default, the 24-hour recitation). Once a
daily video is approved, it is posted in the Quran videos room of every server with this setup,
as well as on the bot's social accounts.

With `second` (another language) each language gets its own rooms, named in it, and a role of
its name; the server's lobby asks new members their language (and "Your interests" in the
server menu changes it), which gives that language's role. The posts are made once and posted in each language's room
(the same ayah or dhikr), each language has its own panel, inbox and gallery, and every answer
follows the room it is asked in, else the member's language. An existing one-language setup
keeps its rooms: they become the first language's.

The bot's own server, if it has one (`QURAN_HOME_SERVER`, in the languages of
`QURAN_HOME_LANGS`, by default `ar,en`), is built the same way at every start,
with one more hidden room where the daily video is reviewed.

**Member videos.** In the "send a video" room members post their own clips (4 s to 2 min, up to
100 MB, three a day). The bot reads the clip's light and colours (night, sea, sky, green land,
mountains, clouds, morning light) and picks ayahs about that scene (`THEMED` in
`src/passages.js`), removes the sound, lays the recitation and the ayahs on the clip, and sends
the finished video back to its sender under their clip and to the review room: Approve and post,
Other ayahs, Reject. Approved videos go to the
member videos room with the sender named. Member videos never go to the social accounts.

| File | |
|---|---|
| `src/index.js` | commands, buttons and start-up |
| `src/video.js`, `src/video-cli.js` | Quran videos (FFmpeg) |
| `src/footage.js` | nature footage from Pexels |
| `src/social.js` | publishing on YouTube, TikTok and Instagram |
| `src/daily.js` | the daily videos: schedule, review buttons, publishing, history |
| `src/passages.js` | the passages of the daily videos |
| `src/submissions.js` | member videos: a clip sent in the inbox room becomes a Quran video, reviewed, then posted in the gallery |
| `scripts/server-art.js` | draws the Quran server's icon and banner |
| `src/voices.js` | helper bots: voices the main bot sends to Quran rooms |
| `src/home.js` | builds the bot's own Quran server (`QURAN_HOME_SERVER`): rooms, reviewer role, features, welcome |
| `src/cards.js` | image posts (@napi-rs/canvas; Amiri, Scheherazade New, Noto Sans and Noto Serif in `assets/fonts`, SIL OFL; photos in `assets/photos`) |
| `src/azkar-titles.js`, `src/names-meanings.js` | chapter titles and name meanings in six languages |
| `src/panel.js` | the live panel: its view, posting, pinning and updating |
| `src/station.js` | one voice station per server: joins, plays, moves on, rejoins, skips a surah that fails five times |
| `src/player.js` | FFmpeg with network reconnects; 10 ms frames; volume per frame |
| `src/quran.js` | text, translations, tafsir, search, pages |
| `src/azkar.js`, `src/prayer.js`, `src/names.js`, `src/reciters.js` | the other sources |
| `src/views.js` | embeds and buttons; button state lives in the button id, so buttons work after a restart |
| `src/scheduler.js` | automatic posts and adhan notices |
| `src/quiz.js` | questions, answers, points |
| `src/db.js` | settings and points (node:sqlite) |
| `src/i18n.js` | every text in the seven languages |

## Tests

```sh
npm run check        # syntax and unit tests (offline)
```

## Licence

AGPL-3.0, see `LICENSE`.
