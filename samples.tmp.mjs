import { createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";
import { wrap, balance, tidy } from "./src/cards.js";
const OUT = "E:/zrzur-work/qb-preview/research/";
const W = 960;

const THEMES = {
  A: { name: "calm", bg: "#0F3A2F", text: "#F2EBDA", accent: "#CDB27A", soft: "#8FA99B", frame: null, arch: false },
  B: { name: "paper", bg: "#F3EDE1", text: "#143C31", accent: "#9C7B3C", soft: "#6F7E74", frame: "#CDBB93", arch: false },
  C: { name: "arch", bg: "#0F3A2F", text: "#F2EBDA", accent: "#CDB27A", soft: "#8FA99B", frame: null, arch: true },
};
const SAMPLES = [
  { id: "ayah", label: "آية", text: "أَلَا بِذِكۡرِ ٱللَّهِ تَطۡمَئِنُّ ٱلۡقُلُوبُ", ref: "الرعد ٢٨", quran: true },
  { id: "dhikr", label: "ذكر", text: "سُبْحَانَ اللهِ وَبِحَمْدِهِ، سُبْحَانَ اللهِ الْعَظِيمِ", note: "كلمتان خفيفتان على اللسان، ثقيلتان في الميزان، حبيبتان إلى الرحمن", ref: "البخاري ومسلم" },
  { id: "en", label: "REMEMBRANCE", text: "Glory be to Allah and praise Him, glory be to Allah the Almighty.", note: "Two words light on the tongue, heavy on the scale, loved by the Most Merciful.", ref: "Al-Bukhari and Muslim", en: true },
];

function star(g, cx, cy, r) {
  const inner = r * 0.7654;
  g.beginPath();
  for (let k = 0; k < 16; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 8, d = k % 2 ? inner : r;
    g.lineTo(cx + d * Math.cos(a), cy + d * Math.sin(a));
  }
  g.closePath();
}
function arch(g, x, y, w, h) { // a mihrab: straight sides, pointed top
  const r = w / 2, top = y + r * 0.9;
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x, top);
  g.quadraticCurveTo(x, y + r * 0.15, x + r, y);
  g.quadraticCurveTo(x + w, y + r * 0.15, x + w, top);
  g.lineTo(x + w, y + h);
  g.closePath();
}

function draw(t, s) {
  const probe = createCanvas(W, 10).getContext("2d");
  const face = s.en ? (px) => `${px}px "Noto Sans"` : (px) => `${px}px "${s.quran ? "Amiri Quran" : "Amiri"}"`;
  const size = s.en ? 46 : s.quran ? 66 : 60, lead = s.en ? 1.45 : s.quran ? 2.0 : 1.75;
  const side = t.arch ? 170 : 130, width = W - side * 2;
  probe.font = face(size);
  const lines = balance(probe, tidy(s.text), width, wrap(probe, tidy(s.text), width));
  const noteFont = s.en ? `30px "Noto Sans"` : `36px "Amiri"`;
  probe.font = noteFont;
  const notes = s.note ? balance(probe, s.note, width, wrap(probe, s.note, width)) : [];
  const textH = lines.length * size * lead, noteH = notes.length * 52;
  const content = 13 + 44 + 60 + textH + (notes.length ? 28 + noteH : 0) + 34 + 40 + 24;
  const top = t.arch ? 230 : 110, bottom = t.arch ? 90 : 110;
  const H = Math.max(620, content + top + bottom);
  const c = createCanvas(W, H), g = c.getContext("2d");
  g.fillStyle = t.bg; g.fillRect(0, 0, W, H);
  if (t.frame) { g.strokeStyle = t.frame; g.lineWidth = 2; g.strokeRect(30, 30, W - 60, H - 60); }
  if (t.arch) { g.strokeStyle = t.accent; g.lineWidth = 3; arch(g, 80, 46, W - 160, H - 92); g.stroke(); }
  g.textAlign = "center"; g.textBaseline = "middle"; g.direction = s.en ? "ltr" : "rtl";
  const cx = W / 2;
  let y = top + (H - top - bottom - content) / 2 + 13;
  g.fillStyle = t.accent; star(g, cx, y, 13); g.fill();
  y += 44;
  g.fillStyle = t.soft; g.font = s.en ? `600 22px "Noto Sans SemiBold"` : `30px "Amiri"`;
  if (s.en) g.letterSpacing = "4px";
  g.fillText(s.label, cx, y); g.letterSpacing = "0px";
  y += 60;
  g.fillStyle = t.text; g.font = face(size);
  for (const line of lines) { g.fillText(line, cx, y + (size * lead) / 2); y += size * lead; }
  if (notes.length) {
    y += 28; g.fillStyle = t.soft; g.font = noteFont;
    for (const line of notes) { g.fillText(line, cx, y + 26); y += 52; }
  }
  y += 34;
  g.fillStyle = t.accent; g.fillRect(cx - 36, y, 72, 2);
  y += 40; g.font = s.en ? `30px "Noto Sans"` : `38px "Amiri"`;
  g.fillText(s.en ? s.ref : `[ ${s.ref} ]`, cx, y);
  return c.toBuffer("image/png");
}

for (const [k, t] of Object.entries(THEMES))
  for (const s of SAMPLES) writeFileSync(`${OUT}${k}-${t.name}-${s.id}.png`, draw(t, s));
console.log("ok");
