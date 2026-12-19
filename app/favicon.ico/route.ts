import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function GET() {
  const favicon = await readFile(join(process.cwd(), "public/favicon.svg"), "utf8");
  return new Response(favicon, {
    headers: {
      "Cache-Control": "public, max-age=86400",
      "Content-Type": "image/svg+xml"
    }
  });
}
