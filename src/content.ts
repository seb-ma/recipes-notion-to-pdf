import type { Client } from "@notionhq/client";
import { marked } from "marked";
import { NotionToMarkdown } from "notion-to-md";

// deno-lint-ignore no-explicit-any
type Block = any;

/** Image with its caption, which plain Markdown would hide. */
function imageToFigure(block: Block): string {
	const image = block.image;
	const url = image.type === "external" ? image.external.url : image.file.url;
	const caption = image.caption.map((text: { plain_text: string }) => text.plain_text).join("");
	const escaped = caption.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
	const figcaption = caption ? `<figcaption>${escaped}</figcaption>` : "";
	return `<figure><img src="${url.replace(/"/g, "&quot;")}" alt="${escaped}">${figcaption}</figure>`;
}

/** Returns a function converting the content of a Notion page to HTML. */
export function createContentConverter(client: Client): (pageId: string) => Promise<string> {
	const converter = new NotionToMarkdown({ notionClient: client, config: { parseChildPages: false } });
	converter.setCustomTransformer("image", (block) => Promise.resolve(imageToFigure(block)));

	return async (pageId) => {
		const blocks = await converter.pageToMarkdown(pageId);
		const markdown = converter.toMarkdownString(blocks).parent ?? "";
		const html = await marked.parse(markdown, { gfm: true });
		// A closed toggle would not be printed
		return html.replaceAll("<details>", "<details open>");
	};
}
