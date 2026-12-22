import { assert, assertEquals, assertRejects } from "@std/assert";
import { join } from "@std/path";
import { renderBook } from "../src/book.ts";
import { findExecutable, findWeasyPrint, printPDF } from "../src/pdf.ts";
import { recipe, ROOT_DIR, sampleConfig } from "./fixtures.ts";

async function withTempDir(callback: (directory: string) => Promise<void>): Promise<void> {
	const directory = await Deno.makeTempDir();
	try {
		await callback(directory);
	} finally {
		await Deno.remove(directory, { recursive: true });
	}
}

/** Creates a shell script standing for the weasyprint command. */
async function fakeCommand(directory: string, script: string): Promise<string> {
	const file = join(directory, "weasyprint");
	await Deno.writeTextFile(file, `#!/bin/sh\n${script}\n`, { mode: 0o755 });
	return file;
}

Deno.test("findExecutable searches the PATH", () =>
	withTempDir(async (directory) => {
		const file = await fakeCommand(directory, "exit 0");
		assertEquals(await findExecutable("weasyprint", `/nonexistent:${directory}`), file);
		assertEquals(await findExecutable("absent", directory), undefined);
	}));

Deno.test("findWeasyPrint explains how to install a missing command", () =>
	withTempDir(async (directory) => {
		await assertRejects(() => findWeasyPrint(undefined, directory), Error, "pipx install weasyprint");
		await assertRejects(() => findWeasyPrint(join(directory, "absent")), Error, "Cannot run");
	}));

Deno.test("findWeasyPrint prefers the configured path", () =>
	withTempDir(async (directory) => {
		const file = await fakeCommand(directory, "echo WeasyPrint version 70.0");
		assertEquals(await findWeasyPrint(file, "/nonexistent"), file);
	}));

Deno.test("findWeasyPrint reports a broken installation", () =>
	withTempDir(async (directory) => {
		const file = await fakeCommand(directory, "echo 'cannot load library pango' >&2; exit 1");
		await assertRejects(() => findWeasyPrint(file), Error, "cannot load library pango");
	}));

Deno.test("printPDF reports a failure of the command", () =>
	withTempDir(async (directory) => {
		const file = await fakeCommand(directory, "exit 3");
		await assertRejects(() => printPDF("book.html", "book.pdf", file), Error, "exit code 3");
	}));

// Needs WeasyPrint and the network (fonts and icons come from CDN)
Deno.test(
	{ name: "printPDF with WeasyPrint", ignore: Deno.env.get("PDF_TEST") !== "1" },
	() =>
		withTempDir(async (directory) => {
			const html = join(directory, "book.html");
			const pdf = join(directory, "book.pdf");
			await Deno.writeTextFile(html, await renderBook([recipe()], await sampleConfig(), ROOT_DIR));
			await printPDF(html, pdf, await findWeasyPrint());
			const content = await Deno.readFile(pdf);
			assertEquals(new TextDecoder().decode(content.slice(0, 4)), "%PDF");
			assert(content.length > 10_000);
		}),
);
