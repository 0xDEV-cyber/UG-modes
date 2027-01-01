import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Eye, EyeOff, Loader2, LogOut, Save, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { maskEmail } from '../engine/emailAuth';
import { calculateLevel, validateUsername } from '../engine/quizEngine';

export function ProfilePage() {
  const {
    isSignedIn,
    privateUser,
    profile,
    levels,
    badges,
    categories,
    checkUsernameAvailability,
    saveProfileMeta,
    signOutUser,
    navigate,
  } = useApp();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [favoriteClub, setFavoriteClub] = useState(profile?.favoriteClub ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [showUsernamePublicly, setShowUsernamePublicly] = useState(
    profile?.showUsernamePublicly !== false
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');
  const [usernameHint, setUsernameHint] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setUsername(profile.username);
      setFavoriteClub(profile.favoriteClub ?? '');
      setBio(profile.bio ?? '');
      setShowUsernamePublicly(profile.showUsernamePublicly !== false);
    }
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    const trimmed = username.trim();
    if (!trimmed || trimmed.toLowerCase() === profile.username.toLowerCase()) {
      setUsernameStatus('idle');
      setUsernameHint(null);
      return;
    }
    const err = validateUsername(trimmed);
    if (err) {
      setUsernameStatus('invalid');
      setUsernameHint(err);
      return;
    }
    let cancelled = false;
    setUsernameStatus('checking');
    setUsernameHint('Checking availability...');
    const timer = window.setTimeout(() => {
      void checkUsernameAvailability(trimmed)
        .then((available) => {
          if (cancelled) return;
          if (available) {
            setUsernameStatus('available');
            setUsernameHint(`@${trimmed} is available.`);
          } else {
            setUsernameStatus('taken');
            setUsernameHint(`@${trimmed} is already taken.`);
          }
        })
        .catch(() => {
          if (cancelled) return;
          setUsernameStatus('idle');
          setUsernameHint(null);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [checkUsernameAvailability, profile, username]);

  if (!isSignedIn || !profile) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-10">
          <h1 className="font-display text-3xl font-bold text-[#F1F5F2] mb-2">Player Profile</h1>
          <p className="text-sm text-[#9BA8A0] mb-6">
            Sign in to customize your public handle, view unlocked badges, and track category points.
          </p>
          <button
            type="button"
            onClick={() => navigate('login')}
            className="px-6 py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm"
          >
            Sign In / Register
          </button>
        </div>
      </div>
    );
  }

  const lvlInfo = calculateLevel(profile.xp, levels);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const userErr = validateUsername(username);
    if (userErr) {
      setError(userErr);
      return;
    }
    if (displayName.trim().length < 1 || displayName.trim().length > 80) {
      setError('Display name must be between 1 and 80 characters.');
      return;
    }

    setSaving(true);
    try {
      await saveProfileMeta({
        username,
        displayName,
        favoriteClub,
        bio,
        showUsernamePublicly,
      });
      setSuccess('Profile and visibility settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your profile changes right now.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
        <div>
          <p className="text-xs font-semibold text-[#22C55E] tracking-wider uppercase mb-2">
            Account
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F1F5F2] tracking-tight">
            Player Profile
          </h1>
          <p className="text-sm text-[#9BA8A0] mt-1">
            Level {lvlInfo.level} &middot; {lvlInfo.title} &middot; {profile.totalPoints} career points
          </p>
        </div>

        <button
          type="button"
          onClick={() => void signOutUser()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#141C18] hover:bg-red-500/15 border border-white/[0.12] hover:border-red-500/30 text-sm font-medium text-[#F1F5F2] transition-colors self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          Sign Out
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Edit form */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-3 rounded-xl bg-[#0E1411] border border-white/[0.08] p-6 space-y-5"
        >
          <h2 className="font-display text-2xl font-bold text-[#F1F5F2]">Public Profile Details</h2>

          <div>
            <label htmlFor="prof-display" className="block text-sm font-medium text-[#F1F5F2] mb-1.5">
              Display Name
            </label>
            <input
              id="prof-display"
              type="text"
              maxLength={80}
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2]"
            />
          </div>

          <div>
            <label htmlFor="prof-username" className="block text-sm font-medium text-[#F1F5F2] mb-1.5">
              Public Username
            </label>
            <input
              id="prof-username"
              type="text"
              maxLength={32}
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2] font-mono"
            />
            {usernameStatus === 'idle' ? (
              <p className="text-xs text-[#9BA8A0] mt-1">
                Letters, numbers, underscores, and hyphens only.
              </p>
            ) : (
              <p
                role="status"
                className={`mt-1.5 flex items-center gap-1.5 text-xs ${
                  usernameStatus === 'available'
                    ? 'text-[#22C55E]'
                    : usernameStatus === 'checking'
                      ? 'text-[#9BA8A0]'
                      : 'text-[#FCA5A5]'
                }`}
              >
                {usernameStatus === 'checking' && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                )}
                {usernameStatus === 'available' && (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                {(usernameStatus === 'taken' || usernameStatus === 'invalid') && (
                  <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{usernameHint}</span>
              </p>
            )}
          </div>

          <div className="rounded-lg bg-[#141C18] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#F1F5F2] flex items-center gap-2">
                  {showUsernamePublicly ? (
                    <Eye className="w-4 h-4 text-[#22C55E] shrink-0" aria-hidden="true" />
                  ) : (
                    <EyeOff className="w-4 h-4 text-[#9BA8A0] shrink-0" aria-hidden="true" />
                  )}
                  Username Visibility on Leaderboards
                </p>
                <p className="text-xs text-[#9BA8A0] mt-1">
                  {showUsernamePublicly
                    ? `Publicly visible as ${displayName.trim() || profile.displayName} (@${username.trim() || profile.username}).`
                    : `Hidden from public leaderboards — shown as Player #${profile.uid.slice(0, 4).toUpperCase()}.`}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showUsernamePublicly}
                aria-label="Toggle public username visibility on leaderboards"
                onClick={() => setShowUsernamePublicly((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  showUsernamePublicly ? 'bg-[#22C55E]' : 'bg-white/20'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-[#051109] transition-transform ${
                    showUsernamePublicly ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="prof-club" className="block text-sm font-medium text-[#F1F5F2] mb-1.5">
              Favorite Club or National Team
            </label>
            <input
              id="prof-club"
              type="text"
              maxLength={60}
              value={favoriteClub}
              onChange={(e) => setFavoriteClub(e.target.value)}
              placeholder="e.g. Uganda Cranes, Arsenal, Real Madrid"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2] placeholder:text-[#6E7B73]"
            />
          </div>

          <div>
            <label htmlFor="prof-bio" className="block text-sm font-medium text-[#F1F5F2] mb-1.5">
              Short Bio
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              maxLength={240}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share your favorite football era or league..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2] placeholder:text-[#6E7B73] resize-none"
            />
          </div>

          <div className="pt-2 border-t border-white/[0.06]">
            <p className="text-xs text-[#6E7B73]">
              Account email (strictly private, never shown on leaderboards):{' '}
              <span className="text-[#9BA8A0] font-mono">
                {privateUser?.email ? maskEmail(privateUser.email) : 'Not set'}
              </span>
            </p>
          </div>

          {error && (
            <p role="alert" className="text-sm text-[#FCA5A5] bg-red-500/10 border border-red-500/20 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="text-sm text-[#86EFAC] bg-[#22C55E]/10 border border-[#22C55E]/25 rounded-lg px-3.5 py-2.5">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors disabled:opacity-60"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        {/* Category Points & All Badges */}
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-6">
            <h2 className="font-display text-2xl font-bold text-[#F1F5F2] mb-4">
              Category Points
            </h2>
            <div className="space-y-2.5 text-sm">
              {categories.filter((c) => c.isActive).map((cat) => (
                <div key={cat.id} className="flex items-center justify-between py-1 border-b border-white/[0.05] last:border-b-0">
                  <span className="text-[#C4CFC8]">{cat.shortName}</span>
                  <span className="font-mono tabular-nums font-semibold text-[#F1F5F2]">
                    {profile.categoryPoints[cat.id] ?? 0} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-6">
            <h2 className="font-display text-2xl font-bold text-[#F1F5F2] mb-4">
              Achievement Badges
            </h2>
            <div className="space-y-3">
              {badges.map((b) => {
                const unlocked = profile.unlockedBadgeIds.includes(b.id);
                return (
                  <div
                    key={b.id}
                    className={`flex items-start gap-2.5 ${unlocked ? 'opacity-100' : 'opacity-40'}`}
                  >
                    <Award
                      className={`w-4 h-4 mt-0.5 shrink-0 ${unlocked ? 'text-[#EAB308]' : 'text-[#6E7B73]'}`}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#F1F5F2] leading-snug">
                        {b.name} {unlocked && <span className="text-xs text-[#22C55E] font-normal ml-1">Unlocked</span>}
                      </p>
                      <p className="text-xs text-[#9BA8A0]">{b.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
