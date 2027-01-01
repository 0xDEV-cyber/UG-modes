import { ArrowRight, ShieldCheck } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useApp } from '../context/AppContext';

export function LoginPage() {
  const { firebaseUser, profile, authBusy, authError, clearAuthError, signInWithGoogle, navigate, isAdmin } = useApp();

  const handleSignIn = async () => {
    clearAuthError();
    const ok = await signInWithGoogle();
    if (ok) navigate('dashboard');
  };

  if (firebaseUser) {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-16">
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-8 text-center">
          <BrandMark className="w-12 h-12 mx-auto mb-4" />
          <h1 className="font-display text-3xl font-bold text-[#F1F5F2] mb-2">
            You&rsquo;re Signed In
          </h1>
          <p className="text-sm text-[#9BA8A0] mb-6">
            Active account: <strong className="text-[#F1F5F2]">{profile?.displayName ?? firebaseUser.displayName}</strong>
            {profile?.username ? ` (@${profile.username})` : ''}
          </p>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="w-full py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors"
            >
              Open Dashboard
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('admin')}
                className="w-full py-3 rounded-lg bg-[#141C18] hover:bg-[#1B2520] border border-white/[0.12] text-[#F1F5F2] font-semibold text-sm transition-colors"
              >
                Open Admin Dashboard
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('play')}
              className="w-full py-2.5 text-sm font-medium text-[#9BA8A0] hover:text-[#F1F5F2]"
            >
              Play Quiz
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-16">
      <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-8">
        <div className="flex items-center gap-3 mb-6">
          <BrandMark className="w-9 h-9" />
          <div>
            <p className="font-display text-2xl font-bold text-[#F1F5F2] leading-none">UG MODS</p>
            <p className="text-xs text-[#9BA8A0] mt-0.5">Football Quiz Account</p>
          </div>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F1F5F2] tracking-tight mb-2">
          Sign In or Register
        </h1>
        <p className="text-sm text-[#9BA8A0] leading-relaxed mb-6">
          Create your player profile in seconds to save quiz scores after logout, earn achievement badges, and compete on global, weekly, monthly, and category leaderboards.
        </p>

        {authError && (
          <div
            role="alert"
            className="mb-5 rounded-lg bg-red-500/10 border border-red-500/25 px-4 py-3 text-sm text-[#FCA5A5]"
          >
            {authError}
          </div>
        )}

        <button
          type="button"
          disabled={authBusy}
          onClick={() => void handleSignIn()}
          className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors disabled:opacity-60"
        >
          {authBusy ? 'Connecting...' : 'Continue with Google'}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-2.5 text-xs text-[#9BA8A0]">
          <p className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Your email stays private and is never displayed on public leaderboards. Customize your public handle anytime in Profile.
            </span>
          </p>
          <p className="text-[#6E7B73]">
            Points are recreational game scores only and are not redeemable for money or prizes.
          </p>
        </div>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => navigate('play')}
            className="text-xs font-medium text-[#9BA8A0] hover:text-[#F1F5F2] transition-colors"
          >
            Continue playing as guest &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}
