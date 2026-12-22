import { join } from "@std/path";
import Handlebars from "handlebars";
import type { Config } from "./config.ts";
import type { Recipe } from "./types.ts";

export function minutesToDuration(mins: number): string {
	const hours = mins < 60 ? "" : `${Math.trunc(mins / 60)} h `;
	const minutes = mins % 60 === 0 ? "" : `${((mins < 60 ? "" : "0") + mins % 60).slice(-2)} min`;
	return hours + minutes;
}

export function hoursToDuration(hrs: number): string {
	const hours = hrs < 1 ? "" : `${Math.trunc(hrs)} h `;
	const minutes = hrs - Math.trunc(hrs) === 0
		? ""
		: `${((hrs < 1 ? "" : "0") + Math.trunc((hrs - Math.floor(hrs)) * 60)).slice(-2)} min`;
	return hours + minutes;
}

export function textToId(text: string): string {
	return text.normalize("NFKD").replace(/\p{Diacritic}/gu, "").replace(/[^\w]/g, "_");
}

export function firstLetter(text: string): string {
	return text.substring(0, 1);
}

/** Renders the whole book to HTML. rootDir holds the template, the style sheet and the images. */
export async function renderBook(recipes: readonly Recipe[], config: Config, rootDir: string): Promise<string> {
	const [template, css] = await Promise.all([
		Deno.readTextFile(join(rootDir, "book.handlebars")),
		Deno.readTextFile(join(rootDir, "style.css")),
	]);

	const handlebars = Handlebars.create();
	handlebars.registerHelper({ firstLetter, minutesToDuration, hoursToDuration, textToId });

	const sorted = recipes.toSorted((a, b) => a.title.localeCompare(b.title));
	return handlebars.compile(template)({
		title: config.bookTitle,
		cover: join(rootDir, "img", "cover.svg"),
		sections: config.sections.map((section) => ({
			title: section.title,
			cover: join(rootDir, "img", section.image),
			recipes: sorted.filter((recipe) => recipe.type === section.type),
		})),
		// Functions for handlebars template
		cssBook: () => css,
	});
}
