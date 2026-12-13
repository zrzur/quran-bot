// Image posts: the text in the calm sky of a nature photo (Maher's pick, 2026-12-13, after
// studying ayah and azkar posts people share). A soft shade behind the text keeps it readable;
// the landscape shows below. Photos: assets/photos (Unsplash licence, see its README).
// Arabic in Amiri (Amiri Quran for the Uthmani text); other languages in Noto Sans, with the
// system's CJK font for Chinese. 1080 x 1350 (4:5) JPEG.
import { createCanvas, GlobalFonts, Image } from "@napi-rs/canvas";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ASSETS = fileURLToPath(new URL("../assets/", import.meta.url));
GlobalFonts.registerFromPath(`${ASSETS}fonts/Amiri-Regular.ttf`, "Amiri");
GlobalFonts.registerFromPath(`${ASSETS}fonts/Amiri-Bold.ttf`, "Amiri Bold");
GlobalFonts.registerFromPath(`${ASSETS}fonts/AmiriQuran-Regular.ttf`, "Amiri Quran");
GlobalFonts.registerFromPath(`${ASSETS}fonts/NotoSans-Regular.ttf`, "Noto Sans");
GlobalFonts.registerFromPath(`${ASSETS}fonts/NotoSans-SemiBold.ttf`, "Noto Sans SemiBold");

export const WIDTH = 1080;
export const HEIGHT = 1350;
const TEXT_WIDTH = 900;
const CJK = '"Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC"';
const IVORY = "#F7F3EA";
const SOFT = "rgba(247,243,234,0.84)";
const GOLD = "#E6CF98";

export const PHOTOS = ["dusk", "forest", "ridges", "rock", "sea", "snownight", "stars", "valley"];
/** The adhan's photo follows the hour */
const PRAYER_PHOTOS = { Fajr: "ridges", Dhuhr: "rock", Asr: "forest", Maghrib: "valley", Isha: "stars" };
const images = new Map();
function photo(name) {
  if (!images.has(name)) {
    const img = new Image();
    img.src = readFileSync(`${ASSETS}photos/${name}.jpg`);
    images.set(name, img);
  }
  return images.get(name);
}
/** The same text gets the same photo; different posts go round all of them */
export function photoFor(card) {
  if (card.photo && PHOTOS.includes(card.photo)) return card.photo;
  if (card.prayerKey && PRAYER_PHOTOS[card.prayerKey]) return PRAYER_PHOTOS[card.prayerKey];
  const key = JSON.stringify([card.main, card.title, card.prayer]);
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return PHOTOS[h % PHOTOS.length];
}

/** A font for labels in a language: Amiri for Arabic, Noto Sans (and CJK) for the rest */
export function uiFont(lang, size, bold = false) {
  if (lang === "ar") return `${Math.round(size * 1.15)}px "${bold ? "Amiri Bold" : "Amiri"}"`;
  // Amiri after Noto Sans for the ﷺ sign; CJK for Chinese
  return `${size}px "${bold ? "Noto Sans SemiBold" : "Noto Sans"}", "Amiri", ${CJK}, sans-serif`;
}

/** hisnmuslim marks the Prophet's words with (( )): Arabic quotation marks read better */
export function tidy(text) {
  return String(text ?? "")
    .replace(/\(\(/g, "«")
    .replace(/\)\)/g, "»")
    .replace(/\s+/g, " ")
    .trim();
}

