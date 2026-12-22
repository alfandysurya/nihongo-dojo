import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ScrollToTop } from './ui/ScrollToTop';
import { AppShell } from './features/shell/AppShell';
import { AuthGate } from './features/auth/AuthGate';

// Route-level code splitting. Each feature folder owns its screens.
const Dashboard = lazy(() => import('./features/dashboard/Dashboard'));
const PathMap = lazy(() => import('./features/path/PathMap'));
const LessonPage = lazy(() => import('./features/lesson/LessonPage'));
const LevelTestPage = lazy(() => import('./features/lesson/LevelTestPage'));
const ExamHome = lazy(() => import('./features/exam/ExamHome'));
const ExamPartPage = lazy(() => import('./features/exam/ExamPartPage'));
const MiniLessonPage = lazy(() => import('./features/lesson/MiniLessonPage'));
const ReviewPage = lazy(() => import('./features/review/ReviewPage'));
const ReviewHub = lazy(() => import('./features/review/ReviewHub'));
const PracticePage = lazy(() => import('./features/review/PracticePage'));
const WritingPage = lazy(() => import('./features/review/WritingPage'));
const FlashcardsPage = lazy(() => import('./features/review/FlashcardsPage'));
const KanaChart = lazy(() => import('./features/kana/KanaChart'));
const KanaDetail = lazy(() => import('./features/kana/KanaDetail'));
const Placement = lazy(() => import('./features/kana/Placement'));
const SpeedTap = lazy(() => import('./features/kana/SpeedTap'));
const Duel = lazy(() => import('./features/kana/Duel'));
const KanjiChart = lazy(() => import('./features/kanji/KanjiChart'));
const SearchPage = lazy(() => import('./features/search/SearchPage'));
const KanjiDetail = lazy(() => import('./features/detail/KanjiDetail'));
const WordDetail = lazy(() => import('./features/detail/WordDetail'));
const GrammarDetail = lazy(() => import('./features/detail/GrammarDetail'));
const VocabHistory = lazy(() => import('./features/vocab/VocabHistory'));
const BankPage = lazy(() => import('./features/bank/BankPage'));
const BankForm = lazy(() => import('./features/bank/BankForm'));
const BankImport = lazy(() => import('./features/bank/BankImport'));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'));
const AchievementsPage = lazy(() => import('./features/achievements/AchievementsPage'));
const GuidePage = lazy(() => import('./features/guide/GuidePage'));

export function App() {
  return (
    <AuthGate>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "") || "/"}>
      <ScrollToTop />
      <Suspense fallback={<div className="grid h-full place-items-center text-muted">Loading…</div>}>
        <Routes>
          {/* Full-screen study flows (no nav) */}
          <Route path="/lesson/:id" element={<LessonPage />} />
          <Route path="/level-test/:level" element={<LevelTestPage />} />
          <Route path="/exam/:level/:exam/:part" element={<ExamPartPage />} />
          <Route path="/mini/:itemId" element={<MiniLessonPage />} />
          <Route path="/review/session" element={<ReviewPage />} />
          <Route path="/practice" element={<PracticePage />} />
          <Route path="/writing" element={<WritingPage />} />
          <Route path="/flashcards" element={<FlashcardsPage />} />
          <Route path="/kana/placement" element={<Placement />} />
          <Route path="/kana/speed" element={<SpeedTap />} />
          <Route path="/kana/duel" element={<Duel />} />
          {/* Screens with header and bottom nav */}
          <Route element={<AppShell />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/learn" element={<PathMap />} />
            <Route path="/exam/:level" element={<ExamHome />} />
            <Route path="/review" element={<ReviewHub />} />
            <Route path="/kana" element={<KanaChart />} />
            <Route path="/kana/:char" element={<KanaDetail />} />
            <Route path="/kanji-chart" element={<KanjiChart />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/kanji/:char" element={<KanjiDetail />} />
            <Route path="/word/:id" element={<WordDetail />} />
            <Route path="/grammar/:level/:slug" element={<GrammarDetail />} />
            <Route path="/vocab-of-day" element={<VocabHistory />} />
            <Route path="/bank" element={<BankPage />} />
            <Route path="/bank/new" element={<BankForm />} />
            <Route path="/bank/import" element={<BankImport />} />
            <Route path="/bank/:id" element={<BankForm />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/achievements" element={<AchievementsPage />} />
            <Route path="/guide" element={<GuidePage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
    </AuthGate>
  );
}
