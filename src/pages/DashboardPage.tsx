import { ArrowRight, Award, Shield, Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { maskPhoneNumber } from '../engine/phoneAuth';
import { calculateLevel } from '../engine/quizEngine';

export function DashboardPage() {
  const {
    isSignedIn,
    privateUser,
    profile,
    isAdmin,
    levels,
    badges,
    categories,
    userAttempts,
    navigate,
  } = useApp();

  if (!isSignedIn || !profile) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-8 sm:p-10 text-center">
          <Trophy className="w-10 h-10 text-[#22C55E] mx-auto mb-4" aria-hidden="true" />
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F1F5F2] mb-2">
            Player Dashboard
          </h1>
          <p className="text-sm text-[#9BA8A0] max-w-md mx-auto leading-relaxed mb-6">
            Sign in to track your career points, level progression, category mastery, recent quiz attempts, and unlocked achievement badges.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('login')}
              className="px-6 py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors"
            >
              Sign In / Register
            </button>
            <button
              type="button"
              onClick={() => navigate('play')}
              className="px-5 py-3 rounded-lg bg-[#141C18] hover:bg-[#1B2520] border border-white/[0.12] text-[#F1F5F2] font-semibold text-sm transition-colors"
            >
              Play as Guest
            </button>
          </div>
        </div>
      </div>
    );
  }

  const lvlInfo = calculateLevel(profile.xp, levels);
  const accuracy =
    profile.totalAnswered > 0
      ? Math.round((profile.correctAnswers / profile.totalAnswered) * 100)
      : 0;

  const categoryName = (id: string) =>
    id === 'all' ? 'Mixed Categories' : categories.find((c) => c.id === id)?.shortName ?? id;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div>
          <p className="text-xs font-semibold text-[#22C55E] tracking-wider uppercase mb-2">
            Player Dashboard
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F1F5F2] tracking-tight">
            {profile.displayName}
          </h1>
          <p className="text-sm text-[#9BA8A0] mt-1">
            @{profile.username}
            {privateUser?.phoneNumber ? ` · ${maskPhoneNumber(privateUser.phoneNumber)}` : ''}
            {profile.favoriteClub ? ` · ${profile.favoriteClub}` : ''}
            {` · Level ${lvlInfo.level} ${lvlInfo.title}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#141C18] hover:bg-[#1B2520] border border-white/[0.12] text-sm font-semibold text-[#F1F5F2] whitespace-nowrap shrink-0"
            >
              <Shield className="w-4 h-4 text-[#22C55E]" aria-hidden="true" />
              Admin Panel
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('play')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] text-sm font-semibold whitespace-nowrap shrink-0"
          >
            Play Quiz
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-5">
          <p className="text-xs text-[#9BA8A0] mb-1">Career Points</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#22C55E]">
            {profile.totalPoints}
          </p>
        </div>
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-5">
          <p className="text-xs text-[#9BA8A0] mb-1">Quizzes Completed</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#F1F5F2]">
            {profile.quizzesCompleted}
          </p>
        </div>
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-5">
          <p className="text-xs text-[#9BA8A0] mb-1">Accuracy</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#F1F5F2]">
            {accuracy}%
          </p>
        </div>
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-5">
          <p className="text-xs text-[#9BA8A0] mb-1">Best Streak</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#F1F5F2]">
            {profile.bestStreak}
          </p>
        </div>
      </div>

      {/* Level Progression */}
      <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-6 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F1F5F2]">
              Level {lvlInfo.level} &mdash; {lvlInfo.title}
            </h2>
            <p className="text-xs text-[#9BA8A0]">
              Earn XP from every correct answer, streak bonus, and completed round.
            </p>
          </div>
          <span className="font-mono tabular-nums text-sm text-[#C4CFC8]">
            {lvlInfo.nextMinXp
              ? `${lvlInfo.currentXp} / ${lvlInfo.nextMinXp} XP`
              : `${lvlInfo.currentXp} XP (Max Level)`}
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
          <div
            className="h-full bg-[#22C55E] transition-all duration-300"
            style={{ width: `${lvlInfo.progressPct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Quiz Attempts */}
        <div className="lg:col-span-2 rounded-xl bg-[#0E1411] border border-white/[0.08] overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-[#F1F5F2]">Recent Quizzes</h2>
            <button
              type="button"
              onClick={() => navigate('leaderboard')}
              className="text-xs font-medium text-[#22C55E] hover:text-[#4ADE80]"
            >
              Leaderboard &rarr;
            </button>
          </div>

          {userAttempts.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[#9BA8A0] mb-4">
                No completed quizzes recorded yet. Play your first round to see history here.
              </p>
              <button
                type="button"
                onClick={() => navigate('play')}
                className="px-4 py-2 rounded-lg bg-[#22C55E] text-[#051109] text-sm font-semibold"
              >
                Start First Quiz
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.06] text-xs text-[#9BA8A0]">
                    <th className="text-left font-medium px-6 py-3">Category</th>
                    <th className="text-right font-medium px-4 py-3">Correct</th>
                    <th className="text-right font-medium px-4 py-3">XP</th>
                    <th className="text-right font-medium px-6 py-3">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {userAttempts.slice(0, 8).map((att) => (
                    <tr key={att.id}>
                      <td className="px-6 py-3">
                        <div className="text-[#F1F5F2] font-medium">{categoryName(att.categoryId)}</div>
                        <div className="text-xs text-[#6E7B73] capitalize">
                          {att.difficulty} &middot; {new Date(att.createdAtIso).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#C4CFC8]">
                        {att.correctCount}/{att.totalQuestions}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#9BA8A0]">
                        +{att.xpEarned}
                      </td>
                      <td className="px-6 py-3 text-right font-mono tabular-nums font-semibold text-[#22C55E]">
                        {att.score} pts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Unlocked Badges */}
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl font-bold text-[#F1F5F2]">Badges</h2>
            <span className="font-mono tabular-nums text-xs text-[#9BA8A0]">
              {profile.unlockedBadgeIds.length} / {badges.length}
            </span>
          </div>

          <div className="space-y-3">
            {badges.slice(0, 6).map((b) => {
              const unlocked = profile.unlockedBadgeIds.includes(b.id);
              return (
                <div
                  key={b.id}
                  className={`flex items-start gap-3 pb-3 border-b border-white/[0.06] last:border-b-0 last:pb-0 ${
                    unlocked ? 'opacity-100' : 'opacity-45'
                  }`}
                >
                  <Award
                    className={`w-4 h-4 mt-0.5 shrink-0 ${unlocked ? 'text-[#EAB308]' : 'text-[#6E7B73]'}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F1F5F2] leading-snug">{b.name}</p>
                    <p className="text-xs text-[#9BA8A0] leading-relaxed">{b.description}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => navigate('profile')}
            className="mt-5 w-full py-2.5 rounded-lg bg-[#141C18] hover:bg-[#1B2520] border border-white/[0.1] text-xs font-semibold text-[#F1F5F2] transition-colors"
          >
            View All Badges &amp; Edit Profile
          </button>
        </div>
      </div>
    </div>
  );
}