/** Break text into lines that fit `width` at the context's current font */
export function wrap(g, text, width, cjk = false) {
  const lines = [];
  let line = "";
  if (cjk) return wrapChars(g, text, width);
  // Quran pause marks and the ayah-end sign are written apart: they belong to the word before
  const words = [];
  for (const token of text.split(" ")) {
    // so are the ayah number in its brackets and the \uFDFA sign
    const attached = /^[\u06D6-\u06ED\u08F0-\u08FF]+$/.test(token) || /^\uFD3F.*\uFD3E$/.test(token) || /^\uFDFA[.,\u060C]?$/.test(token);
    if (words.length && attached) words[words.length - 1] += ` ${token}`;
    else words.push(token);
  }
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Chinese has no spaces: break between characters */
function wrapChars(g, text, width) {
  const lines = [];
  let line = "";
  for (const ch of Array.from(text)) {
    if (line && g.measureText(line + ch).width > width && !/[，。、；：！？）」』]/.test(ch)) {
      lines.push(line);
      line = ch === " " ? "" : ch;
    } else {
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * The same number of lines, but as even as they can be: no single word alone on the last line.
 * Narrows the width step by step while the text still takes as many lines.
 */
export function balance(g, text, width, lines, cjk = false) {
  if (lines.length < 2) return lines;
  let best = lines;
  for (let w = width - 10; w > width * 0.6; w -= 10) {
    const tried = wrap(g, text, w, cjk);
    if (tried.length !== lines.length) break;
    best = tried;
  }
  return best;
}

// ---- drawing ---------------------------------------------------------------------------------

const isArabic = (s) => /[\u0600-\u06FF]/.test(s);
const probe = createCanvas(WIDTH, 10).getContext("2d");

/** A row of the text block: wrapped lines in one font */
function row(text, font, color, lead, { width = TEXT_WIDTH, cjk = false, max = 99, gap = 0 } = {}) {
  if (!text) return null;
  // a dash stays at the end of its line, never starts the next one
  text = text.replace(/ ([—–]) /g, " $1 ");
  probe.font = font;
  let lines = balance(probe, text, width, wrap(probe, text, width, cjk), cjk);
  if (lines.length > max) lines = [...lines.slice(0, max - 1), `${lines[max - 1]}…`];
  return { lines, font, color, lead, gap, rtl: isArabic(text) };
}
const heightOf = (rows) => rows.reduce((h, r) => h + r.gap + r.lines.length * r.lead, 0);

// ---- video layers (9:16) ------------------------------------------------------------------------
// The text sits in the middle of the frame (Maher, 2026-12-13), clear of the platforms' buttons on
// the right and their caption at the bottom.
export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;
const SAFE_TOP = 300;
const SAFE_BOTTOM = 1560;
const MIDDLE = 930; // a little above the true middle: the caption covers the bottom

/** The fixed layer: a light veil over the footage, deeper in a band behind the text */
export function renderVideoShade() {
  const canvas = createCanvas(VIDEO_WIDTH, VIDEO_HEIGHT);
  const g = canvas.getContext("2d");
  g.fillStyle = "rgba(6,14,12,0.22)";
  g.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
  const band = g.createLinearGradient(0, MIDDLE - 620, 0, MIDDLE + 620);
  band.addColorStop(0, "rgba(6,14,12,0)");
  band.addColorStop(0.5, "rgba(6,14,12,0.38)");
  band.addColorStop(1, "rgba(6,14,12,0)");
  g.fillStyle = band;
  g.fillRect(0, MIDDLE - 620, VIDEO_WIDTH, 1240);
  return canvas.toBuffer("image/png");
}

/**
 * One ayah's text, transparent, for the time it is recited.
 * @param brand  the channel's name, small under the reference (the top of the frame is covered
 *               by the platforms' tabs), or none
 */
export function renderVideoText({ lang = "en", main, quran = true, sub = null, ref = null, brand = null }) {
  const width = 860;
  const cjk = lang === "zh-Hans";
  let rows;
  for (let size = 100; size >= 44; size -= 4) {
    rows = [
      row(quran ? String(main).trim() : tidy(main), `${size}px "${quran ? "Amiri Quran" : "Amiri Bold"}"`, IVORY, Math.round(size * (quran ? 1.95 : 1.62)), { width }),
      row(tidy(sub ?? ""), uiFont(lang, size > 60 ? 42 : 36), SOFT, size > 60 ? 62 : 54, { width: width - 20, cjk, max: 7, gap: 26 }),
      row(ref ? `[ ${ref} ]` : null, uiFont(ref && isArabic(ref) ? "ar" : lang, 40), GOLD, 66, { gap: 22 }),
      row(brand, uiFont(brand && isArabic(brand) ? "ar" : lang, 30), "rgba(247,243,234,0.62)", 50, { gap: 56 }),
    ].filter(Boolean);
    if (heightOf(rows) <= SAFE_BOTTOM - SAFE_TOP) break;
  }
  const canvas = createCanvas(VIDEO_WIDTH, VIDEO_HEIGHT);
  const g = canvas.getContext("2d");
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "rgba(0,0,0,0.6)";
  g.shadowBlur = 16;
  const h = heightOf(rows);
  // centred on the middle of the frame, inside the safe area
  let y = Math.min(Math.max(SAFE_TOP, MIDDLE - h / 2), SAFE_BOTTOM - h);
  for (const [k, r] of rows.entries()) {
    if (brand && k === rows.length - 1) {
      // a short line between the reference and the name
      g.shadowBlur = 0;
      g.fillStyle = "rgba(230,207,152,0.55)";
      g.fillRect(VIDEO_WIDTH / 2 - 40, y + r.gap / 2 - 1, 80, 2);
      g.shadowBlur = 16;
    }
    y += r.gap;
    g.font = r.font;
    g.fillStyle = r.color;
    g.direction = r.rtl ? "rtl" : "ltr";
    for (const line of r.lines) {
      g.fillText(line, VIDEO_WIDTH / 2, y + r.lead / 2);
      y += r.lead;
    }
  }
  return canvas.toBuffer("image/png");
}

/** The photo, the shade, the rows in the sky and a small line at the foot */
function compose(name, rows, foot, lang) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const g = canvas.getContext("2d");
  const img = photo(name);
  const s = Math.max(WIDTH / img.width, HEIGHT / img.height);
  g.drawImage(img, (WIDTH - img.width * s) / 2, (HEIGHT - img.height * s) / 2, img.width * s, img.height * s);

  const h = heightOf(rows);
  const sky = HEIGHT * 0.5;
  const top = h < sky - 120 ? 110 + (sky - 110 - h) / 2 : 100;
  // dark behind the text, clear over the landscape; a lighter shade at the foot
  const end = Math.min(HEIGHT, top + h + 300);
  const shade = g.createLinearGradient(0, 0, 0, end);
  shade.addColorStop(0, "rgba(6,14,12,0.66)");
  shade.addColorStop(Math.min(0.95, (top + h) / end), "rgba(6,14,12,0.5)");
  shade.addColorStop(1, "rgba(6,14,12,0)");
  g.fillStyle = shade;
  g.fillRect(0, 0, WIDTH, end);
  const low = g.createLinearGradient(0, HEIGHT - 280, 0, HEIGHT);
  low.addColorStop(0, "rgba(6,14,12,0)");
  low.addColorStop(1, "rgba(6,14,12,0.5)");
  g.fillStyle = low;
  g.fillRect(0, HEIGHT - 280, WIDTH, 280);

  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "rgba(0,0,0,0.55)";
  g.shadowBlur = 14;
  let y = top;
  for (const r of rows) {
    y += r.gap;
    g.font = r.font;
    g.fillStyle = r.color;
    g.direction = r.rtl ? "rtl" : "ltr";
    for (const line of r.lines) {
      g.fillText(line, WIDTH / 2, y + r.lead / 2);
      y += r.lead;
    }
  }
  if (foot) {
    g.font = uiFont(isArabic(foot) ? "ar" : lang, 36);
    g.fillStyle = SOFT;
    g.direction = isArabic(foot) ? "rtl" : "ltr";
    g.fillText(foot, WIDTH / 2, HEIGHT - 86);
  }
  return canvas.toBuffer("image/jpeg", 88);
}

/**
 * An ayah, a dhikr or a dua.
 * @param main   the Arabic text
 * @param quran  draw it in the Quran typeface (Uthmani script)
 * @param sub    a line under it: the meaning in the server's language, or a note
 * @param subLang  the language of sub (for its font)
 * @param ref    the reference, shown in brackets
 * @param badge  a short mark after the reference, e.g. "×3"
 * @param foot   a small line at the bottom: the surah, the chapter or the post's name
 */
export function renderTextCard({ lang = "ar", main, quran = false, sub = null, subLang = lang, ref = null, badge = null, foot = null, photo: name = null }) {
  const text = quran ? String(main).trim() : tidy(main);
  const cjk = subLang === "zh-Hans";
  const tail = [ref ? `[ ${ref} ]` : null, badge].filter(Boolean).join("  ·  ");
  let rows;
  // the largest size at which everything stays in the upper part of the photo
  for (let size = 76; size >= 38; size -= 4) {
    rows = [
      row(text, `${size}px "${quran ? "Amiri Quran" : "Amiri Bold"}"`, IVORY, Math.round(size * (quran ? 1.95 : 1.62))),
      row(tidy(sub ?? ""), uiFont(subLang, size > 56 ? 36 : 32), SOFT, size > 56 ? 56 : 50, { width: TEXT_WIDTH - 40, cjk, max: 6, gap: 22 }),
      row(tail, uiFont(ref && isArabic(ref) ? "ar" : lang, 38), GOLD, 64, { gap: 20 }),
    ].filter(Boolean);
    if (heightOf(rows) <= HEIGHT * 0.62) break;
  }
  return compose(photoFor({ photo: name, main: text }), rows, foot, lang);
}

/** The adhan: its name large, the time and the place; the photo follows the hour */
export function renderAdhanCard({ lang, kicker, prayer, time, place, prayerKey = null, foot = "حَيَّ عَلَى الصَّلَاة", photo: name = null }) {
  const rows = [
    row(kicker, uiFont(lang, 42), SOFT, 70),
    row(prayer, uiFont(lang, 116, true), IVORY, 160, { gap: 6 }),
    row(time, `72px "Noto Sans SemiBold"`, GOLD, 100, { gap: 8 }),
    row(place, uiFont(lang, 40), SOFT, 62),
  ].filter(Boolean);
  return compose(photoFor({ photo: name, prayerKey, prayer }), rows, foot, lang);
}

/** A short list: the Friday sunnahs */
export function renderListCard({ lang, title, subtitle = null, items, closing = null, foot = null, photo: name = null }) {
  const cjk = lang === "zh-Hans";
  let rows;
  for (let size = 40; size >= 28; size -= 2) {
    rows = [
      row(title, uiFont(lang, size + 30, true), IVORY, size + 56, { cjk }),
      row(subtitle, uiFont(lang, size - 4), GOLD, size + 20, { cjk, gap: 6 }),
      ...items.map((item, k) => row(item, uiFont(lang, size), IVORY, size + 22, { width: TEXT_WIDTH - 60, cjk, gap: k ? 10 : 30 })),
      row(closing, uiFont(lang, size - 4), SOFT, size + 18, { cjk, gap: 30 }),
    ].filter(Boolean);
    if (heightOf(rows) <= HEIGHT * 0.66) break;
  }
  return compose(photoFor({ photo: name, title }), rows, foot, lang);
}

/** Any card a view describes: { kind: "adhan" | "list" } or a text card */
export function render(card) {
  if (card.kind === "adhan") return renderAdhanCard(card);
  if (card.kind === "list") return renderListCard(card);
  return renderTextCard(card);
}
