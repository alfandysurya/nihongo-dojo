// Backup export/import and reset. Import and reset start a new generation (see TSD Device sync).
export async function exportBackup(): Promise<Blob> { throw new Error('TODO') }
/** Validate with zod; returns a summary to confirm, and an apply() that restores. Bad files change nothing. */
export async function readBackup(file: File): Promise<{ summary: Record<string, number>; apply(): Promise<void> }> { void file; throw new Error('TODO') }
export async function resetProgress(): Promise<void> { throw new Error('TODO') }
