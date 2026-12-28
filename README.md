# recipes-notion-to-pdf

This script permits to generate a PDF document that can be easily printed as a clean recipes book from recipes stored in a Notion database.
It generates:
- a book title (with an illustration)
- an index of all recipes in each section (with colored labels)
- a section for starters (with an illustration)
- a section for main dishes (with an illustration)
- a section for desserts (with an illustration)
- a section for sausages (with an illustration)
- a section for cocktails (with an illustration)
- a section for others (with an illustration)

For each recipe, it displays:
- title/name
- illustration (from Notion database)
- tags
- number of people
- preparation duration
- preparation duration
- cooking duration
- rest duration
- temperature
- recipe (page content)

Minimal internationalisation is done: all Notion database attributes name are settable in `.env`.

![sample](sample-recipe.jpg)

## Installation

```sh
git clone https://github.com/seb-ma/recipes-notion-to-pdf
cd recipes-notion-to-pdf
```

Requirements:

- [Deno](https://docs.deno.com/runtime/getting_started/installation/) 2.9 or later. Dependencies are downloaded at first run.
- [WeasyPrint](https://doc.courtbouillon.org/weasyprint/stable/first_steps.html), installed on the system (tested with version 70):
  `sudo dnf install weasyprint`, `sudo apt install weasyprint` or `pipx install weasyprint`.

The `weasyprint` command is searched in the `PATH`. Set `WEASYPRINT_PATH` in `.env` to use another one.
The script checks it before reading Notion, and explains how to install it if it is missing.

## Configuration

Create an application key to access the Notion database. See [Learn how to make your first API requests using the Notion API](https://developers.notion.com/docs/getting-started)

Copy `.env.sample` to `.env` and set parameters of the Notion database.
The Notion database must have some properties defined (cooking time and so on), each property name must be set according to the database.

```sh
cp .env.sample .env
nano .env
```

## Usage

```sh
deno task start /tmp/recipes
```

The PDF `/tmp/recipes.pdf` is then generated and ready to be printed.
NB: There is also a `.html` file in the same folder.
A relative path is relative to the folder of the project.

The Notion API is rate limited: with many recipes, the script waits when Notion asks for it.

Images which cannot be loaded are reported as warnings and left out of the PDF.

## Development

```sh
deno task check     # format, lint and types
deno task test      # unit tests, without access to Notion
deno task test:pdf  # PDF generation with WeasyPrint (needs it installed, and network access)
deno task lint      # format and fix the sources
deno task update:deps
deno task clean     # remove coverage/ and the recipes.html/pdf generated in the project folder
```

## Possible replacement of WeasyPrint

[weasyprint-ts](https://www.npmjs.com/package/weasyprint-ts) is a TypeScript port of WeasyPrint which would remove the
system dependency. It is not used for now: it is very recent (version 0.1.0, November 2026, a single author) and,
when tried on the whole book, it failed on the icon font (`Unknown font format`).
