export interface Tag {
	name: string;
	color: string;
}

export interface RecipeMeta {
	pageId: string;
	title: string;
	cover: string | undefined;
	type: string | undefined;
	tags: Tag[];
	numberPersons: number | null;
	preparationDuration: number | null;
	cookDuration: number | null;
	restDuration: number | null;
	temperature: number | null;
	url: string | null;
}

export interface Recipe extends RecipeMeta {
	htmlContent: string;
}
