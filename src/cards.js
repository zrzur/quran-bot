// Image cards: azkar, duas, ayahs, prayer times, the adhan, Friday and the panel, drawn in one
// style: deep green, a gold frame with small stars on its corners, a quiet eight-pointed star
// pattern in the margin, ivory text. Flat colours, no gradients, no cross shapes.
// Sized for how chat apps show an image (about 300 to 450 px wide): large type, lines of 2 px
// and more, nothing that only reads when zoomed in. Arabic in Amiri (Amiri Quran for the
// Uthmani text); other languages in Noto Sans, with the system's CJK font for Chinese.
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { fileURLToPath } from "node:url";

const FONTS = fileURLToPath(new URL("../assets/fonts/", import.meta.url));
GlobalFonts.registerFromPath(`${FONTS}Amiri-Regular.ttf`, "Amiri");
GlobalFonts.registerFromPath(`${FONTS}Amiri-Bold.ttf`, "Amiri Bold");
GlobalFonts.registerFromPath(`${FONTS}AmiriQuran-Regular.ttf`, "Amiri Quran");
GlobalFonts.registerFromPath(`${FONTS}NotoSans-Regular.ttf`, "Noto Sans");
GlobalFonts.registerFromPath(`${FONTS}NotoSans-SemiBold.ttf`, "Noto Sans SemiBold");

/** Calm on the eye: no pure white, a muted gold, greens close to each other */
export const PALETTE = {
  bg: "#0B362B", // the margin
  motif: "#114536", // the star pattern, a step lighter than the margin
  panel: "#0E4033", // the page inside the frame
  tile: "#134C3D", // a prayer tile
  tileNext: "#1B6450", // the next prayer
  gold: "#D6B76E",
  goldSoft: "#8C7A4C",
  ivory: "#F4EDDD",
  muted: "#B5CCBF",
};
const C = PALETTE;

