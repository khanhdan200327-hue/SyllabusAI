import { useEffect, useState } from 'react';

export type CloudOrbEmotion =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'celebrating'
  | 'confused'
  | 'sleepy';

export const CLOUD_ORB_STATUS_LABELS: Record<CloudOrbEmotion, string> = {
  idle: 'Chạm mic để nói hoặc nhờ soạn',
  listening: 'Đang nghe giọng nói tiếng Việt...',
  thinking: 'Đang suy nghĩ / tra cứu Google...',
  speaking: 'Đang trả lời / đọc loa...',
  celebrating: 'Vui mừng · Đã điền xong!',
  confused: 'Bối rối · Chưa nghe rõ, bạn nói lại nhé',
  sleepy: 'Đang nghỉ ngơi...',
};

export const CLOUD_ORB_TEST_BUTTONS: Array<{
  emotion: CloudOrbEmotion;
  label: string;
}> = [
  { emotion: 'idle', label: 'Vui vẻ' },
  { emotion: 'listening', label: 'Chăm chú' },
  { emotion: 'thinking', label: 'Suy nghĩ' },
  { emotion: 'celebrating', label: 'Hào hứng' },
  { emotion: 'confused', label: 'Bối rối' },
  { emotion: 'sleepy', label: 'Buồn ngủ' },
];

interface CloudOrbFaceProps {
  emotion: CloudOrbEmotion;
  size?: number;
  animationsEnabled?: boolean;
  onClick?: () => void;
  title?: string;
}

/**
 * Quả cầu tròn mây ánh sáng chuyển sắc từ trắng kem ấm phía trên sang xanh da trời tươi phía dưới,
 * đặt khuôn mặt tối giản (mắt, lông mày, miệng) trực tiếp lên bề mặt — không vẽ tay chân.
 */
