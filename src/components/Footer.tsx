import { useApp } from '../context/AppContext';
import { BrandMark } from './BrandMark';

export function Footer() {
  const { navigate } = useApp();

  return (
    <footer className="border-t border-[#E2F0FF]/[0.09] bg-[#060A0F] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row justify-between gap-10">
          <div className="max-w-sm">
            <div className="flex items-center gap-2.5 mb-3">
              <BrandMark className="w-7 h-7" />
              <span className="font-orbitron text-base font-bold tracking-wider text-[#F1F5F9]">
                UG MODS
              </span>
            </div>
            <p className="text-sm text-[#9FB0C4] leading-relaxed">
              Test Your Football Knowledge across global tournaments, European nights, and Ugandan football heritage.
            </p>
            <p className="text-xs text-[#6C7F95] mt-4 leading-relaxed">
              Points, levels, and achievement badges are strictly recreational game scores only and are not redeemable for money or prizes.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
            <div>
              <h2 className="font-accent text-xs font-bold text-[#34D399] mb-3 tracking-wider uppercase">Play</h2>
              <ul className="space-y-2 text-[#9FB0C4]">
                <li>
                  <button type="button" onClick={() => navigate('play')} className="hover:text-[#F1F5F9] transition-colors">
                    Play Quiz
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('categories')} className="hover:text-[#F1F5F9] transition-colors">
                    Categories
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('leaderboard')} className="hover:text-[#F1F5F9] transition-colors">
                    Leaderboard
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="font-accent text-xs font-bold text-[#38BDF8] mb-3 tracking-wider uppercase">Account</h2>
              <ul className="space-y-2 text-[#9FB0C4]">
                <li>
                  <button type="button" onClick={() => navigate('dashboard')} className="hover:text-[#F1F5F9] transition-colors">
                    Dashboard
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('profile')} className="hover:text-[#F1F5F9] transition-colors">
                    Player Profile
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('login')} className="hover:text-[#F1F5F9] transition-colors">
                    Sign In
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="font-accent text-xs font-bold text-[#FACC15] mb-3 tracking-wider uppercase">Platform</h2>
              <ul className="space-y-2 text-[#9FB0C4]">
                <li>
                  <button type="button" onClick={() => navigate('about')} className="hover:text-[#F1F5F9] transition-colors">
                    About UG MODS
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('admin')} className="hover:text-[#F1F5F9] transition-colors">
                    Admin Panel
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#E2F0FF]/[0.07] flex flex-col sm:flex-row justify-between gap-2 text-xs text-[#6C7F95]">
          <span>&copy; {new Date().getFullYear()} UG MODS Football Quiz. Independent platform.</span>
          <span className="font-accent">Web &middot; Ready for Private WhatsApp Cloud API</span>
        </div>
      </div>
    </footer>
  );
}
