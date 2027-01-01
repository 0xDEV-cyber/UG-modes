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
  const { route, navigate, firebaseUser, profile, isAdmin } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (target: AppRoute) => {
    setMobileOpen(false);
    navigate(target);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#080C0A]/92 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand mark & single-line wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left group"
          aria-label="UG MODS Football Quiz Home"
        >
          <BrandMark className="w-8 h-8 transition-transform duration-150 group-hover:scale-105" />
          <span className="font-display text-2xl font-bold tracking-wide text-[#F1F5F2] leading-none">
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
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'text-[#F1F5F2] border-[#22C55E]'
                    : 'text-[#9BA8A0] border-transparent hover:text-[#F1F5F2]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {firebaseUser ? (
            <button
              type="button"
              onClick={() => handleNav(isAdmin ? 'admin' : 'profile')}
              className="px-4 py-2 rounded-lg bg-[#141C18] hover:bg-[#1B2520] border border-white/[0.12] text-sm font-semibold text-[#F1F5F2] whitespace-nowrap shrink-0 transition-colors"
            >
              {isAdmin ? 'Admin Panel' : profile?.username || 'Profile'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('login')}
              className="px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-sm font-semibold text-[#051109] whitespace-nowrap shrink-0 transition-colors"
            >
              Sign In
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#F1F5F2] hover:bg-white/[0.06] shrink-0"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/[0.08] bg-[#0E1411]">
          <nav aria-label="Mobile navigation" className="px-4 py-4 flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#22C55E]/15 text-[#22C55E]'
                      : 'text-[#F1F5F2] hover:bg-white/[0.05]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleNav('profile')}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                route === 'profile'
                  ? 'bg-[#22C55E]/15 text-[#22C55E]'
                  : 'text-[#F1F5F2] hover:bg-white/[0.05]'
              }`}
            >
              Player Profile
            </button>
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                route === 'admin'
                  ? 'bg-[#22C55E]/15 text-[#22C55E]'
                  : 'text-[#F1F5F2] hover:bg-white/[0.05]'
              }`}
            >
              Admin Dashboard
            </button>
            <div className="pt-3 mt-2 border-t border-white/[0.08]">
              {firebaseUser ? (
                <button
                  type="button"
                  onClick={() => handleNav(isAdmin ? 'admin' : 'profile')}
                  className="w-full py-2.5 rounded-lg bg-[#1B2520] text-[#F1F5F2] text-sm font-semibold"
                >
                  {isAdmin ? 'Open Admin Panel' : `Account: ${profile?.username || 'Profile'}`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNav('login')}
                  className="w-full py-2.5 rounded-lg bg-[#22C55E] text-[#051109] text-sm font-semibold"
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
