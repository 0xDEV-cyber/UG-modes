import { ArrowRight, Trophy } from 'lucide-react';
import { MediaFrame } from '../components/MediaFrame';
import { useApp } from '../context/AppContext';
import { getCategoryTheme } from '../engine/categoryThemes';
import { rankLeaderboard } from '../engine/quizEngine';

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
    <div className="bg-transparent">
      {/* Unobstructed Hero Opening over the Locked Full-Bleed 3D Playground */}
      <section className="relative overflow-hidden border-b border-[#E2F0FF]/[0.09] min-h-[540px] lg:min-h-[620px] flex flex-col justify-center">
        {/* Directional scrim keeps copy crystal-clear over full-bleed 3D on both mobile and desktop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-[#060A0F]/62 lg:bg-transparent lg:bg-gradient-to-r lg:from-[#060A0F]/92 lg:via-[#060A0F]/45 lg:to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 z-0 bg-gradient-to-t from-[#060A0F]/90 to-transparent"
        />

        {/* Hero Copy & CTAs */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="max-w-xl anim-enter">
            <p className="font-accent text-xs font-bold tracking-[0.22em] uppercase text-[#38BDF8] mb-3.5">
              UG MODS Football Quiz
            </p>
            <h1
              className="font-viga text-[#F1F5F9] leading-[1.02] tracking-tight mb-5"
              style={{ fontSize: 'clamp(2.65rem, 5.2vw, 4.45rem)', textWrap: 'balance' }}
            >
              Test Your{' '}
              <span className="bg-gradient-to-r from-[#22C55E] via-[#38BDF8] to-[#FACC15] bg-clip-text text-transparent anim-gradient-text">
                Football Knowledge.
              </span>
            </h1>
            <p className="font-play text-base sm:text-lg text-[#C7D6E6] leading-relaxed max-w-lg mb-8">
              Play {activeQuestions.length} verified multiple-choice football trivia questions spanning the World Cup, AFCON, Premier League, Champions League, La Liga, and Ugandan Football.
            </p>

            <div className="flex flex-wrap items-center gap-4 anim-enter-delay-1">
              <button
                type="button"
                onClick={() => navigate('play', { categoryId: 'all', difficulty: 'all', count: 10 })}
                className="font-accent inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-gradient-to-r from-[#10B981] to-[#06B6D4] hover:from-[#22C55E] hover:to-[#22D3EE] text-[#04120C] font-bold text-sm tracking-wide transition-all transform hover:-translate-y-0.5 whitespace-nowrap shrink-0"
              >
                Play Quiz
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('leaderboard')}
                className="font-accent inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#0B111A]/90 hover:bg-[#132030] border border-[#E2F0FF]/[0.18] hover:border-[#38BDF8]/55 text-[#F1F5F9] font-semibold text-sm tracking-wide transition-colors whitespace-nowrap shrink-0"
              >
                View Leaderboard
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width Orbitron Stat Strip with subtle dark backing */}
      <section className="border-b border-[#E2F0FF]/[0.08] bg-[#060A0F]/86">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-8 anim-enter-delay-2">
          <div>
            <p className="font-orbitron tabular-nums text-2xl sm:text-3xl font-bold text-[#34D399]">
              {activeCategories.length}
            </p>
            <p className="font-play text-xs text-[#9FB0C4] mt-1">Football categories</p>
          </div>
          <div>
            <p className="font-orbitron tabular-nums text-2xl sm:text-3xl font-bold text-[#38BDF8]">
              {activeQuestions.length}
            </p>
            <p className="font-play text-xs text-[#9FB0C4] mt-1">Verified trivia questions</p>
          </div>
          <div>
            <p className="font-orbitron tabular-nums text-2xl sm:text-3xl font-bold text-[#FACC15]">
              +10
            </p>
            <p className="font-play text-xs text-[#9FB0C4] mt-1">Points per correct answer</p>
          </div>
          <div>
            <p className="font-orbitron tabular-nums text-2xl sm:text-3xl font-bold text-[#C4B5FD]">
              10
            </p>
            <p className="font-play text-xs text-[#9FB0C4] mt-1">Progression levels</p>
          </div>
        </div>
      </section>

      {/* Featured Competitions (Color-coded per competition) */}
      <div className="bg-[#060A0F]/82">
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="font-accent text-xs font-bold tracking-[0.16em] uppercase text-[#FACC15] mb-1.5">
              Matchday Selection
            </p>
            <h2 className="font-viga text-3xl sm:text-4xl text-[#F1F5F9] tracking-tight">
              Choose Your Competition
            </h2>
            <p className="text-sm text-[#9FB0C4] mt-1.5">
              Fresh unseen questions are served first in every round.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('categories')}
            className="font-accent text-sm font-semibold text-[#38BDF8] hover:text-[#7DD3FC] transition-colors whitespace-nowrap shrink-0 text-left sm:text-right"
          >
            Browse all {activeCategories.length} categories &rarr;
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Spotlight 1: Ugandan Football (Cranes Gold) */}
          <button
            type="button"
            onClick={() => navigate('play', { categoryId: 'ugandan-football', difficulty: 'all', count: 5 })}
            className="card-sheen group relative text-left rounded-xl overflow-hidden border border-[#FACC15]/25 hover:border-[#FACC15]/60 bg-[#0B111A] min-h-[280px] flex flex-col justify-end p-6 sm:p-8 transition-all duration-200 hover:-translate-y-0.5"
          >
            <div className="absolute inset-0">
              <MediaFrame
                src={AFCON_IMG}
                alt="East African football stadium under dusk floodlights"
                className="w-full h-full"
                imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                fallbackLabel="Ugandan Football & AFCON"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060A0F] via-[#060A0F]/65 to-transparent" />
            </div>
            <div className="relative">
              <p className="font-accent text-xs font-semibold text-[#FDE047] mb-2">
                Featured Spotlight &middot; {countForCategory('ugandan-football')} questions
              </p>
              <h3 className="font-viga text-3xl text-[#F1F5F9] mb-1.5">
                Ugandan Football
              </h3>
              <p className="text-sm text-[#CBD5E1] max-w-md mb-4">
                The Uganda Cranes, historic 1978 AFCON run, Namboole nights, and local league icons.
              </p>
              <span className="font-accent inline-flex items-center gap-1.5 text-sm font-bold text-[#FACC15]">
                Play Ugandan Football <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </span>
            </div>
          </button>

          {/* Spotlight 2: European Nights (Champions Cyan/Blue) */}
          <button
            type="button"
            onClick={() => navigate('play', { categoryId: 'champions-league', difficulty: 'all', count: 5 })}
            className="card-sheen group relative text-left rounded-xl overflow-hidden border border-[#38BDF8]/25 hover:border-[#38BDF8]/65 bg-[#0B111A] min-h-[280px] flex flex-col justify-end p-6 sm:p-8 transition-all duration-200 hover:-translate-y-0.5"
          >
            <div className="absolute inset-0">
              <MediaFrame
                src={EUROPE_IMG}
                alt="Players tunnel opening onto a floodlit European football pitch at night"
                className="w-full h-full"
                imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                fallbackLabel="UEFA Champions League"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060A0F] via-[#060A0F]/65 to-transparent" />
            </div>
            <div className="relative">
              <p className="font-accent text-xs font-semibold text-[#7DD3FC] mb-2">
                European Nights &middot; {countForCategory('champions-league')} questions
              </p>
              <h3 className="font-viga text-3xl text-[#F1F5F9] mb-1.5">
                UEFA Champions League
              </h3>
              <p className="text-sm text-[#CBD5E1] max-w-md mb-4">
                Istanbul comebacks, overhead kicks, winning managers, and all-time goal records.
              </p>
              <span className="font-accent inline-flex items-center gap-1.5 text-sm font-bold text-[#38BDF8]">
                Play Champions League <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </span>
            </div>
          </button>
        </div>

        {/* Remaining 6 categories with per-competition accent tint */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeCategories
            .filter((c) => c.id !== 'ugandan-football' && c.id !== 'champions-league')
            .map((cat) => {
              const theme = getCategoryTheme(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate('play', { categoryId: cat.id, difficulty: 'all', count: 5 })}
                  className={`card-sheen group text-left p-6 rounded-xl bg-gradient-to-br ${theme.gradientClass} bg-[#0B111A] border border-[#E2F0FF]/[0.09] ${theme.borderHoverClass} transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between min-h-[164px]`}
                >
                  <div>
                    <p className="font-accent text-xs text-[#9FB0C4] mb-2 tabular-nums">
                      {countForCategory(cat.id)} questions &middot; Easy / Medium / Hard
                    </p>
                    <h3 className="font-viga text-2xl text-[#F1F5F9] mb-1.5">
                      {cat.name}
                    </h3>
                    <p className="text-sm text-[#9FB0C4] leading-relaxed line-clamp-2">
                      {cat.description}
                    </p>
                  </div>
                  <span className={`font-accent text-xs font-bold mt-4 inline-flex items-center gap-1 ${theme.accentTextClass}`}>
                    Start quiz <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </button>
              );
            })}
        </div>
      </section>

      {/* Live Top 5 Leaderboard Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="bg-[#0B111A] border border-[#E2F0FF]/[0.09] rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-[#E2F0FF]/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Trophy className="w-5 h-5 text-[#FACC15]" aria-hidden="true" />
              <div>
                <h2 className="font-viga text-2xl text-[#F1F5F9]">
                  Global Standings
                </h2>
                <p className="text-xs text-[#9FB0C4]">
                  Top players ranked by cumulative recreational quiz points
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('leaderboard')}
              className="font-accent text-sm font-semibold text-[#34D399] hover:text-[#6EE7B7] whitespace-nowrap shrink-0 text-left sm:text-right"
            >
              Full leaderboard &rarr;
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2F0FF]/[0.07] font-accent text-xs text-[#9FB0C4]">
                  <th className="text-left font-semibold px-4 sm:px-6 py-3 w-14 sm:w-16">Rank</th>
                  <th className="text-left font-semibold px-2 sm:px-4 py-3">Player</th>
                  <th className="hidden sm:table-cell text-right font-semibold px-4 py-3">Level</th>
                  <th className="hidden sm:table-cell text-right font-semibold px-4 py-3">Accuracy</th>
                  <th className="text-right font-semibold px-4 sm:px-6 py-3">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2F0FF]/[0.06]">
                {topFive.map((row) => (
                  <tr key={row.uid} className="hover:bg-[#111A26]/70 transition-colors">
                    <td className="px-4 sm:px-6 py-3.5 font-orbitron tabular-nums font-bold">
                      {row.rank === 1 ? (
                        <span className="text-[#FACC15]">#1</span>
                      ) : row.rank === 2 ? (
                        <span className="text-[#CBD5E1]">#2</span>
                      ) : row.rank === 3 ? (
                        <span className="text-[#FB923C]">#3</span>
                      ) : (
                        <span className="text-[#9FB0C4]">#{row.rank}</span>
                      )}
                    </td>
                    <td className="px-2 sm:px-4 py-3.5">
                      <div className="font-bold text-[#F1F5F9]">{row.displayName}</div>
                      <div className="text-xs text-[#9FB0C4]">
                        {row.usernameHidden ? 'Username hidden' : `@${row.username}`}
                        <span className="sm:hidden"> &middot; Lv. {row.level}</span>
                      </div>
                    </td>
                    <td className="hidden sm:table-cell px-4 py-3.5 text-right font-orbitron tabular-nums text-xs text-[#CBD5E1]">
                      Lv. {row.level}
                    </td>
                    <td className="hidden sm:table-cell px-4 py-3.5 text-right font-orbitron tabular-nums text-xs text-[#38BDF8]">
                      {row.accuracy}%
                    </td>
                    <td className="px-4 sm:px-6 py-3.5 text-right font-orbitron tabular-nums font-bold text-[#34D399]">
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
          <div className="card-sheen mt-10 rounded-xl border border-[#38BDF8]/25 bg-gradient-to-r from-[#0B1420] via-[#111D2C] to-[#0E1920] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-viga text-2xl sm:text-3xl text-[#F1F5F9] mb-1.5">
                Save every point to your career profile.
              </h2>
              <p className="text-sm text-[#B6C5D6] leading-relaxed">
                Register or sign in with your email and password to persist your quiz scores, unlock achievement badges, and climb every leaderboard.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('login')}
              className="font-accent px-6 py-3 rounded-lg bg-gradient-to-r from-[#10B981] to-[#06B6D4] hover:from-[#22C55E] hover:to-[#22D3EE] text-[#04120C] font-bold text-sm transition-all whitespace-nowrap shrink-0"
            >
              Create Free Account
            </button>
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
