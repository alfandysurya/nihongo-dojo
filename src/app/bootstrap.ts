// App start-up: load content, orphan cards whose items disappeared (on content change), start sync.
import { loadAll, buildIndex } from '../content/load';
import { pauseUnlearnedVocabOfDay, reconcileContent } from '../data/repo';
import { startSync, syncNow } from '../data/sync';
import { db } from '../data/db';
import { syncConfigured } from '../data/auth';

const KEY = 'nd.contentVersion';

export async function bootstrap(): Promise<void> {
  startSync();
  if (syncConfigured) {
    // Push soon after any local change (lesson or review finished), debounced.
    let t: number | undefined;
    db.outbox.hook('creating', () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => void syncNow(), 4000);
    });
  }
  void pauseUnlearnedVocabOfDay(Date.now()).catch((e) => console.warn('word of the day repair failed', e));
  try {
    const all = await loadAll();
    const version = [all.kana.contentVersion, all.n5.contentVersion, all.n4.contentVersion, all.grammar.contentVersion].join('/');
    if (localStorage.getItem(KEY) === version) return;
    const idx = buildIndex(all);
    const ids = new Set<string>([...idx.kanaById.keys(), ...idx.kanjiById.keys(), ...idx.wordById.keys(), ...idx.grammarById.keys()]);
    await reconcileContent(ids, Date.now());
    localStorage.setItem(KEY, version);
  } catch (e) {
    console.warn('content reconcile failed', e);
  }
}
