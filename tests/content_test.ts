import { Client } from "@notionhq/client";
import { assertEquals, assertStringIncludes } from "@std/assert";
import { createContentConverter } from "../src/content.ts";

const richText = (content: string) => [{
	type: "text",
	plain_text: content,
	text: { content, link: null },
	href: null,
	annotations: { bold: false, italic: false, strikethrough: false, underline: false, code: false, color: "default" },
}];

let count = 0;
const block = (type: string, data: unknown, has_children = false) => ({
	object: "block",
	id: `block-${count++}`,
	type,
	has_children,
	[type]: data,
});
const item = (content: string, type = "paragraph", has_children = false) =>
	block(type, { rich_text: richText(content) }, has_children);

/** Real client whose HTTP calls are answered from the given blocks, two levels of pagination included. */
function converter(children: Record<string, unknown[]>) {
	const fetch = (url: string) => {
		const { pathname, searchParams } = new URL(url);
		const id = pathname.split("/").at(-2)!;
		const start = Number(searchParams.get("start_cursor") ?? 0);
		const all = children[id] ?? [];
		const next = start + 100 < all.length ? String(start + 100) : null;
		return Promise.resolve(Response.json({ results: all.slice(start, start + 100), next_cursor: next }));
	};
	return createContentConverter(new Client({ auth: "test", fetch }));
}

Deno.test("converts titles, paragraphs and lists", async () => {
	const html = await converter({
		page: [
			item("Ingrédients", "heading_2"),
			item("Farine", "bulleted_list_item"),
			item("Mélanger", "numbered_list_item"),
			item("Cuire", "numbered_list_item"),
			item("Servir chaud"),
		],
	})("page");
	assertStringIncludes(html, "<h2>Ingrédients</h2>");
	assertStringIncludes(html, "<ul>\n<li>Farine</li>");
	assertStringIncludes(html, "<ol>\n<li>Mélanger</li>\n<li>Cuire</li>\n</ol>");
	assertStringIncludes(html, "<p>Servir chaud</p>");
});

Deno.test("reads nested blocks", async () => {
	const parent = item("Pâte", "bulleted_list_item", true);
	const html = await converter({ page: [parent], [parent.id]: [item("Beurre", "bulleted_list_item")] })("page");
	assertStringIncludes(html, "<li>Pâte<ul>\n<li>Beurre</li>");
});

Deno.test("renders an open toggle with its content", async () => {
	const toggle = item("Variante", "toggle", true);
	const html = await converter({ page: [toggle], [toggle.id]: [item("Avec du miel")] })("page");
	assertStringIncludes(html, "<details open>");
	assertStringIncludes(html, "Variante");
	assertStringIncludes(html, "Avec du miel");
});

Deno.test("keeps the caption of an image and escapes it", async () => {
	const image = block("image", {
		type: "external",
		external: { url: "https://example.org/a.jpg" },
		caption: [{ plain_text: 'Le "plat" <fini>' }],
	});
	const html = await converter({ page: [image] })("page");
	assertStringIncludes(html, '<img src="https://example.org/a.jpg"');
	assertStringIncludes(html, "<figcaption>Le &quot;plat&quot; &lt;fini></figcaption>");
});

Deno.test("reads more than 100 blocks", async () => {
	const blocks = Array.from({ length: 150 }, (_, i) => item(`Étape ${i + 1}`));
	const html = await converter({ page: blocks })("page");
	assertStringIncludes(html, "<p>Étape 150</p>");
});

Deno.test("converts an empty page to an empty string", async () => {
	assertEquals(await converter({})("page"), "");
});
