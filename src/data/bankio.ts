// My bank lookups (online shards) and CSV import/export.
import type { LookupKanji, LookupWord } from '../content/types';
export async function lookupKanji(char: string): Promise<LookupKanji | null> { void char; throw new Error('TODO') }
/** Words whose written form or reading equals q (common words). */
export async function lookupWord(q: string): Promise<LookupWord[]> { void q; throw new Error('TODO') }
export interface CsvPreviewRow { line: number; status: 'new' | 'duplicate' | 'needs-reading'; type: 'kanji' | 'word'; written: string; reading: string; meanings: string[]; tags: string[] }
export async function previewCsv(text: string): Promise<CsvPreviewRow[]> { void text; throw new Error('TODO') }
export async function importCsvRows(rows: CsvPreviewRow[]): Promise<number> { void rows; throw new Error('TODO') }
/** UTF-8 with BOM: type,written,reading,meaning,tags,stage_meaning,stage_reading,created_at */
export async function exportBankCsv(): Promise<Blob> { throw new Error('TODO') }
