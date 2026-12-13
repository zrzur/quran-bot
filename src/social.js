// Publishing the Quran videos (proposal 0039): YouTube Shorts, TikTok and Instagram Reels, each
// through its official API. A platform is on only when its keys are set (README, "Social media");
// the accounts, the apps and the keys are made by a person, never by the bot.
import { readFile, stat } from "node:fs/promises";

const json = async (res, what) => {
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  if (!res.ok) throw new Error(`${what}: HTTP ${res.status} ${text.slice(0, 300)}`);
  return body;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- YouTube ---------------------------------------------------------------------------------------
/** YouTube Data API v3: OAuth refresh token, resumable upload. A vertical video under 60 s is a Short. */
export class YouTube {
  static fromEnv(env = process.env, opts = {}) {
    if (!env.YOUTUBE_CLIENT_ID || !env.YOUTUBE_CLIENT_SECRET || !env.YOUTUBE_REFRESH_TOKEN) return null;
    return new YouTube({
      clientId: env.YOUTUBE_CLIENT_ID, clientSecret: env.YOUTUBE_CLIENT_SECRET, refreshToken: env.YOUTUBE_REFRESH_TOKEN,
      privacy: env.YOUTUBE_PRIVACY ?? "private", ...opts,
    });
  }

  constructor({ clientId, clientSecret, refreshToken, privacy = "private", fetchImpl = fetch }) {
    Object.assign(this, { clientId, clientSecret, refreshToken, privacy, fetch: fetchImpl });
    this.name = "youtube";
  }

  async #token() {
    const res = await this.fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: this.clientId, client_secret: this.clientSecret, refresh_token: this.refreshToken, grant_type: "refresh_token" }),
    });
    return (await json(res, "YouTube token")).access_token;
  }

  /** @returns { id, url } */
  async publish({ file, title, description, tags = [] }) {
    const token = await this.#token();
    const bytes = await readFile(file);
    const init = await this.fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": String(bytes.length),
        "X-Upload-Content-Type": "video/mp4",
      },
      body: JSON.stringify({
        snippet: { title: title.slice(0, 100), description: description.slice(0, 5000), tags, categoryId: "22", defaultAudioLanguage: "ar" },
        status: { privacyStatus: this.privacy, selfDeclaredMadeForKids: false },
      }),
    });
    await json(init, "YouTube upload start");
    const location = init.headers.get("location");
    if (!location) throw new Error("YouTube upload start: no upload address");
    const done = await this.fetch(location, { method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Length": String(bytes.length) }, body: bytes });
    const video = await json(done, "YouTube upload");
    return { id: video.id, url: `https://youtube.com/shorts/${video.id}` };
  }
}

// ---- TikTok ----------------------------------------------------------------------------------------
/**
 * TikTok Content Posting API, Direct Post with a file upload. TikTok hands out a new refresh token
 * with each access token: `tokens` keeps the latest ({ get(), set(value) }).
 * Until TikTok has audited the app, posts can only be private (SELF_ONLY).
 */
export class TikTok {
  static fromEnv(env = process.env, opts = {}) {
    if (!env.TIKTOK_CLIENT_KEY || !env.TIKTOK_CLIENT_SECRET || !env.TIKTOK_REFRESH_TOKEN) return null;
    return new TikTok({
      clientKey: env.TIKTOK_CLIENT_KEY, clientSecret: env.TIKTOK_CLIENT_SECRET, refreshToken: env.TIKTOK_REFRESH_TOKEN,
      privacy: env.TIKTOK_PRIVACY ?? "SELF_ONLY", ...opts,
    });
  }

  constructor({ clientKey, clientSecret, refreshToken, privacy = "SELF_ONLY", tokens = null, fetchImpl = fetch, pollMs = 5000 }) {
    Object.assign(this, { clientKey, clientSecret, refreshToken, privacy, tokens, fetch: fetchImpl, pollMs });
    this.name = "tiktok";
  }

