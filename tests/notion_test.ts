import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import { getPropertyValue, getPropertyValueFromType, getRecipes, type NotionApi } from "../src/notion.ts";
import { parallel } from "../src/parallel.ts";
import { sampleConfig } from "./fixtures.ts";

const text = (value: string) => ({ plain_text: value });

function fakeClient(overrides: Partial<NotionApi> = {}): NotionApi {
	const unexpected = () => Promise.reject(new Error("Unexpected call"));
	return {
		databases: { retrieve: () => Promise.resolve({ data_sources: [{ id: "source", name: "Recettes" }] }) },
		dataSources: { query: unexpected },
		pages: { properties: { retrieve: unexpected } },
		...overrides,
	};
}

Deno.test("getPropertyValueFromType reads each handled type", () => {
	assertEquals(getPropertyValueFromType({ type: "title", title: [text("Tarte "), text("Tatin")] }), "Tarte Tatin");
	assertEquals(getPropertyValueFromType({ type: "title", title: text("Tarte") }), "Tarte");
	assertEquals(getPropertyValueFromType({ type: "select", select: { name: "Plat" } }), "Plat");
	assertEquals(getPropertyValueFromType({ type: "select", select: null }), undefined);
	assertEquals(getPropertyValueFromType({ type: "number", number: 4 }), 4);
	assertEquals(getPropertyValueFromType({ type: "url", url: "https://example.org" }), "https://example.org");
	assertEquals(
		getPropertyValueFromType({
			type: "multi_select",
			multi_select: [{ id: "1", name: "b", color: "red" }, { id: "2", name: "a", color: "blue" }],
		}),
		[{ name: "a", color: "blue" }, { name: "b", color: "red" }],
	);
});

Deno.test("getPropertyValueFromType rejects an unknown type", () => {
	assertThrows(() => getPropertyValueFromType({ type: "checkbox" }), Error, "Type not handled");
});

Deno.test("getPropertyValue names a property missing from the database", async () => {
	await assertRejects(() => getPropertyValue(fakeClient(), { properties: {} }, "Nom"), Error, '"Nom" not found');
});

Deno.test("getPropertyValue reads all the pages of a truncated title", async () => {
	const client = fakeClient({
		pages: {
			properties: {
				retrieve: ({ start_cursor }) =>
					Promise.resolve(
						start_cursor
							? { results: [{ type: "title", title: text("b") }], next_cursor: null }
							: { results: [{ type: "title", title: text("a") }], next_cursor: "next" },
					),
			},
		},
	});
	const page = { id: "p", properties: { Nom: { id: "title", type: "title", title: Array(25).fill(text("x")) } } };
	assertEquals(await getPropertyValue(client, page, "Nom"), "ab");
});

Deno.test("getRecipes reads all the pages of the data source", async () => {
	const { properties: names } = await sampleConfig();
	const page = (id: string, title: string) => ({
		id,
		cover: { external: { url: `https://example.org/${id}.jpg` } },
		properties: {
			[names.name]: { type: "title", title: [text(title)] },
			[names.type]: { type: "select", select: { name: "Plat" } },
			[names.tags]: { type: "multi_select", multi_select: [] },
			[names.numberPersons]: { type: "number", number: 2 },
			[names.preparationDuration]: { type: "number", number: 15 },
			[names.cookDuration]: { type: "number", number: null },
			[names.restDuration]: { type: "number", number: null },
			[names.temperature]: { type: "number", number: 180 },
			[names.url]: { type: "url", url: null },
		},
	});
	const client = fakeClient({
		dataSources: {
			query: ({ data_source_id, start_cursor }) => {
				assertEquals(data_source_id, "source");
				return Promise.resolve(
					start_cursor
						? { results: [page("2", "B")], next_cursor: null }
						: { results: [page("1", "A")], next_cursor: "next" },
				);
			},
		},
	});

	const recipes = await getRecipes(client, "database", names);

	assertEquals(recipes.map((r) => r.title), ["A", "B"]);
	assertEquals(recipes[0], {
		pageId: "1",
		title: "A",
		cover: "https://example.org/1.jpg",
		type: "Plat",
		tags: [],
		numberPersons: 2,
		preparationDuration: 15,
		cookDuration: null,
		restDuration: null,
		temperature: 180,
		url: null,
	});
});

Deno.test("getRecipes rejects a database without data source", async () => {
	const client = fakeClient({ databases: { retrieve: () => Promise.resolve({ data_sources: [] }) } });
	const { properties } = await sampleConfig();
	await assertRejects(() => getRecipes(client, "database", properties), Error, "No data source");
});

Deno.test("parallel keeps the order and limits the concurrency", async () => {
	const items = [5, 1, 4, 2, 3];
	let running = 0;
	let max = 0;
	const result = await parallel(items, 2, async (item) => {
		max = Math.max(max, ++running);
		await new Promise((resolve) => setTimeout(resolve, item));
		running--;
		return item * 10;
	});
	assertEquals(result, [50, 10, 40, 20, 30]);
	assertEquals(max, 2);
	assertEquals(items, [5, 1, 4, 2, 3]);
});
