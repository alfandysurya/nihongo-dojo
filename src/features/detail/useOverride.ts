import { useLiveQuery } from 'dexie-react-hooks';
import type { OverrideRow } from '../../domain/model';
// Assumes data/db.ts exports `db` with an `overrides` table keyed by itemId (see ARCHITECTURE). Read-only here;
// all writes go through saveOverride in repo.ts.
import { db } from '../../data/db';

/** The learner's override row for an item (live), or null. Soft-deleted rows count as none. */
export function useOverride(itemId: string): OverrideRow | null {
  const row = useLiveQuery(() => db.overrides.get(itemId), [itemId], null);
  return row && !row.deletedAt ? row : null;
}
