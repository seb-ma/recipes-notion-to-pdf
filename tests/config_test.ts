import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import { loadConfig, parseConfig } from "../src/config.ts";
import { sampleConfig, sampleEnv } from "./fixtures.ts";

Deno.test("parseConfig reads .env.sample, with its spaces, comments and accents", async () => {
	const config = await sampleConfig();
	assertEquals(config.properties.name, "Nom");
	assertEquals(config.properties.tags, "Étiquettes");
	assertEquals(config.properties.temperature, "Température (°C)");
	assertEquals(config.bookTitle, "Recettes");
	assertEquals(config.weasyprintPath, undefined);
	assertEquals(config.sections.map((s) => s.type), ["Entrée", "Plat", "Dessert", "Sauce", "Cocktail", undefined]);
	assertEquals(config.sections.map((s) => s.title).at(-1), "Autres");
});

Deno.test("parseConfig reads an optional WeasyPrint path", async () => {
	const config = parseConfig(`${await sampleEnv()}\nWEASYPRINT_PATH = "/opt/weasyprint"\n`);
	assertEquals(config.weasyprintPath, "/opt/weasyprint");
});

Deno.test("parseConfig names the missing variable", () => {
	assertThrows(() => parseConfig('NOTION_KEY = "x"'), Error, "NOTION_DATABASE_ID");
});

Deno.test("loadConfig explains how to create a missing .env", async () => {
	await assertRejects(() => loadConfig("/nonexistent/.env"), Error, "You must copy .env.sample to .env");
});
