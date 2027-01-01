import { ArrowRight, Trophy } from 'lucide-react';
import { MediaFrame } from '../components/MediaFrame';
import { useApp } from '../context/AppContext';
import { rankLeaderboard } from '../engine/quizEngine';

const HERO_IMG = '/src/assets/images/hero_stadium_night_1798807586621.jpg';
const AFCON_IMG = '/src/assets/images/cat_afcon_1798807589166.jpg';
const EUROPE_IMG = '/src/assets/images/cat_europe_nights_1798807587875.jpg';

export function HomePage() {
  const { navigate, categories, questions, leaderboardProfiles, firebaseUser } = useApp();

  const activeCategories = categories.filter((c) => c.isActive);
  const activeQuestions = questions.filter((q) => q.isActive);
  const topFive = rankLeaderboard(leaderboardProfiles, 'global').slice(0, 5);

  const countForCategory = (id: string) =>
    activeQuestions.filter((q) => q.categoryId === id).length;

  return (
    <div className="bg-[#080C0A]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="absolute inset-0">
          <MediaFrame
            src={HERO_IMG}
            alt="Floodlit football stadium pitch at night"
            className="w-full h-full"
            imgClassName="w-full h-full object-cover object-center opacity-55"
            fallbackLabel="UG MODS Stadium"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080C0A] via-[#080C0A]/70 to-[#080C0A]/45" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#080C0A]/90 via-[#080C0A]/45 to-transparent" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-20 lg:pt-28 lg:pb-24">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#22C55E] mb-4">
              UG MODS Football Quiz
            </p>
            <h1
              className="font-display font-bold text-[#F1F5F2] leading-[0.98] tracking-tight mb-5"
              style={{ fontSize: 'clamp(2.75rem, 5.5vw, 4.5rem)', textWrap: 'balance' }}
            >
              Test Your Football Knowledge.
            </h1>
            <p className="text-base sm:text-lg text-[#C4CFC8] leading-relaxed max-w-xl mb-8">
              Play verified multiple-choice football trivia spanning the World Cup, AFCON, Premier League, Champions League, La Liga, and Ugandan Football. Earn points, climb levels, and unlock career badges.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('play', { categoryId: 'all', difficulty: 'all', count: 10 })}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                Play Quiz
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('leaderboard')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#141C18]/80 hover:bg-[#1B2520] border border-white/[0.14] text-[#F1F5F2] font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                View Leaderboard
              </button>
            </div>
          </div>

          {/* Full-width quiet stat strip below hero copy */}
          <div className="mt-16 pt-8 border-t border-white/[0.1] grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#F1F5F2]">
                {activeCategories.length}
              </p>
              <p className="text-xs text-[#9BA8A0] mt-1">Football categories</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#F1F5F2]">
                {activeQuestions.length}
              </p>
              <p className="text-xs text-[#9BA8A0] mt-1">Verified trivia questions</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#F1F5F2]">
                +10
              </p>
              <p className="text-xs text-[#9BA8A0] mt-1">Points per correct answer</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#F1F5F2]">
                10
              </p>
              <p className="text-xs text-[#9BA8A0] mt-1">Progression levels</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Competitions (Asymmetric editorial split) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F1F5F2] tracking-tight">
              Choose Your Competition
            </h2>
            <p className="text-sm text-[#9BA8A0] mt-1.5">
              Start a quick 5-question round or tackle a full tournament challenge.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('categories')}
            className="text-sm font-medium text-[#22C55E] hover:text-[#4ADE80] transition-colors whitespace-nowrap shrink-0 text-left sm:text-right"
          >
            Browse all {activeCategories.length} categories &rarr;
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Spotlight 1: African & Ugandan Football */}
          <button
            type="button"
            onClick={() => navigate('play', { categoryId: 'ugandan-football', difficulty: 'all', count: 5 })}
            className="group relative text-left rounded-xl overflow-hidden border border-white/[0.08] bg-[#141C18] min-h-[280px] flex flex-col justify-end p-6 sm:p-8"
          >
            <div className="absolute inset-0">
              <MediaFrame
                src={AFCON_IMG}
                alt="East African football stadium under dusk floodlights"
                className="w-full h-full"
                imgClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                fallbackLabel="Ugandan Football & AFCON"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080C0A] via-[#080C0A]/60 to-transparent" />
            </div>
            <div className="relative">
              <p className="text-xs text-[#C4CFC8] mb-2">
                Featured Spotlight &middot; {countForCategory('ugandan-football')} questions
              </p>
              <h3 className="font-display text-3xl font-bold text-[#F1F5F2] mb-1.5">
                Ugandan Football
              </h3>
              <p className="text-sm text-[#C4CFC8] max-w-md mb-4">
                The Uganda Cranes, historic 1978 AFCON run, Namboole nights, and local league icons.
              </p>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#22C55E]">
                Play Ugandan Football <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
          </button>

          {/* Spotlight 2: European Nights */}
          <button
            type="button"
            onClick={() => navigate('play', { categoryId: 'champions-league', difficulty: 'all', count: 5 })}
            className="group relative text-left rounded-xl overflow-hidden border border-white/[0.08] bg-[#141C18] min-h-[280px] flex flex-col justify-end p-6 sm:p-8"
          >
            <div className="absolute inset-0">
              <MediaFrame
                src={EUROPE_IMG}
                alt="Players tunnel opening onto a floodlit European football pitch at night"
                className="w-full h-full"
                imgClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                fallbackLabel="UEFA Champions League"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080C0A] via-[#080C0A]/60 to-transparent" />
            </div>
            <div className="relative">
              <p className="text-xs text-[#C4CFC8] mb-2">
                European Nights &middot; {countForCategory('champions-league')} questions
              </p>
              <h3 className="font-display text-3xl font-bold text-[#F1F5F2] mb-1.5">
                UEFA Champions League
              </h3>
              <p className="text-sm text-[#C4CFC8] max-w-md mb-4">
                Istanbul comebacks, overhead kicks, winning managers, and all-time goal records.
              </p>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#22C55E]">
                Play Champions League <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
          </button>
        </div>

        {/* Remaining 6 categories as clean typographic cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeCategories
            .filter((c) => c.id !== 'ugandan-football' && c.id !== 'champions-league')
            .map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate('play', { categoryId: cat.id, difficulty: 'all', count: 5 })}
                className="text-left p-6 rounded-xl bg-[#0E1411] hover:bg-[#141C18] border border-white/[0.08] hover:border-[#22C55E]/40 transition-colors flex flex-col justify-between min-h-[156px]"
              >
                <div>
                  <p className="text-xs text-[#9BA8A0] mb-2 tabular-nums">
                    {countForCategory(cat.id)} questions &middot; Easy / Medium / Hard
                  </p>
                  <h3 className="font-display text-2xl font-bold text-[#F1F5F2] mb-1.5">
                    {cat.name}
                  </h3>
                  <p className="text-sm text-[#9BA8A0] leading-relaxed line-clamp-2">
                    {cat.description}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#22C55E] mt-4 inline-flex items-center gap-1">
                  Start quiz <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>
            ))}
        </div>
      </section>

      {/* Live Top 5 Leaderboard Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="bg-[#0E1411] border border-white/[0.08] rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Trophy className="w-5 h-5 text-[#EAB308]" aria-hidden="true" />
              <div>
                <h2 className="font-display text-2xl font-bold text-[#F1F5F2]">
                  Global Standings
                </h2>
                <p className="text-xs text-[#9BA8A0]">
                  Top players ranked by cumulative recreational quiz points
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('leaderboard')}
              className="text-sm font-medium text-[#22C55E] hover:text-[#4ADE80] whitespace-nowrap shrink-0 text-left sm:text-right"
            >
              Full leaderboard &rarr;
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] text-xs text-[#9BA8A0]">
                  <th className="text-left font-medium px-4 sm:px-6 py-3 w-14 sm:w-16">Rank</th>
                  <th className="text-left font-medium px-2 sm:px-4 py-3">Player</th>
                  <th className="hidden sm:table-cell text-right font-medium px-4 py-3">Level</th>
                  <th className="hidden sm:table-cell text-right font-medium px-4 py-3">Accuracy</th>
                  <th className="text-right font-medium px-4 sm:px-6 py-3">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {topFive.map((row) => (
                  <tr key={row.uid} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 sm:px-6 py-3.5 font-mono tabular-nums font-semibold text-[#F1F5F2]">
                      {row.rank === 1 ? (
                        <span className="text-[#EAB308]">#1</span>
                      ) : (
                        `#${row.rank}`
                      )}
                    </td>
                    <td className="px-2 sm:px-4 py-3.5">
                      <div className="font-medium text-[#F1F5F2]">{row.displayName}</div>
                      <div className="text-xs text-[#6E7B73]">
                        @{row.username}
                        <span className="sm:hidden"> &middot; Lv. {row.level}</span>
                      </div>
                    </td>
                    <td className="hidden sm:table-cell px-4 py-3.5 text-right font-mono tabular-nums text-[#C4CFC8]">
                      Lv. {row.level}
                    </td>
                    <td className="hidden sm:table-cell px-4 py-3.5 text-right font-mono tabular-nums text-[#9BA8A0]">
                      {row.accuracy}%
                    </td>
                    <td className="px-4 sm:px-6 py-3.5 text-right font-mono tabular-nums font-semibold text-[#22C55E]">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Account CTA strip */}
        {!firebaseUser && (
          <div className="mt-10 rounded-xl border border-white/[0.08] bg-[#141C18] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F5F2] mb-1.5">
                Save every point to your career profile.
              </h2>
              <p className="text-sm text-[#9BA8A0] leading-relaxed">
                Register or sign in to persist your quiz scores, unlock achievement badges, and appear on the global, weekly, monthly, and category leaderboards.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('login')}
              className="px-6 py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
            >
              Create Free Account
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
