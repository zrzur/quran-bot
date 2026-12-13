// The Quran server's icon and banner (Maher, 2026-12-13), drawn here so they can be made again:
//   node scripts/server-art.js <out dir>   → icon.png (1024²) and banner.png (1600×900)
//   node scripts/server-art.js --apply <server id> ["name"]   → set them on the server
//   node scripts/server-art.js --avatars   → the bots' pictures (main, then each helper with its number)
// Deep green and gold like the bot's cards; the star is the eight-pointed Rub el Hizb, no crosses.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import "../src/cards.js"; // registers the fonts

const DEEP = "#06261B";
const GREEN = "#0E4630";
const GOLD_LIGHT = "#F3DDA0";
const GOLD = "#C9A961";
const GOLD_DARK = "#8E6A2C";

/** An eight-pointed star: two squares, one turned by 45° */
function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let k = 0; k < 16; k++) {
    const a = (Math.PI / 8) * k - Math.PI / 2;
    const rr = k % 2 === 0 ? r : r * 0.7654; // the inner corners of two crossing squares
    ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
  }
  ctx.closePath();
}

function goldFill(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, GOLD_LIGHT);
  g.addColorStop(0.45, GOLD);
  g.addColorStop(1, GOLD_DARK);
  return g;
}

/** Faint tiled stars behind everything */
function pattern(ctx, w, h, step, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(1, step / 60);
  for (let y = -step; y < h + step; y += step) {
    for (let x = -step; x < w + step; x += step) {
      const off = (Math.round(y / step) % 2) * (step / 2);
      star(ctx, x + off, y, step * 0.32);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function background(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h / 2, Math.hypot(w, h) / 1.6);
  g.addColorStop(0, GREEN);
  g.addColorStop(1, DEEP);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function icon(size = 1024) {
  return icon.canvas(size).toBuffer("image/png");
}

icon.canvas = (size = 1024) => {
  const c = createCanvas(size, size);
  const ctx = c.getContext("2d");
  background(ctx, size, size);
  pattern(ctx, size, size, size / 4, 0.07);
  const m = size / 2;
  // the star: a gold band, the green inside
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = size / 30;
  ctx.shadowOffsetY = size / 90;
  star(ctx, m, m, size * 0.42);
  ctx.fillStyle = goldFill(ctx, m - size * 0.4, m - size * 0.4, m + size * 0.4, m + size * 0.4);
  ctx.fill();
  ctx.restore();
  star(ctx, m, m, size * 0.365);
  const inner = ctx.createRadialGradient(m, m * 0.9, 0, m, m, size * 0.4);
  inner.addColorStop(0, GREEN);
  inner.addColorStop(1, DEEP);
  ctx.fillStyle = inner;
  ctx.fill();
  star(ctx, m, m, size * 0.335);
  ctx.strokeStyle = GOLD;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = size / 220;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // the word
  ctx.fillStyle = goldFill(ctx, m, m - size * 0.15, m, m + size * 0.15);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.direction = "rtl";
  ctx.font = `${Math.round(size * 0.2)}px "Amiri Bold"`;
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = size / 60;
  ctx.fillText("القرآن", m, m + size * 0.02);
  return c;
};

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/**
 * A bot's picture: the icon's star; a helper voice (n ≥ 2) carries its number in a gold medallion
 * at the bottom, so "Quran 2" and "Quran 3" are told apart in a voice room
 */
export function avatar(n = 1, size = 512) {
  const c = createCanvas(size, size);
  const ctx = c.getContext("2d");
  ctx.drawImage(icon.canvas(size), 0, 0);
  if (n < 2) return c.toBuffer("image/png");
  const r = size * 0.15;
  const x = size / 2;
  const y = size * 0.8;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = size / 40;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = goldFill(ctx, x - r, y - r, x + r, y + r);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.84, 0, Math.PI * 2);
  ctx.fillStyle = DEEP;
  ctx.fill();
  ctx.fillStyle = goldFill(ctx, x, y - r, x, y + r);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${Math.round(r * 1.25)}px "Amiri Bold"`;
  ctx.fillText(String(n).replace(/\d/g, (d) => ARABIC_DIGITS[d]), x, y + r * 0.08);
  return c.toBuffer("image/png");
}

export function banner(w = 1600, h = 900) {
  const c = createCanvas(w, h);
  const ctx = c.getContext("2d");
  background(ctx, w, h);
  pattern(ctx, w, h, h / 4.5, 0.06);
  // a soft light behind the title
  const glow = ctx.createRadialGradient(w / 2, h * 0.5, 0, w / 2, h * 0.5, w * 0.36);
  glow.addColorStop(0, "rgba(201,169,97,0.16)");
  glow.addColorStop(1, "rgba(201,169,97,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  // the title
  ctx.save();
  ctx.direction = "rtl";
  ctx.font = `${Math.round(h * 0.2)}px "Amiri Bold"`;
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = h / 40;
  ctx.shadowOffsetY = h / 150;
  ctx.fillStyle = goldFill(ctx, 0, h * 0.36, 0, h * 0.6);
  ctx.fillText("القرآن الكريم", w / 2, h * 0.56);
  ctx.restore();
  // a thin rule with a star in the middle
  const y = h * 0.675;
  const half = w * 0.17;
  for (const dir of [-1, 1]) {
    const g = ctx.createLinearGradient(w / 2, y, w / 2 + dir * half, y);
    g.addColorStop(0, GOLD);
    g.addColorStop(1, "rgba(201,169,97,0)");
    ctx.strokeStyle = g;
    ctx.lineWidth = h / 450;
    ctx.beginPath();
    ctx.moveTo(w / 2 + dir * h * 0.03, y);
    ctx.lineTo(w / 2 + dir * half, y);
    ctx.stroke();
  }
  star(ctx, w / 2, y, h * 0.016);
  ctx.fillStyle = GOLD;
  ctx.fill();
  // the English name
  ctx.direction = "ltr";
  ctx.fillStyle = "rgba(243,233,208,0.92)";
  ctx.font = `${Math.round(h * 0.052)}px "Noto Serif"`;
  ctx.letterSpacing = `${Math.round(h * 0.012)}px`;
  ctx.fillText("THE HOLY QURAN", w / 2, h * 0.765);
  ctx.letterSpacing = "0px";
  return c.toBuffer("image/png");
}

/**
 * Put the name, icon and banner on a server, as the bot (it needs Manage Server there):
 *   ZRZUR_BOT_TOKEN=… node scripts/server-art.js --apply <server id> ["name"]
 */
async function apply(server, name) {
  const { Client } = await import("@zrzur/sdk/bot");
  const client = new Client({ token: process.env.ZRZUR_BOT_TOKEN, apiUrl: process.env.ZRZUR_API_URL });
  const api = client.servers.rest;
  const iconId = await api.uploadFile("icons", icon(), "icon.png", "image/png");
  const bannerId = await api.uploadFile("banners", banner(), "banner.png", "image/png");
  await api.req("patch", `/servers/${server}`, { name, icon: iconId, banner: bannerId });
  console.log(`server ${server}: name, icon and banner set`);
}

/**
 * Give the main bot and its helper voices their pictures:
 *   ZRZUR_BOT_TOKEN=… QURAN_HELPER_TOKENS=… node scripts/server-art.js --avatars
 */
async function avatars() {
  const { Client } = await import("@zrzur/sdk/bot");
  const tokens = [process.env.ZRZUR_BOT_TOKEN, ...String(process.env.QURAN_HELPER_TOKENS ?? "").split(",").map((x) => x.trim())].filter(Boolean);
  for (const [k, token] of tokens.entries()) {
    const api = new Client({ token, apiUrl: process.env.ZRZUR_API_URL }).servers.rest;
    const id = await api.uploadFile("avatars", avatar(k + 1), `quran-${k + 1}.png`, "image/png");
    await api.req("patch", "/users/@me", { avatar: id });
    console.log(`bot ${k + 1}: picture set`);
  }
}

if (process.argv[2] === "--avatars") {
  await avatars();
  process.exit(0);
} else if (process.argv[2] === "--apply") {
  await apply(process.argv[3], process.argv[4] ?? "القرآن الكريم | Holy Quran");
  process.exit(0);
} else if (process.argv[1]?.endsWith("server-art.js")) {
  const out = process.argv[2] ?? ".";
  await mkdir(out, { recursive: true });
  await writeFile(join(out, "icon.png"), icon());
  await writeFile(join(out, "banner.png"), banner());
  for (const n of [1, 2, 3]) await writeFile(join(out, `avatar-${n}.png`), avatar(n));
  console.log(`icon.png and banner.png in ${out}`);
}