export function CloudOrbFace({
  emotion,
  size = 176,
  animationsEnabled = true,
  onClick,
  title,
}: CloudOrbFaceProps) {
  const [isBlinking, setIsBlinking] = useState(false);

  // Chớp mắt tự nhiên ngẫu nhiên mỗi 3.2–5.2 giây
  useEffect(() => {
    if (!animationsEnabled || emotion === 'sleepy' || emotion === 'celebrating') {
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
  }, [animationsEnabled, emotion]);

  const fastCloud = animationsEnabled && emotion === 'thinking';
  const slowCloud = animationsEnabled && emotion === 'sleepy';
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

  const floatClass = animationsEnabled
    ? emotion === 'sleepy'
      ? 'orb-float-sleep'
      : 'orb-float'
    : '';

  // Tọa độ đồng tử/mắt khi liếc lên lúc đang suy nghĩ
  const eyeOffsetY = emotion === 'thinking' ? -4 : emotion === 'sleepy' ? 2 : 0;
  const eyeOffsetX = emotion === 'thinking' ? 2 : 0;

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title || CLOUD_ORB_STATUS_LABELS[emotion]}
      className={`relative flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300/80 ${
        onClick ? 'cursor-pointer' : 'cursor-default'
      }`}
      style={{ width: size + 36, height: size + 36 }}
    >
      {/* Vòng sáng phập phồng bên ngoài theo trạng thái */}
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

      {emotion === 'thinking' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(125,211,252,0.34) 0%, rgba(14,165,233,0.12) 60%, rgba(0,0,0,0) 78%)',
          }}
        />
      )}

      {/* Khối cầu tròn mây ánh sáng */}
      <div
        className={`relative overflow-hidden rounded-full transition-transform duration-300 ${floatClass} ${
          onClick ? 'hover:scale-[1.03] active:scale-[0.98]' : ''
        }`}
        style={{
          width: size,
          height: size,
          background:
            'radial-gradient(circle at 50% 18%, #fffdf6 0%, #f4f7fb 28%, #bae6fd 62%, #38bdf8 86%, #0284c7 100%)',
          boxShadow:
            emotion === 'celebrating'
              ? '0 0 42px rgba(254,240,138,0.52), 0 0 68px rgba(56,189,248,0.45), inset 0 10px 26px rgba(255,255,255,0.92), inset 0 -18px 34px rgba(3,105,161,0.48)'
              : emotion === 'listening'
                ? '0 0 44px rgba(56,189,248,0.62), 0 0 72px rgba(14,165,233,0.34), inset 0 10px 24px rgba(255,255,255,0.92), inset 0 -18px 34px rgba(3,105,161,0.45)'
                : emotion === 'confused'
                  ? '0 0 28px rgba(148,163,184,0.36), inset 0 10px 22px rgba(255,255,255,0.85), inset 0 -18px 32px rgba(30,64,175,0.42)'
                  : '0 0 36px rgba(56,189,248,0.38), 0 14px 36px rgba(2,132,199,0.28), inset 0 10px 26px rgba(255,255,255,0.94), inset 0 -18px 34px rgba(3,105,161,0.46)',
        }}
      >
        {/* Lớp mây ánh sáng 1: Trắng kem ấm trên cao trôi chậm */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[22%] rounded-full blur-xl ${cloudAClass}`}
          style={{
            background:
              'radial-gradient(ellipse at 32% 24%, rgba(255,250,235,0.95) 0%, rgba(255,255,255,0.58) 32%, transparent 66%), radial-gradient(ellipse at 74% 68%, rgba(125,211,252,0.85) 0%, rgba(56,189,248,0.35) 40%, transparent 72%)',
          }}
        />

        {/* Lớp mây ánh sáng 2: Xanh da trời tươi tầng dưới */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[18%] rounded-full blur-lg ${cloudBClass}`}
          style={{
            background:
              'radial-gradient(ellipse at 65% 28%, rgba(255,248,225,0.82) 0%, rgba(224,242,254,0.38) 36%, transparent 68%), radial-gradient(ellipse at 28% 78%, rgba(14,165,233,0.72) 0%, rgba(56,189,248,0.28) 44%, transparent 72%)',
          }}
        />

        {/* Lớp mây ánh sáng 3: Đám mây sáng lấp lánh dịu */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[10%] rounded-full blur-md ${cloudCClass}`}
          style={{
            background:
              'radial-gradient(ellipse at 50% 14%, rgba(255,255,255,0.92) 0%, rgba(255,247,230,0.45) 30%, transparent 62%)',
          }}
        />

        {/* Bóng cong nhẹ tạo cảm giác khối cầu 3D */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background:
              'radial-gradient(circle at 38% 18%, rgba(255,255,255,0.52) 0%, transparent 40%), radial-gradient(circle at 50% 96%, rgba(3,105,161,0.46) 0%, transparent 50%)',
          }}
        />

        {/* Khuôn mặt tối giản đặt trực tiếp lên bề mặt quả cầu (KHÔNG có tay chân) */}
        <svg
          viewBox="0 0 180 180"
          className="relative z-10 h-full w-full select-none"
          aria-hidden="true"
        >
          {/* Má hồng dịu khi vui mừng / chào đón */}
          {(emotion === 'celebrating' || emotion === 'idle') && (
            <>
              <ellipse
                cx="50"
                cy="104"
                rx="11"
                ry="6"
                fill={emotion === 'celebrating' ? 'rgba(251,146,160,0.48)' : 'rgba(251,146,160,0.26)'}
              />
              <ellipse
                cx="130"
                cy="104"
                rx="11"
                ry="6"
                fill={emotion === 'celebrating' ? 'rgba(251,146,160,0.48)' : 'rgba(251,146,160,0.26)'}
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
          {emotion === 'confused' && (
            <g stroke="#1e3a5f" strokeWidth="3.6" strokeLinecap="round" fill="none">
              <path d="M52 72 Q64 63 75 70" />
              <path d="M105 64 Q116 62 127 72" />
            </g>
          )}
          {emotion === 'listening' && (
            <g stroke="#1e3a5f" strokeWidth="3.2" strokeLinecap="round" fill="none">
              <path d="M53 64 Q64 58 75 64" />
              <path d="M105 64 Q116 58 127 64" />
            </g>
          )}
          {emotion === 'celebrating' && (
            <g stroke="#1e3a5f" strokeWidth="3.2" strokeLinecap="round" fill="none">
              <path d="M52 66 Q64 59 75 65" />
              <path d="M105 65 Q116 59 128 66" />
            </g>
          )}
          {(emotion === 'idle' || emotion === 'speaking') && (
            <g stroke="#1e3a5f" strokeWidth="2.8" strokeLinecap="round" fill="none" opacity="0.65">
              <path d="M54 68 Q64 64 74 68" />
              <path d="M106 68 Q116 64 126 68" />
            </g>
          )}

          {/* Hai mắt */}
          {emotion === 'celebrating' ? (
            <g stroke="#0f2942" strokeWidth="4.8" strokeLinecap="round" fill="none">
              <path d="M53 88 Q64 74 75 88" />
              <path d="M105 88 Q116 74 127 88" />
            </g>
          ) : emotion === 'sleepy' ? (
            <g stroke="#0f2942" strokeWidth="4" strokeLinecap="round" fill="none">
              <path d="M53 88 Q64 95 75 88" />
              <path d="M105 88 Q116 95 127 88" />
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
                cx={64 + eyeOffsetX}
                cy={86 + eyeOffsetY}
                rx={emotion === 'listening' ? 8.5 : 7.5}
                ry={emotion === 'listening' ? 11.5 : emotion === 'thinking' ? 8.5 : 10}
                fill="#0f2942"
              />
              <circle
                cx={61.5 + eyeOffsetX}
                cy={81.5 + eyeOffsetY}
                r={emotion === 'listening' ? 3.2 : 2.6}
                fill="#ffffff"
              />
              {/* Mắt phải */}
              <ellipse
                cx={116 + eyeOffsetX}
                cy={86 + eyeOffsetY}
                rx={emotion === 'listening' ? 8.5 : 7.5}
                ry={emotion === 'listening' ? 11.5 : emotion === 'thinking' ? 8.5 : 10}
                fill="#0f2942"
              />
              <circle
                cx={113.5 + eyeOffsetX}
                cy={81.5 + eyeOffsetY}
                r={emotion === 'listening' ? 3.2 : 2.6}
                fill="#ffffff"
              />
            </g>
          )}

          {/* Miệng thay đổi theo biểu cảm */}
          {emotion === 'idle' && (
            <path
              d="M74 112 Q90 123 106 112"
              stroke="#0f2942"
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
            />
          )}

          {emotion === 'listening' && (
            <ellipse
              cx="90"
              cy="115"
              rx="6.8"
              ry="7.8"
              fill="#0f2942"
              opacity="0.88"
            />
          )}

          {emotion === 'thinking' && (
            <path
              d="M80 116 Q92 112 103 115"
              stroke="#0f2942"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
          )}

          {emotion === 'speaking' && (
            <g className={animationsEnabled ? 'orb-mouth-talk' : ''}>
              <ellipse cx="90" cy="115" rx="10.5" ry="7.8" fill="#0f2942" />
              <ellipse cx="90" cy="118.5" rx="6" ry="3.2" fill="#fb7185" opacity="0.8" />
            </g>
          )}

          {emotion === 'celebrating' && (
            <g>
              <path
                d="M70 109 Q90 133 110 109 Z"
                fill="#0f2942"
              />
              <path
                d="M78 120 Q90 126 102 120 Q96 129 90 129 Q84 129 78 120 Z"
                fill="#fb7185"
                opacity="0.85"
              />
            </g>
          )}

          {emotion === 'confused' && (
            <path
              d="M73 117 Q80 110 86 117 T98 117 T108 116"
              stroke="#0f2942"
              strokeWidth="3.8"
              strokeLinecap="round"
              fill="none"
            />
          )}

          {emotion === 'sleepy' && (
            <ellipse
              cx="90"
              cy="116"
              rx="5"
              ry="3.6"
              fill="#0f2942"
              opacity="0.78"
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
    </button>
  );
}
