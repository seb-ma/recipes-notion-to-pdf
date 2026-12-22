import { parse } from "@std/dotenv/parse";

export const SECTION_KEYS = ["STARTER", "MAIN", "DESSERT", "SAUSAGE", "COCKTAIL", "OTHER"] as const;

const SECTION_IMAGES: Record<typeof SECTION_KEYS[number], string> = {
	STARTER: "starters.svg",
	MAIN: "dishes.svg",
	DESSERT: "desserts.svg",
	SAUSAGE: "sausages.svg",
	COCKTAIL: "drinks.svg",
	OTHER: "others.svg",
};

export interface SectionConfig {
	title: string;
	/** Value of the Notion "type" property. Undefined gathers the recipes without type. */
	type: string | undefined;
	image: string;
}

export interface PropertyNames {
	name: string;
	type: string;
	tags: string;
	numberPersons: string;
	preparationDuration: string;
	cookDuration: string;
	restDuration: string;
	temperature: string;
	url: string;
}

export interface Config {
	notionKey: string;
	databaseId: string;
	properties: PropertyNames;
	bookTitle: string;
	sections: SectionConfig[];
	weasyprintPath: string | undefined;
}

export function parseConfig(content: string): Config {
	const env = parse(content);
	const required = (key: string): string => {
		const value = env[key];
		if (!value) {
			throw new Error(`Missing variable ${key} in .env`);
		}
		return value;
	};

	return {
		notionKey: required("NOTION_KEY"),
		databaseId: required("NOTION_DATABASE_ID"),
		properties: {
			name: required("NOTION_DB_NAME"),
			type: required("NOTION_DB_TYPE"),
			tags: required("NOTION_DB_TAGS"),
			numberPersons: required("NOTION_DB_NB_PERSONS"),
			preparationDuration: required("NOTION_DB_PREPA_DURATION"),
			cookDuration: required("NOTION_DB_COOK_DURATION"),
			restDuration: required("NOTION_DB_REST_DURATION"),
			temperature: required("NOTION_DB_TEMPERATURE"),
			url: required("NOTION_DB_RECIPE_URL"),
		},
		bookTitle: env.BOOK_TITLE ?? "",
		sections: SECTION_KEYS.map((key) => ({
			title: env[`SECTION_${key}`] ?? "",
			type: env[`NOTION_DB_TYPE_${key}`],
			image: SECTION_IMAGES[key],
		})),
		weasyprintPath: env.WEASYPRINT_PATH || undefined,
	};
}

export async function loadConfig(path: string): Promise<Config> {
	let content: string;
	try {
		content = await Deno.readTextFile(path);
	} catch (error) {
		if (error instanceof Deno.errors.NotFound) {
			throw new Error("You must copy .env.sample to .env and changes values", { cause: error });
		}
		throw error;
	}
	return parseConfig(content);
}
