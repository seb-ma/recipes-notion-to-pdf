import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { firstLetter, hoursToDuration, minutesToDuration, renderBook, textToId } from "../src/book.ts";
import { recipe, ROOT_DIR, sampleConfig } from "./fixtures.ts";

Deno.test("minutesToDuration", () => {
	assertEquals(minutesToDuration(5), "5 min");
	assertEquals(minutesToDuration(45), "45 min");
	assertEquals(minutesToDuration(60), "1 h ");
	assertEquals(minutesToDuration(65), "1 h 05 min");
	assertEquals(minutesToDuration(150), "2 h 30 min");
});

Deno.test("hoursToDuration", () => {
	assertEquals(hoursToDuration(0.5), "30 min");
	assertEquals(hoursToDuration(1.5), "1 h 30 min");
	assertEquals(hoursToDuration(12), "12 h ");
});

Deno.test("textToId and firstLetter", () => {
	assertEquals(textToId("Crème brûlée (maison)"), "Creme_brulee__maison_");
	assertEquals(firstLetter("Éclair"), "É");
});

Deno.test("renderBook sorts the recipes and puts them in their section", async () => {
	const html = await renderBook(
		[
			recipe({ title: "Tiramisu" }),
			recipe({ title: "Éclair" }),
			recipe({ title: "Pain", type: undefined }),
		],
		await sampleConfig(),
		ROOT_DIR,
	);
	const section = (id: string) => html.split(`<section class="type" id="${id}">`)[1].split("</section>")[0];
	const desserts = section("Desserts");
	assert(desserts.indexOf('id="Eclair"') < desserts.indexOf('id="Tiramisu"'));
	assertStringIncludes(section("Autres"), 'id="Pain"');
	assert(!section("Plats").includes("<article"));
});

Deno.test("renderBook includes the properties, the content and the style", async () => {
	const html = await renderBook(
		[recipe({
			cover: "https://example.org/tarte.jpg",
			tags: [{ name: "Sucré", color: "pink" }],
			numberPersons: 6,
			preparationDuration: 90,
			temperature: 180,
		})],
		await sampleConfig(),
		ROOT_DIR,
	);
	for (
		const expected of [
			"<title>Recettes</title>",
			"@media print",
			'<span class="index-tag tag-color-pink">Sucré</span>',
			'src="https://example.org/tarte.jpg"',
			"1 h 30 min",
			"180 °C",
			"<p>Contenu</p>",
			`${ROOT_DIR}/img/desserts.svg`,
		]
	) {
		assertStringIncludes(html, expected);
	}
	assert(!html.includes('class="cookDuration"'));
});
