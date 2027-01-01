import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div>
          <p className="text-xs font-semibold text-[#22C55E] tracking-wider uppercase mb-2">
            Competition Library
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F1F5F2] tracking-tight">
            Football Categories
          </h1>
          <p className="text-sm sm:text-base text-[#9BA8A0] mt-2 max-w-2xl">
            Pick a competition to start a focused trivia round, or play a mixed session pulling from every active category.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <label className="relative flex items-center">
            <span className="sr-only">Search categories</span>
            <Search className="w-4 h-4 text-[#6E7B73] absolute left-3 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter categories..."
              className="w-full sm:w-64 pl-9 pr-3 py-2.5 rounded-lg bg-[#0E1411] border border-white/[0.12] text-sm text-[#F1F5F2] placeholder:text-[#6E7B73]"
            />
          </label>
          <button
            type="button"
            onClick={() => navigate('play', { categoryId: 'all', difficulty: 'all', count: 10 })}
            className="px-5 py-2.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
          >
            Play Mixed Quiz
          </button>
        </div>
      </div>

      {activeCategories.length === 0 ? (
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-12 text-center">
          <p className="text-[#F1F5F2] font-medium mb-2">No categories match &ldquo;{query}&rdquo;</p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="text-sm text-[#22C55E] hover:text-[#4ADE80] font-medium"
          >
            Clear filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {activeCategories.map((cat, idx) => {
            const stats = getBreakdown(cat.id);
            return (
              <article
                key={cat.id}
                className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-6 flex flex-col justify-between hover:border-white/[0.18] transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#9BA8A0] mb-3 tabular-nums">
                    <span>{String(idx + 1).padStart(2, '0')} &middot; {stats.total} questions</span>
                    <span>E {stats.easy} / M {stats.medium} / H {stats.hard}</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F5F2] mb-2">
                    {cat.name}
                  </h2>
                  <p className="text-sm text-[#9BA8A0] leading-relaxed mb-6">
                    {cat.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between gap-3">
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
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#141C18] hover:bg-[#22C55E] hover:text-[#051109] border border-white/[0.12] text-sm font-semibold text-[#F1F5F2] transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    Start Round
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('leaderboard')}
                    className="text-xs font-medium text-[#9BA8A0] hover:text-[#F1F5F2] whitespace-nowrap shrink-0"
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
  );
}
