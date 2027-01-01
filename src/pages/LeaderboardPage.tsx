import { useMemo, useState } from 'react';
import { RefreshCw, Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { rankLeaderboard } from '../engine/quizEngine';
import type { LeaderboardScope } from '../engine/types';

const SCOPES: { id: LeaderboardScope; label: string }[] = [
  { id: 'global', label: 'Global' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'category', label: 'By Category' },
];

export function LeaderboardPage() {
  const { leaderboardProfiles, categories, privateUser, refreshLeaderboard, navigate } = useApp();
  const [scope, setScope] = useState<LeaderboardScope>('global');
  const [selectedCat, setSelectedCat] = useState<string>(categories[0]?.id ?? 'ugandan-football');
  const [refreshing, setRefreshing] = useState(false);

  const activeCategories = useMemo(() => categories.filter((c) => c.isActive), [categories]);

  const rows = useMemo(
    () => rankLeaderboard(leaderboardProfiles, scope, scope === 'category' ? selectedCat : undefined),
    [leaderboardProfiles, scope, selectedCat]
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshLeaderboard();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="pitch-grid-bg min-h-[calc(100vh-4rem)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 anim-enter">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="font-accent text-xs font-bold text-[#FACC15] tracking-[0.18em] uppercase mb-2">
              Rankings
            </p>
            <h1 className="font-viga text-4xl sm:text-5xl text-[#F1F5F9] tracking-tight">
              Leaderboard
            </h1>
            <p className="text-sm text-[#9FB0C4] mt-2">
              Standings update from completed quiz attempts. Points are recreational game scores only.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="font-accent inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#111A26] hover:bg-[#172333] border border-[#E2F0FF]/[0.14] text-sm font-semibold text-[#F1F5F9] transition-colors self-start md:self-auto whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-4 h-4 text-[#38BDF8] ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>

        {/* Filter toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div
            role="tablist"
            aria-label="Leaderboard timeframe"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0B111A] border border-[#E2F0FF]/[0.09] overflow-x-auto max-w-full"
          >
            {SCOPES.map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setScope(tab.id)}
                  className={`font-accent px-3.5 sm:px-4 py-2 rounded-md text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#10B981] to-[#06B6D4] text-[#04120C]'
                      : 'text-[#9FB0C4] hover:text-[#F1F5F9]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {scope === 'category' && (
            <label className="flex items-center gap-2">
              <span className="font-accent text-xs text-[#9FB0C4] whitespace-nowrap">Category:</span>
              <select
                value={selectedCat}
                onChange={(e) => setSelectedCat(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0B111A] border border-[#E2F0FF]/[0.14] text-sm text-[#F1F5F9]"
              >
                {activeCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {/* Rankings table */}
        <div className="rounded-xl bg-[#0B111A] border border-[#E2F0FF]/[0.09] overflow-hidden">
          {rows.length === 0 ? (
            <div className="p-12 text-center">
              <Trophy className="w-8 h-8 text-[#6C7F95] mx-auto mb-3" aria-hidden="true" />
              <p className="text-[#F1F5F9] font-medium mb-2">No ranked players yet</p>
              <p className="text-sm text-[#9FB0C4] mb-5">
                Complete a quiz while signed in to claim the top spot.
              </p>
              <button
                type="button"
                onClick={() => navigate('play')}
                className="font-accent px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#10B981] to-[#06B6D4] text-[#04120C] font-bold text-sm"
              >
                Play Quiz
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E2F0FF]/[0.08] font-accent text-xs text-[#9FB0C4]">
                    <th className="text-left font-semibold px-4 sm:px-6 py-3.5 w-14 sm:w-20">Rank</th>
                    <th className="text-left font-semibold px-2 sm:px-4 py-3.5">Player</th>
                    <th className="hidden sm:table-cell text-right font-semibold px-4 py-3.5">Quizzes</th>
                    <th className="hidden md:table-cell text-right font-semibold px-4 py-3.5">Accuracy</th>
                    <th className="hidden sm:table-cell text-right font-semibold px-4 py-3.5">Level</th>
                    <th className="text-right font-semibold px-4 sm:px-6 py-3.5 w-20 sm:w-28">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2F0FF]/[0.06]">
                  {rows.map((row) => {
                    const isMe = privateUser?.uid === row.uid;
                    return (
                      <tr
                        key={row.uid}
                        className={`transition-colors ${
                          isMe ? 'bg-[#38BDF8]/[0.08]' : 'hover:bg-[#111A26]/70'
                        }`}
                      >
                        <td className="px-4 sm:px-6 py-3.5 font-orbitron tabular-nums font-bold">
                          <span
                            className={
                              row.rank === 1
                                ? 'text-[#FACC15]'
                                : row.rank === 2
                                  ? 'text-[#CBD5E1]'
                                  : row.rank === 3
                                    ? 'text-[#FB923C]'
                                    : 'text-[#F1F5F9]'
                            }
                          >
                            #{row.rank}
                          </span>
                        </td>
                        <td className="px-2 sm:px-4 py-3.5 min-w-0">
                          <div className="font-bold text-[#F1F5F9] truncate">
                            {row.displayName}
                            {isMe && <span className="font-accent text-xs text-[#38BDF8] ml-2">You</span>}
                          </div>
                          <div className="text-xs text-[#9FB0C4] truncate">
                            {row.usernameHidden ? 'Username hidden' : `@${row.username}`}
                            <span className="sm:hidden"> &middot; Lv. {row.level} &middot; {row.accuracy}%</span>
                          </div>
                        </td>
                        <td className="hidden sm:table-cell px-4 py-3.5 text-right font-orbitron tabular-nums text-xs text-[#9FB0C4]">
                          {row.quizzesCompleted}
                        </td>
                        <td className="hidden md:table-cell px-4 py-3.5 text-right font-orbitron tabular-nums text-xs text-[#38BDF8]">
                          {row.accuracy}%
                        </td>
                        <td className="hidden sm:table-cell px-4 py-3.5 text-right font-orbitron tabular-nums text-xs text-[#CBD5E1]">
                          Lv. {row.level}
                        </td>
                        <td className="px-4 sm:px-6 py-3.5 text-right font-orbitron tabular-nums font-bold text-[#34D399]">
                          {row.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
