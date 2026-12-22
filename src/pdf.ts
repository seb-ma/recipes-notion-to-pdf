import { DELIMITER, join } from "@std/path";

const INSTALL_HELP = `WeasyPrint is required to generate the PDF.
Install it (for example "sudo dnf install weasyprint", "sudo apt install weasyprint" or "pipx install weasyprint"),
or set WEASYPRINT_PATH in .env. See https://doc.courtbouillon.org/weasyprint/stable/first_steps.html`;

/** Resolution of the images in the PDF: enough to print, and much lighter than the original ones. */
const IMAGE_OPTIONS = ["--dpi", "150", "--jpeg-quality", "80", "--optimize-images"];

/** Returns the path of an executable found in the PATH, or undefined. */
export async function findExecutable(name: string, path = Deno.env.get("PATH") ?? ""): Promise<string | undefined> {
	for (const directory of path.split(DELIMITER).filter(Boolean)) {
		const candidate = join(directory, name);
		try {
			if ((await Deno.stat(candidate)).isFile) {
				return candidate;
			}
		} catch (error) {
			if (!(error instanceof Deno.errors.NotFound || error instanceof Deno.errors.PermissionDenied)) {
				throw error;
			}
		}
	}
	return undefined;
}

/**
 * Returns the WeasyPrint command, after checking that it runs.
 * configuredPath takes precedence over the PATH.
 */
export async function findWeasyPrint(configuredPath?: string, path?: string): Promise<string> {
	const executable = configuredPath ?? await findExecutable("weasyprint", path);
	if (!executable) {
		throw new Error(`"weasyprint" not found in PATH.\n${INSTALL_HELP}`);
	}
	let output: Deno.CommandOutput;
	try {
		output = await new Deno.Command(executable, { args: ["--version"] }).output();
	} catch (error) {
		throw new Error(`Cannot run "${executable}".\n${INSTALL_HELP}`, { cause: error });
	}
	if (!output.success) {
		const details = new TextDecoder().decode(output.stderr).trim();
		throw new Error(`"${executable} --version" failed.\n${details}\n${INSTALL_HELP}`);
	}
	console.info(`Using ${new TextDecoder().decode(output.stdout).trim()} (${executable})`);
	return executable;
}

/** Prints an HTML file to a PDF file. Warnings, like images which cannot be loaded, are displayed. */
export async function printPDF(htmlFile: string, pdfFile: string, weasyprint: string): Promise<void> {
	const { success, code } = await new Deno.Command(weasyprint, {
		args: [...IMAGE_OPTIONS, htmlFile, pdfFile],
		stdout: "inherit",
		stderr: "inherit",
	}).spawn().status;
	if (!success) {
		throw new Error(`WeasyPrint failed with exit code ${code}`);
	}
}
