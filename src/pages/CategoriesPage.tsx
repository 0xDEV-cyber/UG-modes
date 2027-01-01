import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCategoryTheme } from '../engine/categoryThemes';

export function CategoriesPage() {
  const { categories, questions, navigate } = useApp();
  const [query, setQuery] = useState('');

  const activeCategories = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    return categories
      .filter((c) => c.isActive)
      .filter(
        (c) =>
          !trimmed ||
          c.name.toLowerCase().includes(trimmed) ||
          c.description.toLowerCase().includes(trimmed)
      );
  }, [categories, query]);

  const getBreakdown = (categoryId: string) => {
    const list = questions.filter((q) => q.isActive && q.categoryId === categoryId);
    return {
      total: list.length,
      easy: list.filter((q) => q.difficulty === 'easy').length,
      medium: list.filter((q) => q.difficulty === 'medium').length,
      hard: list.filter((q) => q.difficulty === 'hard').length,
    };
  };

  return (
    <div className="pitch-grid-bg min-h-[calc(100vh-4rem)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 anim-enter">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="font-accent text-xs font-bold text-[#38BDF8] tracking-[0.18em] uppercase mb-2">
              Competition Library
            </p>
            <h1 className="font-viga text-4xl sm:text-5xl text-[#F1F5F9] tracking-tight">
              Football Categories
            </h1>
            <p className="text-sm sm:text-base text-[#9FB0C4] mt-2 max-w-2xl">
              Pick a competition to start a focused trivia round, or play a mixed session pulling from every active category.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <label className="relative flex items-center">
              <span className="sr-only">Search categories</span>
              <Search className="w-4 h-4 text-[#6C7F95] absolute left-3 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter categories..."
                className="w-full sm:w-64 pl-9 pr-3 py-2.5 rounded-lg bg-[#0B111A] border border-[#E2F0FF]/[0.14] text-sm text-[#F1F5F9] placeholder:text-[#6C7F95]"
              />
            </label>
            <button
              type="button"
              onClick={() => navigate('play', { categoryId: 'all', difficulty: 'all', count: 10 })}
              className="font-accent px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#10B981] to-[#06B6D4] hover:from-[#22C55E] hover:to-[#22D3EE] text-[#04120C] font-bold text-sm transition-all whitespace-nowrap shrink-0"
            >
              Play Mixed Quiz
            </button>
          </div>
        </div>

        {activeCategories.length === 0 ? (
          <div className="rounded-xl bg-[#0B111A] border border-[#E2F0FF]/[0.09] p-12 text-center">
            <p className="text-[#F1F5F9] font-medium mb-2">No categories match &ldquo;{query}&rdquo;</p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="font-accent text-sm text-[#38BDF8] hover:text-[#7DD3FC] font-semibold"
            >
              Clear filter
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {activeCategories.map((cat, idx) => {
              const stats = getBreakdown(cat.id);
              const theme = getCategoryTheme(cat.id);
              return (
                <article
                  key={cat.id}
                  className={`card-sheen rounded-xl bg-gradient-to-br ${theme.gradientClass} bg-[#0B111A] border border-[#E2F0FF]/[0.09] ${theme.borderHoverClass} p-6 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs mb-3 tabular-nums">
                      <span className={`font-orbitron font-bold ${theme.accentTextClass}`}>
                        {String(idx + 1).padStart(2, '0')} &middot; {stats.total} Qs
                      </span>
                      <span className="font-accent text-[#9FB0C4]">
                        E {stats.easy} / M {stats.medium} / H {stats.hard}
                      </span>
                    </div>
                    <h2 className="font-viga text-2xl sm:text-3xl text-[#F1F5F9] mb-2">
                      {cat.name}
                    </h2>
                    <p className="text-sm text-[#9FB0C4] leading-relaxed mb-6">
                      {cat.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#E2F0FF]/[0.08] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        navigate('play', {
                          categoryId: cat.id,
                          difficulty: 'all',
                          count: Math.min(10, Math.max(5, stats.total)),
                        })
                      }
                      disabled={stats.total === 0}
                      className={`font-accent inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111A26] ${theme.buttonHoverClass} border border-[#E2F0FF]/[0.14] text-sm font-bold text-[#F1F5F9] transition-colors disabled:opacity-40 whitespace-nowrap shrink-0`}
                    >
                      Start Round
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('leaderboard')}
                      className="font-accent text-xs font-semibold text-[#9FB0C4] hover:text-[#F1F5F9] whitespace-nowrap shrink-0"
                    >
                      Rankings
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
