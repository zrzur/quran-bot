# Quran bot for Zrzur

Recites the Holy Quran in one Zrzur voice channel, around the clock: surah after surah
from Al-Fatihah to An-Nas, then the whole Quran again. It joins the channel by itself,
needs no command to start, stays even when nobody is listening, and comes back by itself
after a lost connection or a restart (from where it stopped, to the second).

Its status shows what plays, for example *القرآن الكريم: سورة البقرة، مشاري راشد العفاسي*.

## Reciters

All with the full Quran (Hafs 'an 'Asim, murattal), streamed from mp3quran.net:

| id | Reciter |
|---|---|
| `alafasy` (default) | مشاري راشد العفاسي, Mishary Rashid Alafasy |
| `abdulbasit` | عبد الباسط عبد الصمد, Abdul Basit Abdul Samad |
| `maher` | ماهر المعيقلي, Maher Al-Muaiqly |
| `sudais` | عبد الرحمن السديس, Abdul Rahman Al-Sudais |
| `yasser` | ياسر الدوسري, Yasser Al-Dosari |
| `rotate` | each surah by the next reciter in this list |

## Commands

Everyone may use `/quran now`. Everything else needs the **Manage Channel** permission.
Answers are only shown to the person who asked, in their language (seven languages).

| Command | Does |
|---|---|
| `/quran start` | join the voice channel and recite |
| `/quran stop` | stop and leave (stays stopped after a restart) |
| `/quran surah number:<1–114>` | play that surah |
| `/quran reciter who:<reciter>` | change the reciter, from the current surah |
| `/quran next` | next surah |
| `/quran volume percent:<0–100>` | volume, heard at once |
| `/quran now` | current surah, reciter and volume |
| `/quran 247 on:<true/false>` | on: start again after An-Nas (default). Off: stop after An-Nas |

What moderators choose is saved in `/data/state.json` and survives restarts.

## Set up

1. In the Zrzur developer portal, create a bot and copy its token.
2. Invite the bot to your server. It needs **View Channel**, **Connect** and **Speak** in
   the voice channel.
3. Copy the voice channel's ID. Use a normal voice channel: on a stage only speakers are
   heard, and a "room maker" channel makes a new room for whoever joins.
4. On a machine that is always on (a VPS):

   ```sh
   cp .env.example .env        # fill in ZRZUR_BOT_TOKEN and QURAN_CHANNEL_ID
   docker compose up -d --build
   docker compose logs -f
   ```

Docker restarts the bot if it crashes or the machine reboots (`restart: unless-stopped`).
Measured locally: about 75 MB of memory and 10–15 % of one CPU core (MP3 decode and Opus encode); about 64 kbit/s out.

Without Docker: Node.js 22.3 or newer and FFmpeg on the `PATH`, then `npm ci && npm start`.

### Settings (`.env`)

| Name | |
|---|---|
| `ZRZUR_BOT_TOKEN` | required |
| `QURAN_CHANNEL_ID` | required: the voice channel |
| `ZRZUR_API_URL`, `ZRZUR_WS_URL` | only for a self-hosted or local Zrzur |
| `QURAN_RECITER` | first start only: one of the ids above |
| `QURAN_VOLUME` | first start only: 0–100, default 80 |
| `QURAN_STATUS_LANG` | language of the status text, default `ar` |
| `QURAN_STATE_FILE` | default `/data/state.json` in Docker |
| `QURAN_SYNC_COMMANDS` | `0` to not register the slash commands |
| `FFMPEG_PATH` | if FFmpeg is not on the `PATH` |

## How it works

```
mp3quran.net MP3 ──► FFmpeg (48 kHz mono PCM) ──► @livekit/rtc-node AudioSource ──► Zrzur voice (LiveKit)
                                                        ▲
                         @zrzur/sdk: sign-in, /quran commands, status, voice ticket
```

- `src/station.js`: the loop. Joins with a ticket from `client.voice.join()`, plays,
  moves to the next surah, rejoins with a fresh ticket when the room drops it, and skips a
  surah that fails five times so the station never stops.
- `src/player.js`: FFmpeg with network reconnects; 10 ms frames; volume applied per frame.
- `src/i18n.js`: every text in en, ar, de, fr, es, ru, zh-Hans.

## Tests

```sh
npm run check        # syntax and unit tests
```

## Licence

AGPL-3.0, see `LICENSE`. Recitations are streamed from mp3quran.net, not shipped with the bot.
