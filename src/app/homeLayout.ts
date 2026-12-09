import { localPref } from './localPref';

/** Home sections you can reorder, hide and add back. col: which column on wide screens. */
export const HOME_SECTIONS = [
  { id: 'goal', label: 'Daily goal', col: 'main' },
  { id: 'games', label: 'Games', col: 'main' },
  { id: 'vocab', label: 'Word of the day', col: 'main' },
  { id: 'coverage', label: 'Coverage', col: 'main' },
  { id: 'activity', label: 'Activity', col: 'main' },
  { id: 'xp', label: 'XP, last 30 days', col: 'main' },
  { id: 'bank', label: 'My bank', col: 'main' },
  { id: 'accuracy', label: 'Accuracy', col: 'side' },
  { id: 'weak', label: 'Weakest items', col: 'side' },
  { id: 'upcoming', label: 'Upcoming reviews', col: 'side' },
  { id: 'exam', label: 'Exam countdown', col: 'side' },
] as const;
export type HomeSectionId = (typeof HOME_SECTIONS)[number]['id'];
export interface HomeLayout { order: HomeSectionId[]; hidden: HomeSectionId[] }

const ALL = HOME_SECTIONS.map((s) => s.id) as HomeSectionId[];
export const DEFAULT_LAYOUT: HomeLayout = { order: ALL, hidden: [] };

/** Saved layout, cleaned: unknown ids dropped, new sections added at their default place. */
export function normaliseLayout(l: Partial<HomeLayout> | null | undefined): HomeLayout {
  const known = new Set<string>(ALL);
  const order = (l?.order ?? []).filter((id): id is HomeSectionId => known.has(id));
  for (const id of ALL) if (!order.includes(id)) order.splice(Math.min(ALL.indexOf(id), order.length), 0, id);
  const hidden = [...new Set((l?.hidden ?? []).filter((id): id is HomeSectionId => known.has(id)))];
  return { order: [...new Set(order)], hidden };
}

export const homeLayoutPref = localPref<HomeLayout>('nd-home-layout', DEFAULT_LAYOUT, (r) => normaliseLayout(JSON.parse(r) as Partial<HomeLayout>));

export function move(l: HomeLayout, id: HomeSectionId, by: -1 | 1): HomeLayout {
  const visible = l.order.filter((x) => !l.hidden.includes(x));
  const i = visible.indexOf(id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= visible.length) return l;
  const other = visible[j]!;
  const order = [...l.order];
  const a = order.indexOf(id), b = order.indexOf(other);
  [order[a], order[b]] = [order[b]!, order[a]!];
  return { ...l, order };
}
export function setHidden(l: HomeLayout, id: HomeSectionId, hide: boolean): HomeLayout {
  const hidden = hide ? [...new Set([...l.hidden, id])] : l.hidden.filter((x) => x !== id);
  // Adding back puts the section at the end of what you see, where you'll notice it.
  const order = hide ? l.order : [...l.order.filter((x) => x !== id), id];
  return { order, hidden };
}
