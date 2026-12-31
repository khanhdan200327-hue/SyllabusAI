import { useEffect, useState } from 'react';

export type CloudOrbEmotion =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'celebrating'
  | 'confused'
  | 'sleepy'
  | 'happy'
  | 'excited'
  | 'curious'
  | 'tickled'
  | 'panic'
  | 'dizzy'
  | 'fainted'
  | 'shy'
  | 'bored';

export const CLOUD_ORB_STATUS_LABELS: Record<CloudOrbEmotion, string> = {
  idle: 'Chạm mic để nói hoặc quay tròn pet',
  listening: 'Đang nghe giọng nói tiếng Việt...',
  thinking: 'Đang suy nghĩ / tra cứu...',
  speaking: 'Đang trả lời / đọc loa...',
  celebrating: 'Vui mừng · Đã hoàn tất!',
  confused: 'Bối rối · Chưa rõ yêu cầu',
  sleepy: 'Đang ngủ say (zZz)...',
  happy: 'Vui vẻ và thân thiện',
  excited: 'Hào hứng và lấp lánh!',
  curious: 'Đang tò mò khám phá...',
  tickled: 'Hi hi... nhột quá!',
  panic: 'Á... hốt hoảng quá!',
  dizzy: 'Chóng mặt quá đi...',
  fainted: 'Á... xỉu rồi, quay nhẹ tay thôi!',
  shy: 'Ngại ngùng dễ thương',
  bored: 'Đang buồn chán đợi lệnh...',
};

export const CLOUD_ORB_TEST_BUTTONS: Array<{
  emotion: CloudOrbEmotion;
  label: string;
}> = [
  { emotion: 'idle', label: 'Vui vẻ' },
  { emotion: 'dizzy', label: 'Chóng mặt' },
  { emotion: 'fainted', label: 'Ngất xỉu' },
  { emotion: 'excited', label: 'Hào hứng' },
];

interface CloudOrbFaceProps {
  emotion: CloudOrbEmotion;
  size?: number;
  animationsEnabled?: boolean;
  onClick?: () => void;
  title?: string;
  pupilOffset?: { x: number; y: number };
  showSpinStars?: boolean;
  isDragging?: boolean;
  tiltDeg?: number;
}

