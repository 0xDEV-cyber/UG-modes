import { useState } from 'react';
import { Shield } from 'lucide-react';

interface MediaFrameProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  fallbackLabel?: string;
}

export function MediaFrame({
  src,
  alt,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  fallbackLabel,
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br from-[#141C18] via-[#0E1411] to-[#080C0A] border border-white/[0.08] ${className}`}
      >
        <Shield className="w-8 h-8 text-[#22C55E]/70 mb-2" aria-hidden="true" />
        {fallbackLabel && (
          <span className="font-display text-lg font-semibold text-[#F1F5F2]/80 tracking-wide">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#0E1411] ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={imgClassName}
      />
    </div>
  );
}