  async #token() {
    const res = await this.fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: this.clientKey, client_secret: this.clientSecret, grant_type: "refresh_token",
        refresh_token: this.tokens?.get() ?? this.refreshToken,
      }),
    });
    const body = await json(res, "TikTok token");
    if (!body?.access_token) throw new Error(`TikTok token: ${body?.error_description ?? body?.error ?? "no token"}`);
    if (body.refresh_token) this.tokens?.set(body.refresh_token);
    return body.access_token;
  }

  async #api(path, token, payload) {
    const res = await this.fetch(`https://open.tiktokapis.com${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify(payload ?? {}),
    });
    const body = await json(res, `TikTok ${path}`);
    if (body?.error?.code && body.error.code !== "ok") throw new Error(`TikTok ${path}: ${body.error.code} ${body.error.message ?? ""}`);
    return body?.data ?? {};
  }

  /** @returns { id } the publish id */
  async publish({ file, caption }) {
    const token = await this.#token();
    // the privacy levels this account may use now; the wanted one if allowed, else the most private
    const creator = await this.#api("/v2/post/publish/creator_info/query/", token);
    const levels = creator.privacy_level_options ?? ["SELF_ONLY"];
    const privacy = levels.includes(this.privacy) ? this.privacy : levels.includes("SELF_ONLY") ? "SELF_ONLY" : levels[0];
    const bytes = await readFile(file);
    const size = bytes.length;
    // TikTok's rules: up to 64 MB in one piece; above, pieces of 32 MB, the last one taking the
    // rest (it may be up to 128 MB); the count is the size divided by the piece, rounded down
    const chunk = size <= 64 * 2 ** 20 ? size : 32 * 2 ** 20;
    const count = Math.max(1, Math.floor(size / chunk));
    const init = await this.#api("/v2/post/publish/video/init/", token, {
      post_info: {
        title: caption.slice(0, 2200), privacy_level: privacy, disable_comment: false, disable_duet: false, disable_stitch: false,
        video_cover_timestamp_ms: 1500,
      },
      source_info: { source: "FILE_UPLOAD", video_size: size, chunk_size: chunk, total_chunk_count: count },
    });
    for (let k = 0; k < count; k++) {
      const first = k * chunk;
      const last = k === count - 1 ? size - 1 : first + chunk - 1;
      const put = await this.fetch(init.upload_url, {
        method: "PUT",
        headers: { "Content-Type": "video/mp4", "Content-Length": String(last - first + 1), "Content-Range": `bytes ${first}-${last}/${size}` },
        body: bytes.subarray(first, last + 1),
      });
      if (!put.ok) throw new Error(`TikTok upload (piece ${k + 1}/${count}): HTTP ${put.status}`);
    }
    for (let k = 0; k < 60; k++) {
      const status = await this.#api("/v2/post/publish/status/fetch/", token, { publish_id: init.publish_id });
      if (status.status === "PUBLISH_COMPLETE") return { id: init.publish_id, privacy };
      if (status.status === "FAILED") throw new Error(`TikTok publish: ${status.fail_reason ?? "failed"}`);
      await sleep(this.pollMs);
    }
    return { id: init.publish_id, privacy, pending: true };
  }
}

// ---- Instagram -------------------------------------------------------------------------------------
/**
 * Instagram Graph API, Reels with a resumable upload (no public address needed for the file).
 * A professional (business or creator) account linked to a Facebook page; a long-lived token,
 * best a system user's, which does not expire.
 */
export class Instagram {
  static fromEnv(env = process.env, opts = {}) {
    if (!env.INSTAGRAM_USER_ID || !env.INSTAGRAM_TOKEN) return null;
    return new Instagram({ userId: env.INSTAGRAM_USER_ID, token: env.INSTAGRAM_TOKEN, version: env.INSTAGRAM_API_VERSION ?? "v24.0", ...opts });
  }

  // Meta asks to check a container about once a minute; a Reel is usually ready in one or two
  constructor({ userId, token, version = "v24.0", fetchImpl = fetch, pollMs = 20_000 }) {
    Object.assign(this, { userId, token, version, fetch: fetchImpl, pollMs });
    this.name = "instagram";
  }

  #graph(path) {
    return `https://graph.facebook.com/${this.version}/${path}`;
  }

  /** @returns { id } the media id */
  async publish({ file, caption }) {
    const params = new URLSearchParams({ media_type: "REELS", upload_type: "resumable", caption: caption.slice(0, 2200), share_to_feed: "true", access_token: this.token });
    const container = await json(await this.fetch(this.#graph(`${this.userId}/media`), { method: "POST", body: params }), "Instagram container");
    const bytes = await readFile(file);
    const up = await this.fetch(`https://rupload.facebook.com/ig-api-upload/${this.version}/${container.id}`, {
      method: "POST",
      headers: { Authorization: `OAuth ${this.token}`, offset: "0", file_size: String(bytes.length) },
      body: bytes,
    });
    await json(up, "Instagram upload");
    for (let k = 0; k < 30; k++) {
      const status = await json(await this.fetch(this.#graph(`${container.id}?fields=status_code&access_token=${encodeURIComponent(this.token)}`)), "Instagram status");
      if (status.status_code === "FINISHED") break;
      if (status.status_code === "ERROR" || status.status_code === "EXPIRED") throw new Error(`Instagram processing: ${status.status_code}`);
      if (k === 29) throw new Error("Instagram processing: still not ready after 10 minutes");
      await sleep(this.pollMs);
    }
    const done = await json(
      await this.fetch(this.#graph(`${this.userId}/media_publish`), { method: "POST", body: new URLSearchParams({ creation_id: container.id, access_token: this.token }) }),
      "Instagram publish",
    );
    return { id: done.id };
  }
}

/** The platforms whose keys are set */
export function platforms(env = process.env, opts = {}) {
  return [YouTube.fromEnv(env, opts.youtube), TikTok.fromEnv(env, opts.tiktok), Instagram.fromEnv(env, opts.instagram)].filter(Boolean);
}

/**
 * Publish one video on every configured platform; a failure on one does not stop the others.
 * @returns [{ platform, ok, id?, url?, error? }]
 */
export async function publishEverywhere(list, { file, caption, title, tags }) {
  const results = [];
  for (const p of list) {
    try {
      const r = p.name === "youtube" ? await p.publish({ file, title, description: caption, tags }) : await p.publish({ file, caption });
      results.push({ platform: p.name, ok: true, ...r });
    } catch (error) {
      results.push({ platform: p.name, ok: false, error: error.message });
    }
  }
  return results;
}