const WIDTH = 960;
const BAND = 40; // the patterned margin
const SIDE = 100; // text margin left and right
const MAX_TEXT_HEIGHT = 1400;
const CJK = '"Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC"';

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

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** The eight-pointed star (two squares, one turned by 45°) as one outline */
function star(g, cx, cy, r) {
  const inner = r * 0.7654; // where the two squares cross
  g.beginPath();
  for (let k = 0; k < 16; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 8;
    const d = k % 2 === 0 ? r : inner;
    const x = cx + d * Math.cos(a);
    const y = cy + d * Math.sin(a);
    if (k === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

function diamond(g, cx, cy, r) {
  g.beginPath();
  g.moveTo(cx, cy - r);
  g.lineTo(cx + r, cy);
  g.lineTo(cx, cy + r);
  g.lineTo(cx - r, cy);
  g.closePath();
}

/** Margin with its pattern, the framed page, stars on the frame's corners */
function base(width, height) {
  const canvas = createCanvas(width, height);
  const g = canvas.getContext("2d");
  g.fillStyle = C.bg;
  g.fillRect(0, 0, width, height);
  g.strokeStyle = C.motif;
  g.lineWidth = 2;
  const step = 40;
  for (let y = BAND / 2; y < height; y += step) {
    for (let x = BAND / 2; x < width; x += step) {
      star(g, x, y, 11);
      g.stroke();
    }
  }
  g.fillStyle = C.panel;
  roundRect(g, BAND, BAND, width - BAND * 2, height - BAND * 2, 12);
  g.fill();
  g.strokeStyle = C.gold;
  g.lineWidth = 4;
  g.stroke();
  g.strokeStyle = C.goldSoft;
  g.lineWidth = 2;
  roundRect(g, BAND + 12, BAND + 12, width - BAND * 2 - 24, height - BAND * 2 - 24, 8);
  g.stroke();
  for (const [x, y] of [[BAND, BAND], [width - BAND, BAND], [BAND, height - BAND], [width - BAND, height - BAND]]) {
    g.fillStyle = C.bg;
    star(g, x, y, 17);
    g.fill();
    g.fillStyle = C.gold;
    star(g, x, y, 13);
    g.fill();
    g.fillStyle = C.bg;
    diamond(g, x, y, 4);
    g.fill();
  }
  return { canvas, g };
}

/** A gold star over a heading */
function ornament(g, cx, y) {
  g.strokeStyle = C.gold;
  g.lineWidth = 3;
  star(g, cx, y, 20);
  g.stroke();
  g.fillStyle = C.gold;
  star(g, cx, y, 8);
  g.fill();
}

/** A rule with a star in the middle and a dot at each end */
function divider(g, cx, y, half = 150) {
  g.strokeStyle = C.gold;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx - half, y);
  g.lineTo(cx - 22, y);
  g.moveTo(cx + 22, y);
  g.lineTo(cx + half, y);
  g.stroke();
  g.fillStyle = C.gold;
  star(g, cx, y, 11);
  g.fill();
  for (const x of [cx - half, cx + half]) {
    diamond(g, x, y, 5);
    g.fill();
  }
}

function pill(g, text, cx, cy, font) {
  g.font = font;
  const w = Math.max(130, g.measureText(text).width + 70);
  g.fillStyle = C.tile;
  roundRect(g, cx - w / 2, cy - 34, w, 68, 10);
  g.fill();
  g.strokeStyle = C.gold;
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = C.gold;
  g.fillText(text, cx, cy + 2);
}

const png = (canvas) => canvas.toBuffer("image/png");

/** Shorten a single line to fit */
function fit(g, text, width) {
  text = String(text ?? "");
  if (g.measureText(text).width <= width) return text;
  while (text.length > 1 && g.measureText(`${text}…`).width > width) text = text.slice(0, -1);
  return `${text}…`;
}

/** The largest font size from `max` down to `min` at which `text` fits in `maxHeight` */
function fitText(text, face, max, min, width, maxHeight, leading, cjk = false) {
  const probe = createCanvas(width, 100).getContext("2d");
  let size = max;
  let lines;
  for (; size >= min; size -= 2) {
    probe.font = face(size);
    lines = wrap(probe, text, width, cjk);
    if (lines.length * size * leading <= maxHeight) break;
  }
  size = Math.max(size, min);
  probe.font = face(size);
  return { size, lines: balance(probe, text, width, lines, cjk), lineHeight: Math.round(size * leading) };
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

/**
 * A dhikr, a dua or an ayah.
 * @param text   the Arabic text
 * @param title  an Arabic heading, or none
 * @param note   a small Arabic line under the text (a reference), or none
 * @param badge  a short neutral mark at the bottom, e.g. "×3", or none
 * @param quran  draw the text in the Quran typeface (Uthmani script)
 */
export function renderCard({ text, title = null, note = null, badge = null, quran = false }) {
  const body = quran ? String(text).trim() : tidy(text);
  const face = quran ? "Amiri Quran" : "Amiri";
  const { size, lines, lineHeight } = fitText(
    body, (n) => `${n}px "${face}"`, 64, 34, WIDTH - SIDE * 2, MAX_TEXT_HEIGHT, quran ? 2.05 : 1.8,
  );
  const top = title ? 262 : 150;
  const textHeight = lines.length * lineHeight;
  const bottom = (note ? 70 : 0) + (badge ? 96 : 0) + 104;
  const height = Math.max(540, top + textHeight + bottom);
  const { canvas, g } = base(WIDTH, height);
  const cx = WIDTH / 2;
  g.direction = "rtl";
  g.textAlign = "center";
  g.textBaseline = "middle";

  ornament(g, cx, 98);
  if (title) {
    g.fillStyle = C.gold;
    g.font = `${title.length > 28 ? 46 : 54}px "Amiri Bold"`;
    g.fillText(fit(g, title, WIDTH - SIDE * 2), cx, 176);
    divider(g, cx, 232);
  }

  const free = height - top - bottom;
  let y = top + Math.max(0, (free - textHeight) / 2) + lineHeight / 2;
  g.fillStyle = C.ivory;
  g.font = `${size}px "${face}"`;
  for (const line of lines) {
    g.fillText(line, cx, y);
    y += lineHeight;
  }

  if (note) {
    g.fillStyle = C.muted;
    g.font = '38px "Amiri"';
    g.fillText(note, cx, height - (badge ? 214 : 116));
  }
  if (badge) {
    g.direction = "ltr";
    pill(g, badge, cx, height - 136, '40px "Noto Sans SemiBold"');
  }
  return png(canvas);
}

/**
 * Prayer times of a city.
 * @param rows  [{ label, time, next }] in the order of the day
 */
export function renderPrayerCard({ lang, title, subtitle, rows, nextLine }) {
  const rtl = lang === "ar";
  const cols = 3;
  const tileH = 196;
  const gap = 22;
  const inner = WIDTH - (BAND + 40) * 2;
  const tileW = (inner - gap * (cols - 1)) / cols;
  const gridTop = subtitle ? 300 : 250;
  const gridRows = Math.ceil(rows.length / cols);
  const height = gridTop + gridRows * tileH + (gridRows - 1) * gap + (nextLine ? 196 : 110);
  const { canvas, g } = base(WIDTH, height);
  const cx = WIDTH / 2;
  const dir = rtl ? "rtl" : "ltr";
  g.direction = dir;
  g.textAlign = "center";
  g.textBaseline = "middle";

  ornament(g, cx, 98);
  g.fillStyle = C.gold;
  g.font = uiFont(lang, 52, true);
  g.fillText(fit(g, title, inner), cx, 176);
  if (subtitle) {
    g.fillStyle = C.muted;
    g.font = uiFont(lang, 32);
    g.fillText(fit(g, subtitle, inner), cx, 238);
  }

  const left = (WIDTH - inner) / 2;
  rows.forEach((r, k) => {
    const col = k % cols;
    const line = Math.floor(k / cols);
    const x = rtl ? left + (cols - 1 - col) * (tileW + gap) : left + col * (tileW + gap);
    const y = gridTop + line * (tileH + gap);
    g.fillStyle = r.next ? C.tileNext : C.tile;
    roundRect(g, x, y, tileW, tileH, 12);
    g.fill();
    g.strokeStyle = r.next ? C.gold : C.goldSoft;
    g.lineWidth = r.next ? 4 : 2;
    g.stroke();
    g.fillStyle = r.next ? C.gold : C.muted;
    g.font = uiFont(lang, 36, true);
    g.fillText(fit(g, r.label, tileW - 30), x + tileW / 2, y + 58);
    g.fillStyle = C.ivory;
    g.direction = "ltr";
    g.font = '72px "Noto Sans SemiBold"';
    g.fillText(r.time, x + tileW / 2, y + 132);
    g.direction = dir;
  });

  if (nextLine) {
    const y = height - 150;
    divider(g, cx, y - 30, 120);
    g.fillStyle = C.ivory;
    g.font = uiFont(lang, 38, true);
    g.fillText(fit(g, nextLine, inner), cx, y + 28);
  }
  return png(canvas);
}

/** "Time for prayer: Asr": the adhan notice */
export function renderAdhanCard({ lang, kicker, prayer, time, place }) {
  const height = 640;
  const { canvas, g } = base(WIDTH, height);
  const cx = WIDTH / 2;
  const dir = lang === "ar" ? "rtl" : "ltr";
  const width = WIDTH - SIDE * 2;
  g.direction = dir;
  g.textAlign = "center";
  g.textBaseline = "middle";
  ornament(g, cx, 100);
  g.fillStyle = C.muted;
  g.font = uiFont(lang, 40);
  g.fillText(fit(g, kicker, width), cx, 178);
  g.fillStyle = C.gold;
  g.font = uiFont(lang, 120, true);
  g.fillText(fit(g, prayer, width), cx, 290);
  divider(g, cx, 384);
  if (time) {
    g.fillStyle = C.ivory;
    g.direction = "ltr";
    g.font = '72px "Noto Sans SemiBold"';
    g.fillText(time, cx, 456);
    g.direction = dir;
  }
  g.fillStyle = C.muted;
  g.font = uiFont(lang, 40);
  g.fillText(fit(g, place, width), cx, time ? 534 : 470);
  return png(canvas);
}

/** A heading and a list of short points, e.g. the sunnahs of Friday */
export function renderListCard({ lang, title, subtitle = null, items, closing = null }) {
  const rtl = lang === "ar";
  const cjk = lang === "zh-Hans";
  const probe = createCanvas(WIDTH, 100).getContext("2d");
  probe.direction = rtl ? "rtl" : "ltr";
  const size = 42;
  const textWidth = WIDTH - SIDE * 2 - 52;
  const lineHeight = Math.round(size * (rtl ? 1.7 : 1.45));
  probe.font = uiFont(lang, size);
  const blocks = items.map((item) => wrap(probe, item, textWidth, cjk));
  // the list as one block in the middle: as wide as its longest line
  const widest = Math.max(...blocks.flat().map((l) => probe.measureText(l).width));
  const blockWidth = widest + 52;
  const gapBetween = 24;
  const listHeight = blocks.reduce((sum, b) => sum + b.length * lineHeight + gapBetween, -gapBetween);
  const top = subtitle ? 306 : 262;
  probe.font = uiFont(lang, 38, true);
  const closingLines = closing ? wrap(probe, closing, WIDTH - SIDE * 2, cjk).slice(0, 2) : [];
  const closingHeight = closingLines.length * 54;
  const height = top + listHeight + (closing ? 160 + closingHeight : 120);
  const { canvas, g } = base(WIDTH, height);
  const cx = WIDTH / 2;
  g.direction = rtl ? "rtl" : "ltr";
  g.textBaseline = "middle";
  g.textAlign = "center";
  ornament(g, cx, 98);
  g.fillStyle = C.gold;
  g.font = uiFont(lang, 58, true);
  g.fillText(fit(g, title, WIDTH - SIDE * 2), cx, 178);
  if (subtitle) {
    g.fillStyle = C.muted;
    g.font = uiFont(lang, 34);
    g.fillText(fit(g, subtitle, WIDTH - SIDE * 2), cx, 242);
  }

  g.textAlign = rtl ? "right" : "left";
  const edge = rtl ? cx + blockWidth / 2 : cx - blockWidth / 2;
  const textX = rtl ? edge - 52 : edge + 52;
  let y = top + lineHeight / 2;
  for (const lines of blocks) {
    g.fillStyle = C.gold;
    star(g, rtl ? edge - 14 : edge + 14, y, 11);
    g.fill();
    g.fillStyle = C.ivory;
    g.font = uiFont(lang, size);
    for (const line of lines) {
      g.fillText(line, textX, y);
      y += lineHeight;
    }
    y += gapBetween;
  }
  if (closing) {
    g.textAlign = "center";
    let cy = height - 104 - closingHeight + 27;
    divider(g, cx, cy - 50, 120);
    g.fillStyle = C.gold;
    g.font = uiFont(lang, 38, true);
    for (const line of closingLines) {
      g.fillText(fit(g, line, WIDTH - SIDE * 2), cx, cy);
      cy += 54;
    }
  }
  return png(canvas);
}

/**
 * What the voice room plays now, for the panel: the surah's name large, under it the reciter.
 * @param heading  a short line over the name ("Now reciting"), in the server's language
 * @param name     the surah's name (Arabic "سورة الكهف" on Arabic servers)
 * @param lines    up to two short lines under it (reciter; ayahs and place)
 */
export function renderNowCard({ lang, heading, name, lines = [], progress = null }) {
  const height = progress === null ? 560 : 610;
  const { canvas, g } = base(WIDTH, height);
  const cx = WIDTH / 2;
  const dir = lang === "ar" ? "rtl" : "ltr";
  const width = WIDTH - SIDE * 2;
  g.direction = dir;
  g.textAlign = "center";
  g.textBaseline = "middle";
  ornament(g, cx, 98);
  g.fillStyle = C.muted;
  g.font = uiFont(lang, 36);
  g.fillText(fit(g, heading, width), cx, 166);
  g.fillStyle = C.gold;
  g.font = lang === "ar" ? '96px "Amiri Bold"' : uiFont(lang, 80, true);
  g.fillText(fit(g, name, width), cx, 260);
  divider(g, cx, 346);
  g.fillStyle = C.ivory;
  g.font = uiFont(lang, 40, true);
  if (lines[0]) g.fillText(fit(g, lines[0], width), cx, 408);
  g.fillStyle = C.muted;
  g.font = uiFont(lang, 32);
  if (lines[1]) g.fillText(fit(g, lines[1], width), cx, 462);
  if (progress !== null) {
    // where in the Quran: surah n of 114, as a bar
    const barW = width - 80;
    const x = cx - barW / 2;
    g.fillStyle = C.tile;
    roundRect(g, x, height - 104, barW, 10, 5);
    g.fill();
    g.fillStyle = C.gold;
    const done = Math.max(10, barW * Math.min(1, Math.max(0, progress)));
    if (dir === "rtl") roundRect(g, x + barW - done, height - 104, done, 10, 5);
    else roundRect(g, x, height - 104, done, 10, 5);
    g.fill();
  }
  return png(canvas);
}

/** Any card a view describes: { kind: "prayer" | "adhan" | "list" | "now" } or a text card */
export function render(card) {
  if (card.kind === "prayer") return renderPrayerCard(card);
  if (card.kind === "adhan") return renderAdhanCard(card);
  if (card.kind === "list") return renderListCard(card);
  if (card.kind === "now") return renderNowCard(card);
  return renderCard(card);
}
