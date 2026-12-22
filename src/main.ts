import { dirname, fromFileUrl, join, resolve } from "@std/path";
import { renderBook } from "./book.ts";
import { loadConfig } from "./config.ts";
import { createContentConverter } from "./content.ts";
import { createNotionClient, getRecipes } from "./notion.ts";
import { parallel } from "./parallel.ts";
import { findWeasyPrint, printPDF } from "./pdf.ts";

const CONCURRENCY = 6;

async function main(args: string[]): Promise<void> {
	const rootDir = dirname(dirname(fromFileUrl(import.meta.url)));
	const output = resolve(args[0] ?? "./recipes");
	const config = await loadConfig(join(rootDir, ".env"));
	// Fail before the long download if WeasyPrint is missing
	const weasyprint = await findWeasyPrint(config.weasyprintPath);

	const client = createNotionClient(config.notionKey);
	const metas = await getRecipes(client, config.databaseId, config.properties, CONCURRENCY);
	const toHtml = createContentConverter(client);
	const recipes = await parallel(metas, CONCURRENCY, async (recipe) => {
		console.info(`Get recipe content for ${recipe.title}`);
		return { ...recipe, htmlContent: await toHtml(recipe.pageId) };
	});

	await Deno.writeTextFile(`${output}.html`, await renderBook(recipes, config, rootDir));
	console.info(`File ${output}.html created`);
	console.info("Generate pdf");
	await printPDF(`${output}.html`, `${output}.pdf`, weasyprint);
	console.info(`File ${output}.pdf created`);
}

if (import.meta.main) {
	try {
		await main(Deno.args);
	} catch (error) {
		console.error(error);
		Deno.exit(1);
	}
}
