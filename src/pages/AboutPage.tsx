import { ArrowRight } from 'lucide-react';
import { MediaFrame } from '../components/MediaFrame';
import { useApp } from '../context/AppContext';

const PITCH_AERIAL_IMG = '/src/assets/images/about_pitch_tactics_1798807587652.jpg';

export function AboutPage() {
  const { navigate } = useApp();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <p className="text-xs font-semibold text-[#22C55E] tracking-wider uppercase mb-2">
        About UG MODS
      </p>
      <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F1F5F2] tracking-tight mb-4">
        Built for Fans Who Know the Game.
      </h1>
      <p className="text-base sm:text-lg text-[#C4CFC8] leading-relaxed max-w-3xl mb-10">
        UG MODS Football Quiz is an independent football trivia platform designed to celebrate global tournaments, European club football, African football heritage, and the Uganda Cranes.
      </p>

      <MediaFrame
        src={PITCH_AERIAL_IMG}
        alt="Aerial top-down view of a dark green football pitch center circle at night"
        className="w-full h-64 sm:h-80 rounded-xl border border-white/[0.08] mb-12"
        fallbackLabel="UG MODS Pitch"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pb-12 border-b border-white/[0.08]">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F5F2] mb-3">
            01. Fair Scoring &amp; Progression
          </h2>
          <p className="text-sm text-[#9BA8A0] leading-relaxed">
            Every verified multiple-choice question offers four choices (A–D) and a concise factual explanation after you answer. Correct answers earn 10 points and experience points toward 10 progression levels and 8 achievement badges. Duplicate submissions within a session are blocked automatically.
          </p>
        </div>

        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F5F2] mb-3">
            02. Recreational Points Only
          </h2>
          <p className="text-sm text-[#9BA8A0] leading-relaxed">
            Points, levels, streaks, and leaderboard rankings on UG MODS Football Quiz are strictly recreational game scores for friendly competition. They have zero cash value and are never redeemable for money, goods, or prizes.
          </p>
        </div>

        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F5F2] mb-3">
            03. Independent Game Engine
          </h2>
          <p className="text-sm text-[#9BA8A0] leading-relaxed">
            Quiz generation, scoring, duplicate protection, XP math, badge checks, and leaderboard rankings live inside a clean, messaging-agnostic engine decoupled from the web UI. This keeps rules consistent everywhere players compete.
          </p>
        </div>

        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F5F2] mb-3">
            04. Future Private WhatsApp Support
          </h2>
          <p className="text-sm text-[#9BA8A0] leading-relaxed">
            A dedicated WhatsApp Cloud API adapter contract is ready for private 1:1 conversations. When connected later, players will be able to play the same verified questions and save scores to the exact same account without assuming group API support.
          </p>
        </div>
      </div>

      <div className="pt-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-[#9BA8A0]">
          Ready to kick off a round and claim your spot in the standings?
        </p>
        <button
          type="button"
          onClick={() => navigate('play')}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
        >
          Play Quiz
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
