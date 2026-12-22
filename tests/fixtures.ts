import { parseConfig } from "../src/config.ts";
import type { Recipe } from "../src/types.ts";

export const ROOT_DIR = new URL("..", import.meta.url).pathname.replace(/\/$/, "");

export const sampleEnv = () => Deno.readTextFile(`${ROOT_DIR}/.env.sample`);

export const sampleConfig = async () => parseConfig(await sampleEnv());

export function recipe(overrides: Partial<Recipe> = {}): Recipe {
	return {
		pageId: "id",
		title: "Tarte",
		cover: undefined,
		type: "Dessert",
		tags: [],
		numberPersons: null,
		preparationDuration: null,
		cookDuration: null,
		restDuration: null,
		temperature: null,
		url: null,
		htmlContent: "<p>Contenu</p>",
		...overrides,
	};
}
