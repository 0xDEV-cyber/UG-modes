import { useApp } from '../context/AppContext';
import { BrandMark } from './BrandMark';

export function Footer() {
  const { navigate } = useApp();

  return (
    <footer className="border-t border-white/[0.08] bg-[#080C0A] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row justify-between gap-10">
          <div className="max-w-sm">
            <div className="flex items-center gap-2.5 mb-3">
              <BrandMark className="w-7 h-7" />
              <span className="font-display text-xl font-bold tracking-wide text-[#F1F5F2]">
                UG MODS Football Quiz
              </span>
            </div>
            <p className="text-sm text-[#9BA8A0] leading-relaxed">
              Test Your Football Knowledge across global tournaments, European nights, and Ugandan football heritage.
            </p>
            <p className="text-xs text-[#6E7B73] mt-4 leading-relaxed">
              Points, levels, and achievement badges are strictly recreational game scores only and are not redeemable for money or prizes.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
            <div>
              <h2 className="text-xs font-semibold text-[#F1F5F2] mb-3 tracking-wide">Play</h2>
              <ul className="space-y-2 text-[#9BA8A0]">
                <li>
                  <button type="button" onClick={() => navigate('play')} className="hover:text-[#F1F5F2] transition-colors">
                    Play Quiz
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('categories')} className="hover:text-[#F1F5F2] transition-colors">
                    Categories
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('leaderboard')} className="hover:text-[#F1F5F2] transition-colors">
                    Leaderboard
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold text-[#F1F5F2] mb-3 tracking-wide">Account</h2>
              <ul className="space-y-2 text-[#9BA8A0]">
                <li>
                  <button type="button" onClick={() => navigate('dashboard')} className="hover:text-[#F1F5F2] transition-colors">
                    Dashboard
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('profile')} className="hover:text-[#F1F5F2] transition-colors">
                    Player Profile
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('login')} className="hover:text-[#F1F5F2] transition-colors">
                    Sign In
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold text-[#F1F5F2] mb-3 tracking-wide">Platform</h2>
              <ul className="space-y-2 text-[#9BA8A0]">
                <li>
                  <button type="button" onClick={() => navigate('about')} className="hover:text-[#F1F5F2] transition-colors">
                    About UG MODS
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('admin')} className="hover:text-[#F1F5F2] transition-colors">
                    Admin Panel
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row justify-between gap-2 text-xs text-[#6E7B73]">
          <span>&copy; {new Date().getFullYear()} UG MODS Football Quiz. Independent platform.</span>
          <span>Web &middot; Ready for Private WhatsApp Cloud API</span>
        </div>
      </div>
    </footer>
  );
}
