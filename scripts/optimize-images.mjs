import { stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const publicRoot = new URL("../public/", import.meta.url);
const images = [
  ...["hero", "story-1", "story-2", "story-3"].flatMap((name) => [
    { source: `landing/${name}-desktop.jpg`, width: 1400 },
    { source: `landing/${name}-mobile.jpg`, width: 720 }
  ]),
  { source: "landing/story-4-desktop.jpg", width: 1400 },
  { source: "landing/story-4-desktop.jpg", output: "landing/story-4-mobile.optimized.webp", width: 720 },
  ...[1, 2, 3, 4].map((number) => ({ source: `landing/how-${number}.jpg`, width: 480, quality: 55 })),
  { source: "landing/pricing-desktop.png", width: 1400, alphaQuality: 60 },
  { source: "landing/pricing-mobile.png", width: 720 },
  ...[1, 2, 3].map((number) => ({ source: `landing/review-${number}.png`, width: 720, quality: 65 })),
  { source: "account/sections-background-desktop.png", width: 1600, quality: 62 },
  { source: "account/sections-background-mobile.png", width: 800, quality: 62 },
  { source: "account/child-scroll.png", width: 900, quality: 80 }
];

let totalBefore = 0;
let totalAfter = 0;
for (const { source, output, width, quality = 60, alphaQuality = 90 } of images) {
  const sourcePath = fileURLToPath(new URL(source, publicRoot));
  const outputPath = fileURLToPath(new URL(output ?? source.replace(/\.(jpg|png)$/u, ".optimized.webp"), publicRoot));
  const previousPath = sourcePath.replace(/\.(jpg|png)$/u, ".webp");
  const previous = await stat(previousPath).catch(() => null);
  // Каждый запуск использует прежний ресурс, а не результат предыдущего сжатия.
  await sharp(previous ? previousPath : sourcePath)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, alphaQuality, effort: 6 })
    .toFile(outputPath);

  const before = previous ?? await stat(sourcePath);
  const after = await stat(outputPath);
  if (!output && after.size >= before.size) {
    throw new Error(`Изображение не стало меньше: ${source}`);
  }
  if (!output) totalBefore += before.size;
  totalAfter += after.size;
  console.log(`${source}: ${Math.round(before.size / 1024)} → ${Math.round(after.size / 1024)} КБ`);

  if (/^landing\/(how-[1-4]|review-[1-3])\./u.test(source)) {
    await sharp(outputPath)
      .jpeg({ quality: source.includes("review-") ? 78 : 70, mozjpeg: true })
      .toFile(outputPath.replace(".optimized.webp", ".fallback.jpg"));
  }
}

console.log(`Суммарный вес используемых вариантов: ${(totalBefore / 1024 / 1024).toFixed(2)} → ${(totalAfter / 1024 / 1024).toFixed(2)} МБ`);
