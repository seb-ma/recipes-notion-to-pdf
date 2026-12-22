import { Client } from "@notionhq/client";
import type { PropertyNames } from "./config.ts";
import { parallel } from "./parallel.ts";
import type { RecipeMeta, Tag } from "./types.ts";

/**
 * Pinned version of the Notion API.
 * Since 2026-12-01, a data source query only returns the title property by default.
 */
export const NOTION_VERSION = "2026-03-11";

/** Number of items beyond which a page object truncates a paginated property. */
const TRUNCATION_LIMIT = 25;

// deno-lint-ignore no-explicit-any
type Json = any;

/** Subset of the Notion client used to read the recipes. */
export interface NotionApi {
	databases: { retrieve(args: { database_id: string }): Promise<Json> };
	dataSources: { query(args: { data_source_id: string; start_cursor?: string }): Promise<Json> };
	pages: {
		properties: { retrieve(args: { page_id: string; property_id: string; start_cursor?: string }): Promise<Json> };
	};
}

export function createNotionClient(auth: string): Client {
	// The API is rate limited: wait as long as asked instead of failing
	return new Client({
		auth,
		notionVersion: NOTION_VERSION,
		retry: { maxRetries: 10, maxRetryDelayMs: 120_000 },
	});
}

export function getPropertyValueFromType(property: Json): Json {
	switch (property?.type) {
		case "title": {
			// An array in a page object, a single element in a property item
			return [property.title].flat().map((text) => text.plain_text).join("");
		}
		case "select":
			return property.select?.name;
		case "multi_select":
			return (property.multi_select as Tag[])
				.map(({ name, color }) => ({ name, color }))
				.sort((a, b) => a.name.localeCompare(b.name));
		case "number":
			return property.number;
		case "url":
			return property.url;
		default:
			console.error(property);
			throw new Error(`Type not handled - to be implemented: ${property?.type}`);
	}
}

export async function getPropertyValue(client: NotionApi, page: Json, name: string): Promise<Json> {
	const property = page.properties[name];
	if (!property) {
		throw new Error(`Property "${name}" not found in the Notion database`);
	}
	if (property.type !== "title" || property.title.length < TRUNCATION_LIMIT) {
		return getPropertyValueFromType(property);
	}

	// The title may be truncated: read all its items
	const items: Json[] = [];
	let cursor: string | undefined;
	do {
		const response = await client.pages.properties.retrieve({
			page_id: page.id,
			property_id: property.id,
			start_cursor: cursor,
		});
		items.push(...response.results);
		cursor = response.next_cursor ?? undefined;
	} while (cursor);
	return items.map(getPropertyValueFromType).join("");
}

async function getDataSourceId(client: NotionApi, databaseId: string): Promise<string> {
	const { data_sources: dataSources } = await client.databases.retrieve({ database_id: databaseId });
	if (!dataSources?.length) {
		throw new Error(`No data source found in database ${databaseId}`);
	}
	if (dataSources.length > 1) {
		console.warn(`Several data sources in the database, only "${dataSources[0].name}" is read`);
	}
	return dataSources[0].id;
}

export async function getRecipes(
	client: NotionApi,
	databaseId: string,
	names: PropertyNames,
	concurrency = 6,
): Promise<RecipeMeta[]> {
	const dataSourceId = await getDataSourceId(client, databaseId);
	const pages: Json[] = [];
	let cursor: string | undefined;
	do {
		const response = await client.dataSources.query({ data_source_id: dataSourceId, start_cursor: cursor });
		pages.push(...response.results);
		cursor = response.next_cursor ?? undefined;
	} while (cursor);
	console.info(`${pages.length} recipes successfully identified.`);

	return await parallel(pages, concurrency, async (page) => {
		const value = (name: string) => getPropertyValue(client, page, name);
		return {
			pageId: page.id,
			title: await value(names.name),
			cover: page.cover?.external?.url,
			type: await value(names.type),
			tags: await value(names.tags),
			numberPersons: await value(names.numberPersons),
			preparationDuration: await value(names.preparationDuration),
			cookDuration: await value(names.cookDuration),
			restDuration: await value(names.restDuration),
			temperature: await value(names.temperature),
			url: await value(names.url),
		};
	});
}
