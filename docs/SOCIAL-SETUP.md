# Daily Quran videos: setting up the accounts

The bot makes one Quran video a day (or more, `VIDEO_TIMES`) and publishes it on its own
Instagram and TikTok accounts (and YouTube, if set). A person makes the accounts and the
developer apps and puts the keys in the bot's `.env`. The bot never creates an account, and no
key goes in a chat, an issue or the repository.

Order: first the review channel (you see every video before it goes out), then TikTok and
Instagram, then the schedule. Restart the bot after changing `.env`.

## 1. The review channel (Zrzur)

1. In the Zrzur server where the team works, make a private text channel, e.g. `#quran-videos`,
   that the bot can read and write in (and attach files).
2. Copy the channel's id (right-click, Copy ID) into `VIDEO_REVIEW_CHANNEL`.
3. `VIDEO_REVIEWERS`: the user ids allowed to press the buttons, comma-separated. Empty: anyone
   with Manage Channel.

Each day at the set time the bot posts the video there with **Publish**, **Make another**
(another passage and other footage; the footage is never used again) and **Skip**. A video not
answered in three days is dropped. With `VIDEO_AUTO_PUBLISH=true` and no review channel the bot
publishes without asking; start with the review channel.

## 2. TikTok

1. Make the TikTok account for the bot (name, picture, bio with zrzur.com).
2. On developers.tiktok.com, log in and create an app. Add the products **Login Kit** and
   **Content Posting API**, with **Direct Post** on, and the scope `video.publish` (and
   `user.info.basic`).
3. Until TikTok has audited the app, everything it posts is private: the account must be set to
   private, and posts are visible to the account only. Apply for the audit in the app's page
   (it asks what the app does: "posts the bot's own daily Quran recitation videos to its own
   account"). After the audit, set `TIKTOK_PRIVACY=PUBLIC_TO_EVERYONE` and make the account
   public.
4. Authorise the app once for the bot's account (Login Kit, a redirect address you own, the
   scope above) and exchange the code for tokens. Put `TIKTOK_CLIENT_KEY`,
   `TIKTOK_CLIENT_SECRET` and the **refresh token** in `.env`.
5. TikTok replaces the refresh token at every use; the bot keeps the newest in its database. A
   refresh token lasts 180 days; it is renewed with each post, so a daily post keeps it alive.

## 3. Instagram

The bot uploads the video file itself, which Instagram allows only through **Facebook Login for
Business**: the Instagram account must be professional and linked to a Facebook page.

1. Make the Instagram account for the bot, switch it to a **professional** account (Creator or
   Business) in its settings.
2. Make a Facebook page for it (or use one) and link the Instagram account to the page (page
   settings, Linked accounts).
3. On developers.facebook.com create an app of type **Business**, add **Instagram** (API setup
   with Facebook login). Permissions: `instagram_basic`, `instagram_content_publish`,
   `pages_show_list`, `pages_read_engagement`.
4. In Meta Business Settings make a **system user**, give it the app and the page, and generate a
   token with the permissions above. A system user's token does not expire. Put it in
   `INSTAGRAM_TOKEN`.
5. `INSTAGRAM_USER_ID`: the Instagram account's id (Graph API Explorer:
   `me/accounts?fields=instagram_business_account`).
6. Instagram allows up to 100 posts a day by API; a daily video is far below it.

## 4. YouTube (optional)

A Google Cloud project with the YouTube Data API v3, an OAuth client, and a refresh token for
the channel's account: `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`.
Uploads from an unverified project are private (`YOUTUBE_PRIVACY=private`) until Google has
audited it.

## 5. The schedule and the look

| Key | Default | |
|---|---|---|
| `VIDEO_TIMES` | `20:00` | times of day, comma-separated (`07:00,20:00` for two a day) |
| `VIDEO_TZ` | `Asia/Riyadh` | the time zone of those times |
| `VIDEO_REVIEW_CHANNEL` | | the Zrzur channel for the review (1) |
| `VIDEO_REVIEWERS` | | user ids for the buttons; empty: Manage Channel |
| `VIDEO_AUTO_PUBLISH` | `false` | `true`: publish without review (no review channel) |
| `VIDEO_LANG` | `en` | the meaning under each ayah (`ar`: none) |
| `VIDEO_RECITERS` | all five | in turn: `ar.alafasy,ar.husarymujawwad,ar.minshawimujawwad,ar.abdulbasitmurattal,ar.mahermuaiqly` |
| `VIDEO_BRAND` | `zrzur.com` | the name under each ayah; `none` for nothing |
| `COVERR_API_KEY` | | nature footage (else `PEXELS_API_KEY`, `PIXABAY_API_KEY`; else the bot's photos) |

The passages are in `src/passages.js`: short, whole meanings, each used once before any comes
again. A passage too long for a slow recitation is made with Alafasy instead of being cut.

## Notes

- Recitations: cdn.islamic.network (everyayah recordings). Reciters' recordings can draw
  copyright claims on some platforms; if one does, drop that reciter from `VIDEO_RECITERS`.
- Footage from Coverr is credited in every caption, as Coverr asks.
- The bot logs each video and each platform's answer; failures are posted under the video in
  the review channel, and the file is kept for a retry.
