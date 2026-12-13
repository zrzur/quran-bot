import { createCanvas, loadImage } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";
const D = "E:/zrzur-work/qb-preview/photo-proposals/";
const cols = [["sky", "1 · النص في السماء"], ["centre", "2 · النص في الوسط"], ["frame", "3 · داخل إطار"]];
const rows = ["ayah", "dhikr", "adhan"];
const CW = 360, CH = 450, GAP = 24, HEAD = 64;
const g = createCanvas(GAP + 3 * (CW + GAP), HEAD + 3 * (CH + GAP)).getContext("2d");
g.fillStyle = "#313338"; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
g.fillStyle = "#F2F3F5"; g.font = '30px "Amiri"'; g.textAlign = "center";
await import("./src/cards.js");
for (const [k, [c, l]] of cols.entries()) {
  g.fillText(l, GAP + k * (CW + GAP) + CW / 2, 44);
  for (const [r, row] of rows.entries()) g.drawImage(await loadImage(`${D}${c}-${row}.jpg`), GAP + k * (CW + GAP), HEAD + r * (CH + GAP), CW, CH);
}
writeFileSync(`${D}sheet.jpg`, g.canvas.toBuffer("image/jpeg", 90));
console.log("sheet");