export function CloudOrbFace({
  emotion,
  size = 176,
  animationsEnabled = true,
  onClick,
  title,
  pupilOffset = { x: 0, y: 0 },
  showSpinStars = false,
  isDragging = false,
  tiltDeg = 0,
}: CloudOrbFaceProps) {
  const [isBlinking, setIsBlinking] = useState(false);

  useEffect(() => {
    if (
      !animationsEnabled ||
      emotion === 'sleepy' ||
      emotion === 'fainted' ||
      emotion === 'dizzy' ||
      emotion === 'bored' ||
      isDragging
    ) {
      setIsBlinking(false);
      return;
    }
    let blinkTimeout: number | undefined;
    let openTimeout: number | undefined;

    const scheduleNext = () => {
      const delay = 3200 + Math.random() * 2000;
      blinkTimeout = window.setTimeout(() => {
        setIsBlinking(true);
        openTimeout = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleNext();
        }, 150);
      }, delay);
    };

    scheduleNext();
    return () => {
      if (blinkTimeout) window.clearTimeout(blinkTimeout);
      if (openTimeout) window.clearTimeout(openTimeout);
    };
  }, [animationsEnabled, emotion, isDragging]);

  const fastCloud = animationsEnabled && (emotion === 'thinking' || emotion === 'excited');
  const slowCloud = animationsEnabled && (emotion === 'sleepy' || emotion === 'bored');
  const cloudAClass = animationsEnabled
    ? fastCloud
      ? 'orb-cloud-a-fast'
      : slowCloud
        ? 'orb-cloud-a-slow'
        : 'orb-cloud-a'
    : '';
  const cloudBClass = animationsEnabled
    ? fastCloud
      ? 'orb-cloud-b-fast'
      : slowCloud
        ? 'orb-cloud-b-slow'
        : 'orb-cloud-b'
    : '';
  const cloudCClass = animationsEnabled
    ? fastCloud
      ? 'orb-cloud-c-fast'
      : 'orb-cloud-c'
    : '';

  const floatClass = animationsEnabled && !isDragging
    ? emotion === 'sleepy' || emotion === 'bored'
      ? 'orb-float-sleep'
      : emotion === 'fainted'
        ? ''
        : 'orb-float'
    : '';

  const isFainted = emotion === 'fainted';
  const isDizzy = emotion === 'dizzy';
  const isPanic = emotion === 'panic';

  // Base eye offsets
  const baseEyeOffsetY = emotion === 'thinking' ? -4 : emotion === 'sleepy' ? 2 : 0;
  const baseEyeOffsetX = emotion === 'thinking' ? 2 : 0;

  const effectiveEyeX = baseEyeOffsetX + pupilOffset.x;
  const effectiveEyeY = baseEyeOffsetY + pupilOffset.y;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.();
        }
      }}
      title={title}
      aria-label={title || CLOUD_ORB_STATUS_LABELS[emotion]}
      className={`relative flex items-center justify-center rounded-full focus:outline-none transition-transform duration-300 ${
        onClick ? 'cursor-pointer' : 'cursor-default'
      } ${isFainted ? 'rotate-[22deg] scale-y-90 scale-x-105' : ''}`}
      style={{
        width: size + 36,
        height: size + 36,
        transform: isFainted
          ? 'rotate(22deg) scale(1.05, 0.90)'
          : tiltDeg
            ? `rotate(${tiltDeg}deg)`
            : undefined,
      }}
    >
      {/* Vòng sao vàng quay quanh đầu khi ngất xỉu hoặc chóng mặt hoặc xoay vòng */}
      {(isFainted || isDizzy || showSpinStars) && (
        <div className="pointer-events-none absolute -top-5 z-30 flex items-center justify-center gap-1.5 animate-bounce">
          <span className="text-amber-300 text-sm drop-shadow-[0_0_8px_rgba(251,191,36,0.8)] animate-spin">
            ⭐
          </span>
          <span className="text-yellow-400 text-base drop-shadow-[0_0_10px_rgba(250,204,21,0.9)] animate-pulse">
            💫
          </span>
          <span className="text-amber-300 text-sm drop-shadow-[0_0_8px_rgba(251,191,36,0.8)] animate-spin">
            ⭐
          </span>
        </div>
      )}

      {/* Hiệu ứng ánh sáng trạng thái */}
      {emotion === 'listening' && (
        <>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-1 rounded-full border-2 border-sky-400/75 bg-sky-400/15 ${
              animationsEnabled ? 'orb-halo-listen' : ''
            }`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-1 rounded-full border border-cyan-300/60 ${
              animationsEnabled ? 'orb-halo-listen-delay' : ''
            }`}
          />
        </>
      )}

      {emotion === 'celebrating' && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-2 rounded-full ${
            animationsEnabled ? 'orb-celebrate-halo' : ''
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(255,244,204,0.45) 0%, rgba(125,211,252,0.22) 55%, rgba(0,0,0,0) 78%)',
          }}
        />
      )}

      {emotion === 'speaking' && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-2 rounded-full ${
            animationsEnabled ? 'orb-speak-glow' : ''
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(186,230,253,0.45) 0%, rgba(56,189,248,0.18) 58%, rgba(0,0,0,0) 78%)',
          }}
        />
      )}

      {/* Khối cầu tròn mây ánh sáng chuyển sắc */}
      <div
        className={`relative overflow-hidden rounded-full transition-all duration-300 ${floatClass}`}
        style={{
          width: size,
          height: size,
          background:
            'radial-gradient(circle at 50% 18%, #fffdf6 0%, #f4f7fb 28%, #bae6fd 62%, #38bdf8 86%, #0284c7 100%)',
          boxShadow:
            emotion === 'celebrating'
              ? '0 0 42px rgba(254,240,138,0.52), 0 0 68px rgba(56,189,248,0.45), inset 0 10px 26px rgba(255,255,255,0.92), inset 0 -18px 34px rgba(3,105,161,0.48)'
              : isFainted
                ? '0 0 32px rgba(244,63,94,0.45), inset 0 6px 18px rgba(255,255,255,0.85), inset 0 -12px 24px rgba(159,18,57,0.45)'
                : isPanic
                  ? '0 0 40px rgba(239,68,68,0.45), inset 0 10px 26px rgba(255,255,255,0.92), inset 0 -18px 34px rgba(185,28,28,0.45)'
                  : '0 0 36px rgba(56,189,248,0.38), 0 14px 36px rgba(2,132,199,0.28), inset 0 10px 26px rgba(255,255,255,0.94), inset 0 -18px 34px rgba(3,105,161,0.46)',
        }}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[22%] rounded-full blur-xl ${cloudAClass}`}
          style={{
            background:
              'radial-gradient(ellipse at 32% 24%, rgba(255,250,235,0.95) 0%, rgba(255,255,255,0.58) 32%, transparent 66%), radial-gradient(ellipse at 74% 68%, rgba(125,211,252,0.85) 0%, rgba(56,189,248,0.35) 40%, transparent 72%)',
          }}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[18%] rounded-full blur-lg ${cloudBClass}`}
          style={{
            background:
              'radial-gradient(ellipse at 65% 28%, rgba(255,248,225,0.82) 0%, rgba(224,242,254,0.38) 36%, transparent 68%), radial-gradient(ellipse at 28% 78%, rgba(14,165,233,0.72) 0%, rgba(56,189,248,0.28) 44%, transparent 72%)',
          }}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[10%] rounded-full blur-md ${cloudCClass}`}
          style={{
            background:
              'radial-gradient(ellipse at 50% 14%, rgba(255,255,255,0.92) 0%, rgba(255,247,230,0.45) 30%, transparent 62%)',
          }}
        />

        {/* SVG Face Elements */}
        <svg
          viewBox="0 0 180 180"
          className="relative z-10 h-full w-full select-none"
          aria-hidden="true"
        >
          {/* Má hồng */}
          {(emotion === 'celebrating' ||
            emotion === 'idle' ||
            emotion === 'happy' ||
            emotion === 'excited' ||
            emotion === 'shy' ||
            emotion === 'tickled') && (
            <>
              <ellipse
                cx="48"
                cy="104"
                rx={emotion === 'shy' ? 14 : 11}
                ry={emotion === 'shy' ? 8 : 6}
                fill={emotion === 'shy' ? 'rgba(244,63,94,0.45)' : 'rgba(251,146,160,0.38)'}
              />
              <ellipse
                cx="132"
                cy="104"
                rx={emotion === 'shy' ? 14 : 11}
                ry={emotion === 'shy' ? 8 : 6}
                fill={emotion === 'shy' ? 'rgba(244,63,94,0.45)' : 'rgba(251,146,160,0.38)'}
              />
            </>
          )}

          {/* Lông mày */}
          {emotion === 'thinking' && (
            <g stroke="#1e3a5f" strokeWidth="3.6" strokeLinecap="round" fill="none">
              <path d="M53 69 Q64 64 75 68" />
              <path d="M105 68 Q116 62 127 66" />
            </g>
          )}
          {emotion === 'curious' && (
            <g stroke="#1e3a5f" strokeWidth="3.6" strokeLinecap="round" fill="none">
              <path d="M50 60 Q62 53 74 63" />
              <path d="M106 68 Q116 65 126 69" />
            </g>
          )}
          {isPanic && (
            <g stroke="#1e3a5f" strokeWidth="3.8" strokeLinecap="round" fill="none">
              <path d="M52 61 Q64 70 76 62" />
              <path d="M104 62 Q116 70 128 61" />
            </g>
          )}
          {emotion === 'confused' && (
            <g stroke="#1e3a5f" strokeWidth="3.6" strokeLinecap="round" fill="none">
              <path d="M52 72 Q64 63 75 70" />
              <path d="M105 64 Q116 62 127 72" />
            </g>
          )}

          {/* Hai mắt */}
          {isFainted ? (
            <g stroke="#0f2942" strokeWidth="4.5" strokeLinecap="round" fill="none">
              <path d="M54 78 L72 96 M72 78 L54 96" />
              <path d="M108 78 L126 96 M126 78 L108 96" />
            </g>
          ) : isDizzy ? (
            <g stroke="#0f2942" strokeWidth="3.5" strokeLinecap="round" fill="none">
              <circle cx="64" cy="86" r="9" />
              <path d="M64 80 Q70 86 64 92" />
              <circle cx="116" cy="86" r="9" />
              <path d="M116 80 Q122 86 116 92" />
            </g>
          ) : emotion === 'excited' || emotion === 'celebrating' || emotion === 'happy' ? (
            <g stroke="#0f2942" strokeWidth="4.8" strokeLinecap="round" fill="none">
              <path d="M53 88 Q64 72 75 88" />
              <path d="M105 88 Q116 72 127 88" />
            </g>
          ) : emotion === 'shy' ? (
            <g stroke="#0f2942" strokeWidth="4" strokeLinecap="round" fill="none">
              <path d="M53 84 Q64 94 75 84" />
              <path d="M105 84 Q116 94 127 84" />
            </g>
          ) : emotion === 'sleepy' ? (
            <g stroke="#0f2942" strokeWidth="4" strokeLinecap="round" fill="none">
              <path d="M53 88 Q64 96 75 88" />
              <path d="M105 88 Q116 96 127 88" />
            </g>
          ) : emotion === 'bored' ? (
            <g stroke="#0f2942" strokeWidth="4" strokeLinecap="round" fill="none">
              <line x1="54" y1="86" x2="74" y2="86" />
              <line x1="106" y1="86" x2="126" y2="86" />
            </g>
          ) : isBlinking ? (
            <g stroke="#0f2942" strokeWidth="4.2" strokeLinecap="round" fill="none">
              <line x1="55" y1="86" x2="73" y2="86" />
              <line x1="107" y1="86" x2="125" y2="86" />
            </g>
          ) : (
            <g>
              {/* Mắt trái */}
              <ellipse
                cx={64 + effectiveEyeX}
                cy={86 + effectiveEyeY}
                rx={emotion === 'listening' || isPanic ? 9 : 7.5}
                ry={emotion === 'listening' ? 12 : isPanic ? 11 : emotion === 'thinking' ? 8.5 : 10}
                fill="#0f2942"
              />
              <circle
                cx={61.5 + effectiveEyeX}
                cy={81.5 + effectiveEyeY}
                r={emotion === 'listening' ? 3.4 : 2.6}
                fill="#ffffff"
              />
              {/* Mắt phải */}
              <ellipse
                cx={116 + effectiveEyeX}
                cy={86 + effectiveEyeY}
                rx={emotion === 'listening' || isPanic ? 9 : 7.5}
                ry={emotion === 'listening' ? 12 : isPanic ? 11 : emotion === 'thinking' ? 8.5 : 10}
                fill="#0f2942"
              />
              <circle
                cx={113.5 + effectiveEyeX}
                cy={81.5 + effectiveEyeY}
                r={emotion === 'listening' ? 3.4 : 2.6}
                fill="#ffffff"
              />
            </g>
          )}

          {/* Miệng thay đổi theo biểu cảm */}
          {isFainted ? (
            <g>
              <path
                d="M76 114 Q90 120 104 114"
                stroke="#0f2942"
                strokeWidth="3.5"
                fill="none"
                strokeLinecap="round"
              />
              {/* Lưỡi thè nhỏ sang một bên */}
              <path d="M88 116 Q94 128 98 116 Z" fill="#fb7185" />
            </g>
          ) : isPanic || isDizzy || showSpinStars ? (
            /* Miệng méo chữ O khi bị quay vòng hoặc hoảng hốt */
            <ellipse
              cx="90"
              cy="116"
              rx={isPanic ? 8 : 7}
              ry={isPanic ? 11 : 9}
              fill="#0f2942"
            />
          ) : emotion === 'excited' || emotion === 'tickled' || emotion === 'celebrating' ? (
            <g>
              <path d="M72 109 Q90 134 108 109 Z" fill="#0f2942" />
              <path
                d="M79 120 Q90 126 101 120 Q95 129 90 129 Q85 129 79 120 Z"
                fill="#fb7185"
                opacity="0.9"
              />
            </g>
          ) : emotion === 'curious' || emotion === 'thinking' ? (
            <path
              d="M80 116 Q90 110 100 116"
              stroke="#0f2942"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
          ) : emotion === 'shy' ? (
            <path
              d="M78 114 Q90 121 102 114"
              stroke="#0f2942"
              strokeWidth="3.6"
              strokeLinecap="round"
              fill="none"
            />
          ) : emotion === 'speaking' ? (
            <g className={animationsEnabled ? 'orb-mouth-talk' : ''}>
              <ellipse cx="90" cy="115" rx="10.5" ry="7.8" fill="#0f2942" />
              <ellipse cx="90" cy="118.5" rx="6" ry="3.2" fill="#fb7185" opacity="0.85" />
            </g>
          ) : emotion === 'bored' ? (
            /* Ngáp nhẹ */
            <ellipse cx="90" cy="116" rx="6" ry="7" fill="#0f2942" opacity="0.8" />
          ) : (
            <path
              d="M74 112 Q90 123 106 112"
              stroke="#0f2942"
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
            />
          )}
        </svg>

        {/* Chữ zZ nhỏ trôi khi buồn ngủ */}
        {emotion === 'sleepy' && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute right-5 top-4 text-sm font-bold text-slate-700/80 ${
              animationsEnabled ? 'orb-float-z' : ''
            }`}
          >
            zZ
          </div>
        )}
      </div>
    </div>
  );
}
