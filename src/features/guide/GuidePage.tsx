import { LESSON_PASS } from '../../domain/lessonDone';
import { BackButton } from '../../ui/BackButton';
import type { Stage } from '../../domain/model';
import { POINTS, levelFloor, levelTop } from '../../domain/points';
import { SRS } from '../../domain/srs.config';
import { XP } from '../../domain/xp';
import { Card } from '../../ui/Card';
import { StageChip } from '../../ui/StageChip';

const H = ({ children }: { children: React.ReactNode }) => <h2 className="mb-2 text-lg font-extrabold">{children}</h2>;
const GAP = ['', '1 day', '3 days', '1 week', '1 month'];

/** How progress works: skill points on each item, XP and streak, and the rank that is coming. All numbers come from
 *  the same constants the app uses, so the guide stays right when they change. */
export default function GuidePage() {
  const levels = [1, 2, 3, 4] as Stage[];
  return (
    <div className="mx-auto max-w-xl space-y-4 p-4 md:max-w-2xl lg:py-8">
      <BackButton fallback="/settings" />
      <h1 className="text-2xl font-extrabold">How progress works</h1>

      <Card>
        <H>Skill points on each item</H>
        <p className="mb-3 text-sm">
          Every kana, kanji and word has its own skills: Meaning, Reading and Writing. Each skill has a points bar, so one slip costs a few
          points instead of a whole level.
        </p>
        <table className="mb-3 w-full text-left text-sm">
          <thead className="text-xs text-muted"><tr><th className="pb-1">Level</th><th className="pb-1">Points</th><th className="pb-1">Next check</th></tr></thead>
          <tbody>
            {levels.map((s) => (
              <tr key={s} className="border-t border-border">
                <td className="py-1.5"><StageChip stage={s} /></td>
                <td className="py-1.5 tabular-nums">{levelFloor(s)} to {s >= 4 ? POINTS.max : levelTop(s)}</td>
                <td className="py-1.5">in {GAP[s]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li><b className="text-primary-dark">+{POINTS.reviewRight}</b> for a right answer in a review: one level up, and the next check waits longer.</li>
          <li><b className="text-danger-dark">{'\u2212'}{POINTS.miss}</b> for a miss in a review ({'\u2212'}{POINTS.forgot} if you rate it Forgot). It comes back tomorrow.</li>
          <li><b className="text-blue-dark">Level shield:</b> a miss stops at the bottom of your current level. Only a second miss in a row drops the level, so five right and one slip never knocks you back.</li>
          <li><b className="text-primary-dark">+{POINTS.extraRight}</b> for a right answer in a lesson, practice or a game, up to {POINTS.extraDailyCap} a day per skill. These fill the bar but never move the level: a review does that.</li>
          <li>Rating Good or Mastered right after a miss means it was a slip: the points come back.</li>
        </ul>
        <p className="mt-3 text-xs text-muted">
          On a kanji, kana or word page, hover or tap a skill's bar to see your last answers and the points each one moved. An item's overall
          level is the average of its skills.
        </p>
      </Card>

      <Card>
        <H>XP and streak</H>
        <p className="mb-2 text-sm">XP measures how much you study. It never goes down.</p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Lesson: {XP.lesson} XP, +{XP.perfect} if perfect, +{XP.combo} for every {XP.comboEvery} right in a row. Get {LESSON_PASS * 100}% right on the first try to unlock the next one.</li>
          <li>Reviews: {XP.review} XP per right answer, up to {XP.reviewDailyCap} a day.</li>
          <li>Word of the day: {XP.vocabOfDay} XP. Mini game: {XP.miniGame} XP (+{XP.speedTapBest} for a new best). Level test: {XP.levelTest} XP on the first pass.</li>
          <li>Meet your daily goal to keep the streak. One missed day a week is covered by a freeze.</li>
        </ul>
        <p className="mt-2 text-xs text-muted">Reviews hold up to {SRS.reviewRoundSize} questions a round.</p>
      </Card>

      <Card>
        <H>Rank (coming next)</H>
        <p className="text-sm">
          Your XP will fill a belt rank: White, Yellow, Orange, Green, Blue, Brown and Black, each with divisions I, II and III, then Shihan.
          Moving up a belt will also need real progress, such as every basic hiragana at Familiar. Rank never drops.
        </p>
      </Card>

    </div>
  );
}
