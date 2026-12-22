/**
 * Simple implementation of a semaphore, preserving the order of the items.
 * Drawback: waits the last of a batch before loading a new batch.
 */
export async function parallel<T, R>(
	items: readonly T[],
	size: number,
	callback: (item: T) => Promise<R>,
): Promise<R[]> {
	const result: R[] = [];
	const batchSize = Math.max(1, size);
	for (let start = 0; start < items.length; start += batchSize) {
		result.push(...await Promise.all(items.slice(start, start + batchSize).map(callback)));
	}
	return result;
}
