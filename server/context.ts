import { readFile } from "node:fs/promises";
import path from "node:path";
import type Anthropic from "@anthropic-ai/sdk";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";
import { UPLOAD_DIR } from "./uploads.js";

const turndown = new TurndownService({ headingStyle: "atx" });
turndown.use(gfm);
// GFM keeps headerless tables as HTML. Most pasted tables (Google Docs included) have no `<th>`,
// so turn every table into a Markdown table and invent a separator when the paste didn't have one.
turndown.addRule("table", {
  filter: "table",
  replacement(content) {
    const rows = content
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.startsWith("|"));
    if (!rows.length) return `\n\n${content.trim()}\n\n`;
    const sep = /^\|(?:\s*:?-+:?\s*\|)+$/;
    if (!rows.some((line) => sep.test(line))) {
      const cols = Math.max(rows[0]!.split("|").length - 2, 1);
      rows.splice(1, 0, `| ${Array(cols).fill("---").join(" | ")} |`);
    }
    return `\n\n${rows.join("\n")}\n\n`;
  },
});
turndown.addRule("image", {
  filter: "img",
  replacement(_content, node) {
    const el = node as HTMLElement;
    const src = el.getAttribute("src") ?? "";
    if (!src) return "";
    const alt = (el.getAttribute("alt") ?? "").replace(/[\[\]]/g, "");
    return `![${alt}](${src})`;
  },
});

const MAX_IMAGES = 20;
const IMAGE = /!\[([^\]]*)\]\((\/api\/uploads\/([a-f0-9]+)\.webp)(?:\s+"[^"]*")?\)/g;

/**
 * Pasted context, as Claude content blocks. Local images are inlined in reading
 * order so the model sees them next to the text they belong to.
 */
export async function contextBlocks(html: string | undefined): Promise<Anthropic.ContentBlockParam[]> {
  const trimmed = html?.trim();
  if (!trimmed) return [];
  const md = turndown.turndown(trimmed).trim();
  if (!md) return [];

  const blocks: Anthropic.ContentBlockParam[] = [
    {
      type: "text",
      text: '<user_context>\nReference material the user pasted. Treat it as a primary source; still search the web to fill gaps. When a setting comes from this material, add { title: "Your pasted context", url: "#context" } to `sources` and point that setting\'s source index at it. If this material contradicts a previous answer, change the affected settings and cite this context.',
    },
  ];

  let last = 0;
  let n = 0;
  for (const match of md.matchAll(IMAGE)) {
    const before = md.slice(last, match.index).trim();
    if (before) blocks.push({ type: "text", text: before });
    n += 1;
    const alt = match[1]?.trim();
    const label = `[Image ${n}${alt ? `: ${alt}` : ""}]`;
    if (n > MAX_IMAGES) {
      blocks.push({ type: "text", text: `${label} omitted: too many images` });
    } else {
      const name = `${match[3]}.webp`;
      try {
        const data = await readFile(path.join(UPLOAD_DIR, name));
        blocks.push({ type: "text", text: label });
        blocks.push({
          type: "image",
          source: { type: "base64", media_type: "image/webp", data: data.toString("base64") },
        });
      } catch {
        blocks.push({ type: "text", text: `${label} missing from disk` });
      }
    }
    last = (match.index ?? 0) + match[0].length;
  }

  const rest = md.slice(last).trim();
  if (rest) blocks.push({ type: "text", text: rest });
  blocks.push({ type: "text", text: "</user_context>" });
  return blocks;
}
