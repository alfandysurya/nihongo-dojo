import { BackButton } from '../../ui/BackButton';
import { useMemo } from 'react';
import { useAchievements } from '../../data/queries';
import { ACHIEVEMENTS } from '../../domain/achievements';
import { Card } from '../../ui/Card';

export default function AchievementsPage() {
  const rows = useAchievements();
  const earned = useMemo(() => new Map((rows ?? []).map((r) => [r.id, r.earnedAt])), [rows]);
  return (
    <div className="mx-auto max-w-xl p-4 md:max-w-3xl lg:max-w-5xl lg:py-8">
      <BackButton fallback="/" phoneOnly />
      <h1 className="mt-4 text-2xl font-extrabold">Achievements</h1>
      <p className="mb-4 text-sm text-muted">{earned.size} of {ACHIEVEMENTS.length} earned</p>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4">
        {ACHIEVEMENTS.map((a) => {
          const at = earned.get(a.id);
          return (
            <li key={a.id}>
              <Card className={`h-full text-center ${at ? 'border-warning' : ''}`}>
                <div className={`text-4xl ${at ? '' : 'opacity-40 grayscale'}`} aria-hidden>{a.icon}</div>
                <div className="mt-1 font-extrabold">{a.title}</div>
                <div className="text-xs text-muted">{a.description}</div>
                <div className={`mt-2 text-xs font-bold ${at ? 'text-primary-text' : 'text-muted'}`}>{at ? `✓ Earned ${new Date(at).toLocaleDateString()}` : 'Locked'}</div>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
