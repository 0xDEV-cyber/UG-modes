import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppRoute } from '../engine/types';
import { BrandMark } from './BrandMark';

const NAV_ITEMS: { id: AppRoute; label: string }[] = [
  { id: 'play', label: 'Play Quiz' },
  { id: 'categories', label: 'Categories' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'about', label: 'About' },
];

export function Header() {
  const { route, navigate, isSignedIn, profile, isAdmin } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (target: AppRoute) => {
    setMobileOpen(false);
    navigate(target);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#060A0F]/95 border-b border-[#E2F0FF]/[0.09]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand mark & Orbitron wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left group"
          aria-label="UG MODS Football Quiz Home"
        >
          <BrandMark className="w-8 h-8 transition-transform duration-200 group-hover:scale-105 group-hover:rotate-3" />
          <span className="font-orbitron text-lg font-extrabold tracking-wider bg-gradient-to-r from-[#F1F5F9] via-[#34D399] to-[#38BDF8] bg-clip-text text-transparent leading-none">
            UG MODS
          </span>
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`font-play text-sm font-bold whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'text-[#38BDF8] border-[#22C55E]'
                    : 'text-[#9FB0C4] border-transparent hover:text-[#F1F5F9]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {isSignedIn ? (
            <button
              type="button"
              onClick={() => handleNav(isAdmin ? 'admin' : 'profile')}
              className="font-accent px-4 py-2 rounded-lg bg-[#111A26] hover:bg-[#172333] border border-[#38BDF8]/30 text-sm font-semibold text-[#F1F5F9] whitespace-nowrap shrink-0 transition-colors"
            >
              {isAdmin ? 'Admin Panel' : profile?.username || 'Profile'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('login')}
              className="font-accent px-4 py-2 rounded-lg bg-gradient-to-r from-[#10B981] to-[#06B6D4] hover:from-[#22C55E] hover:to-[#22D3EE] text-sm font-bold text-[#04120C] whitespace-nowrap shrink-0 transition-all"
            >
              Sign In
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#F1F5F9] hover:bg-white/[0.06] shrink-0"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E2F0FF]/[0.09] bg-[#0B111A]">
          <nav aria-label="Mobile navigation" className="px-4 py-4 flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg font-play text-sm font-bold transition-colors ${
                    active
                      ? 'bg-[#22C55E]/15 text-[#34D399]'
                      : 'text-[#F1F5F9] hover:bg-white/[0.05]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleNav('profile')}
              className={`w-full text-left px-3 py-2.5 rounded-lg font-play text-sm font-bold transition-colors ${
                route === 'profile'
                  ? 'bg-[#38BDF8]/15 text-[#38BDF8]'
                  : 'text-[#F1F5F9] hover:bg-white/[0.05]'
              }`}
            >
              Player Profile
            </button>
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className={`w-full text-left px-3 py-2.5 rounded-lg font-play text-sm font-bold transition-colors ${
                route === 'admin'
                  ? 'bg-[#FACC15]/15 text-[#FACC15]'
                  : 'text-[#F1F5F9] hover:bg-white/[0.05]'
              }`}
            >
              Admin Dashboard
            </button>
            <div className="pt-3 mt-2 border-t border-[#E2F0FF]/[0.09]">
              {isSignedIn ? (
                <button
                  type="button"
                  onClick={() => handleNav(isAdmin ? 'admin' : 'profile')}
                  className="font-accent w-full py-2.5 rounded-lg bg-[#172333] text-[#F1F5F9] text-sm font-semibold"
                >
                  {isAdmin ? 'Open Admin Panel' : `Account: ${profile?.username || 'Profile'}`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNav('login')}
                  className="font-accent w-full py-2.5 rounded-lg bg-gradient-to-r from-[#10B981] to-[#06B6D4] text-[#04120C] text-sm font-bold"
                >
                  Sign In / Register
                </button>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
