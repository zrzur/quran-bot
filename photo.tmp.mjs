import { createCanvas, loadImage } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";
import { wrap, balance } from "./src/cards.js";
const P = "E:/zrzur-work/qb-preview/photos/", OUT = "E:/zrzur-work/qb-preview/photo-proposals/";
const W = 1080, H = 1350;

const CARDS = {
  ayah: { main: "فَٱسۡتَغۡفِرُوهُ ثُمَّ تُوبُوٓاْ إِلَيۡهِ", quran: true, sub: "So ask His forgiveness, then turn to Him in repentance.", ref: "هود ٦١", foot: "سُورَةُ هُود" },
  dhikr: { main: "سُبْحَانَ اللهِ وَبِحَمْدِهِ، سُبْحَانَ اللهِ الْعَظِيمِ", sub: "كلمتان خفيفتان على اللسان، ثقيلتان في الميزان، حبيبتان إلى الرحمن", subAr: true, ref: "البخاري ومسلم", foot: "أذكار" },
  adhan: { kicker: "حان الآن موعد أذان", big: "المغرب", time: "٤:٥٢ م", place: "دمشق", foot: "حَيَّ عَلَى الصَّلَاة" },
};
const STYLES = {
  sky: { photos: { ayah: "forest", dhikr: "ridges", adhan: "sea" } },
  centre: { photos: { ayah: "valley", dhikr: "dusk", adhan: "snownight" } },
  frame: { photos: { ayah: "stars", dhikr: "rock", adhan: "forest" } },
};

function cover(g, img) {
  const s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s;
  g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}
function shade(g, y0, y1, a0, a1) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, `rgba(6,14,12,${a0})`); gr.addColorStop(1, `rgba(6,14,12,${a1})`);
  g.fillStyle = gr; g.fillRect(0, y0, W, y1 - y0);
}
function text(g, s, x, y, font, color, shadow = 14) {
  g.font = font; g.fillStyle = color;
  g.shadowColor = "rgba(0,0,0,0.55)"; g.shadowBlur = shadow; g.fillText(s, x, y); g.shadowBlur = 0;
}
function lines(g, s, font, width) { g.font = font; return balance(g, s, width, wrap(g, s, width)); }
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/** the text block; returns its height when draw=false */
function block(g, kind, c, cx, y0, width, draw, big = 1) {
  const IV = "#F7F3EA", SOFT = "rgba(247,243,234,0.82)", GOLD = "#E6CF98";
  let y = y0;
  const put = (s, font, color, lead) => { if (draw) text(g, s, cx, y + lead / 2, font, color); y += lead; };
  if (kind === "adhan") {
    put(c.kicker, `${44 * big}px "Amiri"`, SOFT, 70 * big);
    put(c.big, `${130 * big}px "Amiri Bold"`, IV, 170 * big);
    y += 10;
    put(c.time, `${70 * big}px "Amiri Bold"`, GOLD, 96 * big);
    put(c.place, `${40 * big}px "Amiri"`, SOFT, 60 * big);
    return y - y0;
  }
  const mf = c.quran ? `${78 * big}px "Amiri Quran"` : `${68 * big}px "Amiri Bold"`;
  const ml = lines(g, c.quran ? `﴿ ${c.main} ﴾` : c.main, mf, c.quran ? width : Math.min(width, 700));
  for (const l of ml) put(l, mf, IV, (c.quran ? 150 : 110) * big);
  y += 14;
  const sf = c.subAr ? `${38 * big}px "Amiri"` : `${32 * big}px "Noto Sans"`;
  g.direction = c.subAr ? "rtl" : "ltr";
  for (const l of lines(g, c.sub, sf, width - 40)) put(l, sf, SOFT, (c.subAr ? 60 : 50) * big);
  g.direction = "rtl";
  y += 18;
  put(`[ ${c.ref} ]`, `${44 * big}px "Amiri"`, GOLD, 70 * big);
  return y - y0;
}

for (const [style, st] of Object.entries(STYLES)) for (const [kind, c] of Object.entries(CARDS)) {
  const cv = createCanvas(W, H), g = cv.getContext("2d");
  cover(g, await loadImage(`${P}${st.photos[kind]}.jpg`));
  g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "rtl";
  const cx = W / 2;
  if (style === "sky") {
    shade(g, 0, H * 0.62, 0.62, 0); shade(g, H * 0.8, H, 0, 0.45);
    const h = block(g, kind, c, cx, 0, 880, false, 0.9);
    block(g, kind, c, cx, Math.max(110, H * 0.25 - h / 2), 880, true, 0.9);
    text(g, c.foot, cx, H - 90, `40px "Amiri"`, "rgba(247,243,234,0.85)");
  } else if (style === "centre") {
    g.fillStyle = "rgba(6,14,12,0.48)"; g.fillRect(0, 0, W, H);
    const h = block(g, kind, c, cx, 0, 900, false);
    block(g, kind, c, cx, (H - h) / 2, 900, true);
    text(g, c.foot, cx, H - 90, `36px "Amiri"`, "rgba(247,243,234,0.75)");
  } else {
    g.fillStyle = "rgba(6,14,12,0.18)"; g.fillRect(0, 0, W, H);
    const h = block(g, kind, c, cx, 0, 760, false, 0.85);
    const ph = h + 140, py = (H - ph) / 2;
    roundRect(g, 110, py, W - 220, ph, 26); g.fillStyle = "rgba(10,24,20,0.62)"; g.fill();
    roundRect(g, 126, py + 16, W - 252, ph - 32, 18); g.strokeStyle = "rgba(230,207,152,0.75)"; g.lineWidth = 2; g.stroke();
    block(g, kind, c, cx, py + 70, 760, true, 0.85);
    text(g, c.foot, cx, H - 90, `36px "Amiri"`, "rgba(247,243,234,0.85)");
  }
  writeFileSync(`${OUT}${style}-${kind}.jpg`, cv.toBuffer("image/jpeg", 88));
}
console.log("ok");
