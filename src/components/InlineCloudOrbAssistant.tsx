import {
  ChevronDown,
  ChevronUp,
  CornerDownLeft,
  ExternalLink,
  Globe,
  Languages,
  LayoutGrid,
  Loader2,
  Mic,
  MicOff,
  Play,
  Send,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  CLOUD_ORB_STATUS_LABELS,
  CloudOrbFace,
  type CloudOrbEmotion,
} from './CloudOrbFace.tsx';
import { extractFriendlyError } from '../lib/format.ts';
import {
  consultAssistantWithAI,
  sendDraftAssistantMessage,
  synthesizeDraftAssistantSpeech,
  type ConsultCollectedFacts,
  type ConsultTemplateCandidate,
  type DraftAssistantAutoFill,
  type DraftAssistantLanguageCode,
  type DraftAssistantSourceLink,
  type SupportChatMessagePayload,
} from '../services/apiClient.ts';

interface SpeechRecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function parseVietnameseCycleCommand(text: string): { oldCycle?: string; newCycle?: string } {
  const lower = text.toLowerCase();
  const match = lower.match(
    /(?:đổi|thay|chuyển|cập nhật)\s*(?:năm|chu kỳ)?\s*(?:cũ)?\s*(20\d{2})\s*(?:sang|thành|lên|->|→)\s*(?:năm|chu kỳ)?\s*(?:mới)?\s*(20\d{2})/i
  );
  if (match) {
    return { oldCycle: match[1], newCycle: match[2] };
  }
  return {};
}

function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function getCleanNewTabUrl(): string {
  if (typeof window === 'undefined') return '/#/kham-pha';
  return `${window.location.origin}${window.location.pathname.replace(/\/+$/, '')}/#/kham-pha`;
}

const EXACT_GREETING_PHRASES = new Set([
  'hello',
  'hi',
  'hey',
  'good morning',
  'good afternoon',
  'good evening',
  'alo',
  'a lo',
  'a lô',
  'xin chào',
  'xin chao',
  'chào',
  'chao',
  'chào bạn',
  'chao ban',
  'chào trợ lý',
  'chao tro ly',
  'bonjour',
  'salut',
  'coucou',
  'bonsoir',
  'merci',
  'こんにちは',
  'こんばんは',
  'おはようございます',
  'おはよう',
  'ありがとう',
  'ありがとうございます',
  '안녕하세요',
  '안녕',
  '안녕하십니까',
  '감사합니다',
  '고마워요',
  '你好',
  '您好',
  '早上好',
  '晚上好',
  '谢谢',
  'test',
  'test mic',
  'thử mic',
  'thử micro',
  'ok',
  'oke',
  'okay',
  'cảm ơn',
  'cam on',
  'thanks',
  'thank you',
]);

const EDIT_ACTION_REGEX =
  /\d|(?:đổi|thay|sửa|tìm|tra cứu|soạn|viết|tạo|chèn|bổ sung|cập nhật|xóa|xoá|năm|quý|kpi|ngân sách|chủ trì|mục tiêu|đề cương|kế hoạch|outline|luôn|giúp|lưu|chạy)/i;

function detectAutoRunCommand(text: string): boolean {
  return /(?:cập nhật luôn|chạy cập nhật|chạy luôn|lưu giúp|lưu ngay|thực hiện cập nhật)/i.test(
    text
  );
}

function isShortGreetingOrTest(text: string): boolean {
  const cleaned = text
    .toLowerCase()
    .replace(/[.,!?;:"'()[\]{}…！？。、]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return false;
  if (EXACT_GREETING_PHRASES.has(cleaned)) return true;
  const words = cleaned.split(' ').filter(Boolean);
  if (words.length <= 2 && !EDIT_ACTION_REGEX.test(cleaned)) {
    return /^(?:hello+|hi+|hey+|alo+|chào|chao|xin|bonjour|salut|merci|test|ok+|cảm ơn|こんにちは|おはよう|ありがとう|안녕|감사|你好|您好|谢谢)/i.test(
      cleaned
    );
  }
  return false;
}

type MicErrorKind = '' | 'denied' | 'iframe' | 'no-device' | 'unsupported' | 'other';
type OrbMood =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'happy'
  | 'confused'
  | 'sleepy'
  | 'curious'
  | 'tickled'
  | 'fainted'
  | 'dizzy'
  | 'panic'
  | 'excited'
  | 'bored'
  | 'shy';

export interface AutoFillReplacement {
  oldValue: string;
  newValue: string;
  scope?: 'all' | 'selected';
}

export interface AutoFillApplyPayload {
  insertText?: string;
  oldCycle?: string;
  newCycle?: string;
  suggestedTitle?: string;
  sections?: Record<string, string>;
  replacements?: AutoFillReplacement[];
  fieldUpdates?: Array<{ oldValue: string; newValue: string; scope?: 'all' | 'selected' }>;
  autoRunUpdate?: boolean;
  fromVoice: boolean;
  spokenTranscript: string;
}

export interface ConsultationSyncPayload {
  prompt: string;
  reply: string;
  bullets: string[];
  suggestedTemplateIds: string[];
  suggestedDomain: string;
  isHealthQuery: boolean;
  collectedFacts?: ConsultCollectedFacts;
  language: DraftAssistantLanguageCode;
}

export interface InlineCloudOrbAssistantProps {
  title?: string;
  modeLabel: string;
  contextSummary: string;
  selectedModel?: string;
  isOpen: boolean;
  onToggleOpen: () => void;
  hasDataHint?: boolean;
  hasOpenDocument?: boolean;
  onRequestCreateDocument?: (sourcePrompt: string, fromVoice: boolean) => void;
  externalDraftPrompt?: { id: number; text: string } | null;
  catalogCandidatesProvider?: (prompt: string) => {
    suggestedDomain: string;
    candidates: ConsultTemplateCandidate[];
  };
  resolveTemplateMeta?: (id: string) => {
    id: string;
    code: string;
    title: string;
    domain: string;
  } | undefined;
  onConsultationResult?: (payload: ConsultationSyncPayload) => void;
  onAiAutoDraft?: (templateId?: string, prompt?: string) => void;
  onOpenManualPicker?: (suggestedDomain?: string, prompt?: string) => void;
  onAutoFill: (payload: AutoFillApplyPayload) => void;
  canUndo?: boolean;
  onUndo?: () => void;
}

interface AssistantChatEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  fromVoice?: boolean;
  ttsText?: string;
  cacheKey?: string;
  sources?: DraftAssistantSourceLink[];
  ttsErrorDetail?: string;
  ttsStatus?: string;
  consultation?: ConsultationSyncPayload;
}

const MOTION_STORAGE_KEY = 'docuflow_mascot_motion_v1';
const SPEAKER_STORAGE_KEY = 'docuflow_orb_speaker_v1';

interface QuickReplyBundle {
  greetingVoice: string;
  greetingText: string;
  directFill: string;
  slowFallback: string;
  civilRefusal: string;
}

const QUICK_REPLIES_BY_LANG: Record<DraftAssistantLanguageCode, QuickReplyBundle> = {
  'vi-VN': {
    greetingVoice:
      'Xin chào! Mình nghe rõ rồi — mình đã chép câu vừa nói vào ô nội dung nguồn để bạn kiểm tra hoặc nói tiếp nhé.',
    greetingText:
      'Xin chào! Mình đã sẵn sàng hỗ trợ bạn soạn đề cương, cập nhật năm/chu kỳ hoặc tra cứu thông tin.',
    directFill: 'Đã chèn trực tiếp nội dung của bạn vào ô văn bản nguồn.',
    slowFallback:
      'Trợ lý AI phản hồi chậm hoặc tạm thời lỗi. Vui lòng thử bấm gửi lại sau ít giây nhé.',
    civilRefusal:
      'Mình không hỗ trợ tạo giấy tờ tùy thân hoặc hộ tịch nhà nước (như CCCD, hộ chiếu, giấy đăng ký kết hôn, khai sinh). Bạn có thể chuyển sang mẫu thiệp hoặc giấy kỷ niệm cá nhân nhé.',
  },
  'en-US': {
    greetingVoice:
      "Hello! I heard you clearly — I've placed what you said into the source text box so you can review or continue.",
    greetingText:
      "Hello! I'm ready to help you draft outlines, update cycles/years, or look up information.",
    directFill: 'Your text has been inserted directly into the source content box.',
    slowFallback:
      'The AI assistant timed out or encountered an error. Please try sending your request again in a moment.',
    civilRefusal:
      'I cannot generate government IDs or civil registry documents (such as ID cards, passports, marriage or birth certificates). Please switch to a personal card or commemorative certificate template instead.',
  },
  'en-GB': {
    greetingVoice:
      "Hello! I heard you clearly — I've placed what you said into the source text box so you can review or continue.",
    greetingText:
      "Hello! I'm ready to help you draft outlines, update cycles/years, or look up information.",
    directFill: 'Your text has been inserted directly into the source content box.',
    slowFallback:
      'The AI assistant timed out or encountered an error. Please try sending your request again in a moment.',
    civilRefusal:
      'I cannot generate government IDs or civil registry documents (such as ID cards, passports, marriage or birth certificates). Please switch to a personal card or commemorative certificate template instead.',
  },
  'ja-JP': {
    greetingVoice:
      'こんにちは！音声を確認しました。ソース入力欄にそのまま反映していますので、ご確認ください。',
    greetingText:
      'こんにちは！文書の作成、年度や周期の更新、情報調査をお手伝いできます。',
    directFill: '入力内容をソーステキスト欄に直接反映しました。',
    slowFallback:
      'AIの応答がタイムアウトまたはエラーになりました。少し待ってから再度お試しください。',
    civilRefusal:
      '公的な本人確認書類や戸籍書類（IDカード、パスポート、婚姻届、出生証明書など）は作成できません。個人用のメッセージカードや記念証書テンプレートをご利用ください。',
  },
  'ko-KR': {
    greetingVoice:
      '안녕하세요! 말씀을 잘 들었습니다. 원본 입력란에 바로 넣어 두었으니 확인해 주세요.',
    greetingText:
      '안녕하세요! 문서 작성, 연도/주기 업데이트, 정보 검색을 도와드릴 준비가 되었습니다.',
    directFill: '입력하신 내용을 원본 텍스트 상자에 바로 삽입했습니다.',
    slowFallback:
      'AI 응답 시간이 초과되었거나 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
    civilRefusal:
      '신분증, 여권, 혼인신고서, 출생증명서 등 공적 신분·호적 문서는 생성할 수 없습니다. 개인용 카드나 기념 증서 템플릿으로 전환해 주세요.',
  },
  'zh-CN': {
    greetingVoice: '你好！我已经听清了，已将你刚才说的话填入源文本框，方便你核对或继续。',
    greetingText: '你好！我已准备好协助你起草文档、更新年份周期或检索资料。',
    directFill: '已将您的内容直接插入到源文本框中。',
    slowFallback: 'AI 响应超时或暂时出错，请稍后重试。',
    civilRefusal:
      '不支持生成政府身份证件或户籍证明（如身份证、护照、结婚证、出生证明）。建议改用个人贺卡或纪念证书模板。',
  },
  'fr-FR': {
    greetingVoice:
      "Bonjour ! Je vous ai bien entendu — j'ai inséré votre texte dans la zone source pour que vous puissiez vérifier.",
    greetingText:
      'Bonjour ! Je suis prêt à vous aider à rédiger, mettre à jour les cycles ou rechercher des informations.',
    directFill: 'Votre texte a été inséré directement dans la zone de contenu source.',
    slowFallback:
      "L'assistant IA a expiré ou rencontré une erreur. Veuillez réessayer dans un instant.",
    civilRefusal:
      "Je ne peux pas créer de pièces d'identité ni d'actes d'état civil (carte d'identité, passeport, acte de mariage ou de naissance). Vous pouvez utiliser un modèle de carte ou de certificat souvenir personnel.",
  },
};

interface SpeechLanguageOption {
  code: DraftAssistantLanguageCode;
  label: string;
  voiceMissingName: string;
  greetingVoice: string;
  greetingText: string;
}

const SPEECH_LANGUAGE_OPTIONS: SpeechLanguageOption[] = [
  {
    code: 'vi-VN',
    label: 'Tiếng Việt (vi-VN)',
    voiceMissingName: 'tiếng Việt',
    ...QUICK_REPLIES_BY_LANG['vi-VN'],
  },
  {
    code: 'en-US',
    label: 'English - US (en-US)',
    voiceMissingName: 'tiếng Anh (Mỹ)',
    ...QUICK_REPLIES_BY_LANG['en-US'],
  },
  {
    code: 'en-GB',
    label: 'English - UK (en-GB)',
    voiceMissingName: 'tiếng Anh (Anh)',
    ...QUICK_REPLIES_BY_LANG['en-GB'],
  },
  {
    code: 'ja-JP',
    label: '日本語 - Tiếng Nhật (ja-JP)',
    voiceMissingName: 'tiếng Nhật',
    ...QUICK_REPLIES_BY_LANG['ja-JP'],
  },
  {
    code: 'ko-KR',
    label: '한국어 - Tiếng Hàn (ko-KR)',
    voiceMissingName: 'tiếng Hàn',
    ...QUICK_REPLIES_BY_LANG['ko-KR'],
  },
  {
    code: 'zh-CN',
    label: '中文 - Tiếng Trung (zh-CN)',
    voiceMissingName: 'tiếng Trung',
    ...QUICK_REPLIES_BY_LANG['zh-CN'],
  },
  {
    code: 'fr-FR',
    label: 'Français - Tiếng Pháp (fr-FR)',
    voiceMissingName: 'tiếng Pháp',
    ...QUICK_REPLIES_BY_LANG['fr-FR'],
  },
];

function getSpeechLangOption(code: string | null | undefined): SpeechLanguageOption {
  return (
    SPEECH_LANGUAGE_OPTIONS.find((opt) => opt.code === code) ?? SPEECH_LANGUAGE_OPTIONS[0]
  );
}

function getQuickReplies(code: DraftAssistantLanguageCode): QuickReplyBundle {
  return QUICK_REPLIES_BY_LANG[code] ?? QUICK_REPLIES_BY_LANG['vi-VN'];
}

function isCivilOrIdentityDocRequest(rawText: string): boolean {
  const normalized = (rawText || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
  const blockedPatterns = [
    /\bcccd\b/,
    /\bcmnd\b/,
    /can cuoc cong dan/,
    /chung minh nhan dan/,
    /ho chieu/,
    /passport/,
    /giay phep lai xe/,
    /bang lai xe/,
    /driver'?s? licen[cs]e/,
    /giay khai sinh/,
    /birth certificate/,
    /giay\s+(?:dang ky\s+|chung nhan\s+)?ket hon/,
    /dang ky ket hon/,
    /marriage certificate/,
    /giay chung tu/,
    /death certificate/,
    /so ho khau/,
    /so do\b/,
    /giay chung nhan quyen su dung dat/,
    /quoc huy/,
    /national id\b/,
    /identity card/,
    /id card\b/,
    /acte de mariage/,
    /acte de naissance/,
    /carte d'identite/,
    /passeport/,
    /婚姻/,
    /出生证/,
    /身份证/,
    /护照/,
    /婚姻届/,
    /出生証明/,
    /パスポート/,
    /혼인신고서/,
    /출생증명서/,
    /주민등록증/,
    /여권/,
  ];
  return blockedPatterns.some((regex) => regex.test(normalized));
}

/**
 * Bỏ ký tự Markdown (#, *, `, "- ") và cắt gọn tối đa 120 ký tự đầu cho Gemini TTS.
 */
function buildTtsText(rawText: string, maxLen = 120): string {
  const cleaned = rawText
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/(^|\n)\s*-\s+/g, '$1')
    .replace(/[#*`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;

  const slice = cleaned.slice(0, maxLen);
  const sentenceEndMatch = slice.match(/^[\s\S]*[.!?。！？…](?=\s|$)/);
  if (sentenceEndMatch && sentenceEndMatch[0].trim().length >= 20) {
    return sentenceEndMatch[0].trim();
  }
  const lastCommaOrSpace = Math.max(slice.lastIndexOf(','), slice.lastIndexOf(' '));
  if (lastCommaOrSpace >= 24) {
    return slice.slice(0, lastCommaOrSpace).trim();
  }
  return slice.trim();
}

/**
 * Giải mã base64 PCM 16-bit signed little-endian mono 24000Hz và ghép đúng 44-byte RIFF/WAVE header.
 */
function buildWavObjectUrlFromBase64(audioBase64: string, sampleRate = 24000): string {
  const binary = window.atob(audioBase64);
  const pcmBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    pcmBytes[i] = binary.charCodeAt(i);
  }

  const alreadyHasRiff =
    pcmBytes.length >= 12 &&
    pcmBytes[0] === 0x52 &&
    pcmBytes[1] === 0x49 &&
    pcmBytes[2] === 0x46 &&
    pcmBytes[3] === 0x46;

  if (alreadyHasRiff) {
    const existingBlob = new Blob([pcmBytes], { type: 'audio/wav' });
    return URL.createObjectURL(existingBlob);
  }

  const numChannels = 1;
  const bitsPerSample = 16;
  const effectiveSampleRate = sampleRate || 24000;
  const blockAlign = (numChannels * bitsPerSample) / 8; // 2
  const byteRate = effectiveSampleRate * blockAlign; // 48000 khi 24000Hz
  const subchunk2Size = pcmBytes.length;

  const wavBuffer = new ArrayBuffer(44 + subchunk2Size);
  const view = new DataView(wavBuffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + subchunk2Size, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM Subchunk1Size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, numChannels, true); // NumChannels = 1
  view.setUint32(24, effectiveSampleRate, true); // SampleRate = 24000
  view.setUint32(28, byteRate, true); // ByteRate = 48000
  view.setUint16(32, blockAlign, true); // BlockAlign = 2
  view.setUint16(34, bitsPerSample, true); // BitsPerSample = 16
  writeAscii(36, 'data');
  view.setUint32(40, subchunk2Size, true); // Subchunk2Size = pcmBytes.length

  new Uint8Array(wavBuffer, 44).set(pcmBytes);
  const blob = new Blob([wavBuffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

function findPrefixSpeechVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: DraftAssistantLanguageCode
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const normalizedTarget = targetLang.replace(/_/g, '-').toLowerCase();
  const exact = voices.find(
    (v) => v.lang.replace(/_/g, '-').toLowerCase() === normalizedTarget
  );
  if (exact) return exact;
  const prefix = targetLang.slice(0, 2).toLowerCase();
  return (
    voices.find((v) => v.lang.replace(/_/g, '-').toLowerCase().startsWith(prefix)) ?? null
  );
}

function formatErrorDetail(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err || 'Lỗi không xác định');
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

export function InlineCloudOrbAssistant({
  title = 'Trợ lý AI giọng nói & soạn thảo',
  modeLabel,
  contextSummary,
  selectedModel,
  isOpen,
  onToggleOpen,
  hasOpenDocument = false,
  onRequestCreateDocument,
  externalDraftPrompt,
  catalogCandidatesProvider,
  resolveTemplateMeta,
  onConsultationResult,
  onAiAutoDraft,
  onOpenManualPicker,
  onAutoFill,
  canUndo = false,
  onUndo,
}: InlineCloudOrbAssistantProps) {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const lastPrefillIdRef = useRef<number | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!externalDraftPrompt) return;
    if (lastPrefillIdRef.current === externalDraftPrompt.id) return;
    lastPrefillIdRef.current = externalDraftPrompt.id;
    setInput(externalDraftPrompt.text);
    setTimeout(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        try {
          el.setSelectionRange(len, len);
        } catch {
          // ignore
        }
      }
    }, 60);
  }, [externalDraftPrompt]);
  const [isPreparingAudio, setIsPreparingAudio] = useState(false);
  const [useSearchGrounding, setUseSearchGrounding] = useState(false);
  const [isSpeakerEnabled, setIsSpeakerEnabled] = useState<boolean>(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isRequestingMic, setIsRequestingMic] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [messages, setMessages] = useState<AssistantChatEntry[]>([]);
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, sending]);
  const [errorMsg, setErrorMsg] = useState('');
  const [micErrorKind, setMicErrorKind] = useState<MicErrorKind>('');
  const [autoFillBanner, setAutoFillBanner] = useState(false);
  const [autoFillBannerLabel, setAutoFillBannerLabel] = useState(
    'Đã tự động điền nội dung vừa nói'
  );
  const [manualEmotion, setManualEmotion] = useState<CloudOrbEmotion | null>(null);
  const [orbMood, setOrbMood] = useState<OrbMood>('idle');
  const [history, setHistory] = useState<SupportChatMessagePayload[]>([]);
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);

  const [selectedLang, setSelectedLang] = useState<DraftAssistantLanguageCode>('vi-VN');
  const [idleSeconds, setIdleSeconds] = useState(0);
  const lastActionRef = useRef(Date.now());
  const [pokeBubble, setPokeBubble] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isFainted, setIsFainted] = useState(false);
  const [isBouncing, setIsBouncing] = useState(false);
  const [isWakingUp, setIsWakingUp] = useState(false);
  const [dragMood, setDragMood] = useState<CloudOrbEmotion | null>(null);
  const [tiltDeg, setTiltDeg] = useState(0);
  const [pupilOffset, setPupilOffset] = useState({ x: 0, y: 0 });
  const [showSpinStars, setShowSpinStars] = useState(false);

  const faintedTimerRef = useRef<number | null>(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const orbCenterRef = useRef({ x: 0, y: 0 });
  const lastAngleRef = useRef(0);
  const totalAngleRef = useRef(0);
  const peakHeightRef = useRef(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const inactive = Math.floor((Date.now() - lastActionRef.current) / 1000);
      setIdleSeconds(inactive);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const bumpActivity = () => {
    lastActionRef.current = Date.now();
    setIdleSeconds(0);
    if (pokeBubble && !isFainted) setPokeBubble(null);
  };

  const triggerFaint = () => {
    setIsDragging(false);
    setIsBouncing(true);
    setDragOffset({ x: 0, y: 0 });
    setTiltDeg(0);
    setPupilOffset({ x: 0, y: 0 });
    setShowSpinStars(false);

    window.setTimeout(() => {
      setIsBouncing(false);
      setIsFainted(true);
      setDragMood(null);
      setPokeBubble('Á... xỉu rồi, quay nhẹ tay thôi!');

      if (faintedTimerRef.current !== null) {
        window.clearTimeout(faintedTimerRef.current);
      }
      faintedTimerRef.current = window.setTimeout(() => {
        wakeUpFromFaint();
      }, 4000);
    }, 320);
  };

  const wakeUpFromFaint = () => {
    if (faintedTimerRef.current !== null) {
      window.clearTimeout(faintedTimerRef.current);
      faintedTimerRef.current = null;
    }
    setIsFainted(false);
    setIsWakingUp(true);
    setPokeBubble('Oa... tỉnh dậy rồi nè!');
    setDragMood(null);
    setOrbMood('curious');
    window.setTimeout(() => {
      setIsWakingUp(false);
      setOrbMood('happy');
      window.setTimeout(() => {
        setOrbMood('idle');
        setPokeBubble(null);
      }, 1500);
    }, 600);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    bumpActivity();
    if (isFainted) {
      wakeUpFromFaint();
      return;
    }
    const target = e.currentTarget as HTMLElement;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const rect = target.getBoundingClientRect();
    orbCenterRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    const startAngle =
      Math.atan2(e.clientY - orbCenterRef.current.y, e.clientX - orbCenterRef.current.x) *
      (180 / Math.PI);
    lastAngleRef.current = startAngle;
    totalAngleRef.current = 0;
    peakHeightRef.current = 0;
    setIsDragging(true);
    setIsBouncing(false);
    setShowSpinStars(false);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || isFainted) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    peakHeightRef.current = Math.max(peakHeightRef.current, -dy);

    const curAngle =
      Math.atan2(e.clientY - orbCenterRef.current.y, e.clientX - orbCenterRef.current.x) *
      (180 / Math.PI);
    let diff = curAngle - lastAngleRef.current;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    totalAngleRef.current += diff;
    lastAngleRef.current = curAngle;

    const absAngle = Math.abs(totalAngleRef.current);
    const cappedX = Math.max(-100, Math.min(100, dx));
    const cappedY = Math.max(-120, Math.min(30, dy));
    setDragOffset({ x: cappedX, y: cappedY });

    const calculatedTilt = Math.max(
      -35,
      Math.min(35, dx * 0.25 + (totalAngleRef.current % 360) * 0.08)
    );
    setTiltDeg(calculatedTilt);

    const px = Math.max(-6, Math.min(6, (e.clientX - orbCenterRef.current.x) / 16));
    const py = Math.max(-6, Math.min(6, (e.clientY - orbCenterRef.current.y) / 16));
    setPupilOffset({ x: px, y: py });

    if (absAngle >= 120) {
      setShowSpinStars(true);
    }

    if (absAngle >= 300) {
      setDragMood('dizzy');
    } else if (-dy >= 40) {
      setDragMood('panic');
    } else {
      setDragMood('curious');
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setIsDragging(false);
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    const absAngle = Math.abs(totalAngleRef.current);
    const peakHeight = peakHeightRef.current;

    if (peakHeight >= 60 || absAngle >= 300) {
      triggerFaint();
      return;
    }

    setDragOffset({ x: 0, y: 0 });
    setTiltDeg(0);
    setPupilOffset({ x: 0, y: 0 });
    setShowSpinStars(false);
    setDragMood(null);
    triggerHappyThenIdle();
  };

  const handleOrbClick = () => {
    bumpActivity();
    if (isFainted) {
      wakeUpFromFaint();
      return;
    }
    setOrbMood('tickled');
    const ticklePhrasesByLang: Record<DraftAssistantLanguageCode, string> = {
      'vi-VN': 'Hi hi... nhột quá!',
      'en-US': 'Hehe... that tickles!',
      'en-GB': 'Hehe... that tickles!',
      'ja-JP': 'くすぐったいよ〜！',
      'ko-KR': '간지러워요~!',
      'zh-CN': '哈哈... 好痒呀！',
      'fr-FR': 'Hi hi... ça chatouille !',
    };
    setPokeBubble(ticklePhrasesByLang[selectedLang] || 'Hi hi... nhột quá!');
    window.setTimeout(() => {
      setOrbMood('happy');
      window.setTimeout(() => {
        setOrbMood('idle');
        setPokeBubble(null);
      }, 1200);
    }, 1500);
  };

  const [animationsEnabled, setAnimationsEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(MOTION_STORAGE_KEY);
      if (saved === '0') return false;
      if (saved === '1') return true;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return false;
      }
    } catch {
      // ignore
    }
    return true;
  });

  // Quản lý vòng đời 1 lượt hỏi theo yêu cầu
  const activeTurnIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const clientAudioCacheRef = useRef<Map<string, string>>(new Map());

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const happyTimerRef = useRef<number | null>(null);
  const finalTranscriptRef = useRef('');
  const interimTranscriptRef = useRef('');
  const didProcessVoiceRef = useRef(false);

  const activeLangOption = getSpeechLangOption(selectedLang);

  const clearHappyTimer = () => {
    if (happyTimerRef.current !== null) {
      window.clearTimeout(happyTimerRef.current);
      happyTimerRef.current = null;
    }
  };

  const triggerHappyThenIdle = () => {
    clearHappyTimer();
    setOrbMood('happy');
    happyTimerRef.current = window.setTimeout(() => {
      happyTimerRef.current = null;
      setOrbMood((prev) => (prev === 'happy' ? 'idle' : prev));
    }, 1500);
  };

  const unlockAudioContext = () => {
    if (typeof window === 'undefined') return;
    try {
      const w = window as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const Ctor = w.AudioContext || w.webkitAudioContext;
      if (Ctor) {
        if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
          audioContextRef.current = new Ctor();
        }
        if (audioContextRef.current.state === 'suspended') {
          void audioContextRef.current.resume().catch(() => {});
        }
      }
    } catch {
      // ignore
    }
    try {
      if ('speechSynthesis' in window) {
        const loaded = window.speechSynthesis.getVoices();
        if (loaded.length > 0) voicesRef.current = loaded;
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      }
    } catch {
      // ignore
    }
  };

  // Mở khóa AudioContext & SpeechSynthesis ngay lần click/nhấn phím đầu tiên trên trang
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleFirstInteraction = () => {
      unlockAudioContext();
    };
    window.addEventListener('pointerdown', handleFirstInteraction, { capture: true, once: true });
    window.addEventListener('click', handleFirstInteraction, { capture: true, once: true });
    window.addEventListener('keydown', handleFirstInteraction, { capture: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction, { capture: true });
      window.removeEventListener('click', handleFirstInteraction, { capture: true });
      window.removeEventListener('keydown', handleFirstInteraction, { capture: true });
    };
  }, []);

  const cancelActiveSpeech = () => {
    activeTurnIdRef.current += 1;
    clearHappyTimer();
    if (abortRef.current) {
      try {
        abortRef.current.abort();
      } catch {
        // ignore
      }
      abortRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.onplay = null;
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioRef.current = null;
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
    setIsSpeaking(false);
    setIsPreparingAudio(false);
    setPlayingMessageId(null);
    setOrbMood((prev) => (prev === 'speaking' || prev === 'thinking' ? 'idle' : prev));
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(MOTION_STORAGE_KEY, animationsEnabled ? '1' : '0');
    } catch {
      // ignore
    }
  }, [animationsEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SPEAKER_STORAGE_KEY, isSpeakerEnabled ? '1' : '0');
    } catch {
      // ignore
    }
  }, [isSpeakerEnabled]);

  // Chỉ tải danh sách giọng đọc của speechSynthesis — tuyệt đối không gọi getUserMedia trong useEffect
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      try {
        const loaded = synth.getVoices();
        if (loaded.length > 0) {
          voicesRef.current = loaded;
        }
      } catch {
        // ignore
      }
    };
    loadVoices();
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', loadVoices);
      return () => {
        synth.removeEventListener('voiceschanged', loadVoices);
      };
    }
    const prevHandler = synth.onvoiceschanged;
    synth.onvoiceschanged = loadVoices;
    return () => {
      synth.onvoiceschanged = prevHandler;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopListening(false);
      cancelActiveSpeech();
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      stopListening(false);
      cancelActiveSpeech();
      clientAudioCacheRef.current.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
      clientAudioCacheRef.current.clear();
      if (audioContextRef.current) {
        void audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
    };
  }, []);

  const mappedOrbEmotion: CloudOrbEmotion = manualEmotion
    ? manualEmotion
    : isFainted
      ? 'fainted'
      : isDragging
        ? dragMood || 'curious'
        : isWakingUp
          ? 'curious'
          : isListening
            ? 'listening'
            : sending || isPreparingAudio
              ? 'thinking'
              : isSpeaking
                ? 'speaking'
                : errorMsg
                  ? 'confused'
                  : idleSeconds >= 90
                    ? 'sleepy'
                    : idleSeconds >= 35
                      ? 'bored'
                      : orbMood === 'tickled'
                        ? 'tickled'
                        : orbMood === 'happy'
                          ? 'happy'
                          : 'idle';

  const statusText = sending
    ? useSearchGrounding
      ? 'Đang tra cứu Google & biên tập...'
      : 'Đang biên tập và điền nội dung...'
    : isPreparingAudio
      ? 'Đang chuẩn bị giọng đọc...'
      : mappedOrbEmotion === 'celebrating'
        ? 'Hoàn tất!'
        : CLOUD_ORB_STATUS_LABELS[mappedOrbEmotion];

  const appendMessageOnce = (entry: AssistantChatEntry) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === entry.id)) return prev;
      return [...prev.slice(-11), entry];
    });
  };

  const trySpeechSynthesisFallback = (
    turnId: number,
    entry: AssistantChatEntry,
    ttsText: string,
    lang: DraftAssistantLanguageCode,
    errMessage?: string
  ): boolean => {
    appendMessageOnce(entry);
    const initialStatus = errMessage ? `TTS lỗi: ${errMessage}` : 'TTS: Chuẩn bị browser voice...';
    setMessages((prev) =>
      prev.map((m) =>
        m.id === entry.id
          ? { ...m, ttsErrorDetail: errMessage, ttsStatus: m.ttsStatus || initialStatus }
          : m
      )
    );

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === entry.id
            ? { ...m, ttsStatus: 'TTS lỗi: Trình duyệt không hỗ trợ Web Speech API' }
            : m
        )
      );
      return false;
    }
    try {
      const synth = window.speechSynthesis;
      synth.cancel();

      window.setTimeout(() => {
        if (turnId !== activeTurnIdRef.current) return;
        try {
          const shortLang = lang.slice(0, 2).toLowerCase();
          const loaded = synth.getVoices();
          const voices = loaded.length > 0 ? loaded : voicesRef.current;
          if (loaded.length > 0) voicesRef.current = loaded;

          const matchedVoice =
            voices.find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(shortLang)) ||
            voices.find((v) => v.lang.toLowerCase().includes(shortLang));

          const utter = new SpeechSynthesisUtterance(ttsText);
          utter.lang = lang;
          if (matchedVoice) {
            utter.voice = matchedVoice;
          }
          utter.rate = 1.0;

          let started = false;
          const startWatchdog = window.setTimeout(() => {
            if (!started && turnId === activeTurnIdRef.current) {
              setIsPreparingAudio(false);
              setIsSpeaking(false);
              setPlayingMessageId(null);
              triggerHappyThenIdle();
            }
          }, 2500);

          utter.onstart = () => {
            started = true;
            window.clearTimeout(startWatchdog);
            if (turnId !== activeTurnIdRef.current) return;
            setIsPreparingAudio(false);
            setIsSpeaking(true);
            setPlayingMessageId(entry.id);
            setOrbMood('speaking');
            setMessages((prev) =>
              prev.map((m) => (m.id === entry.id ? { ...m, ttsStatus: 'TTS: OK (browser)' } : m))
            );
          };
          utter.onend = () => {
            window.clearTimeout(startWatchdog);
            if (turnId !== activeTurnIdRef.current) return;
            setIsPreparingAudio(false);
            setIsSpeaking(false);
            setPlayingMessageId(null);
            triggerHappyThenIdle();
          };
          utter.onerror = (e) => {
            window.clearTimeout(startWatchdog);
            if (turnId !== activeTurnIdRef.current) return;
            setIsPreparingAudio(false);
            setIsSpeaking(false);
            setPlayingMessageId(null);
            setOrbMood('idle');
            setMessages((prev) =>
              prev.map((m) =>
                m.id === entry.id
                  ? {
                      ...m,
                      ttsStatus: `TTS lỗi: ${errMessage ? `${errMessage} / ` : ''}browser speech (${e.error})`,
                    }
                  : m
              )
            );
          };

          synth.speak(utter);
        } catch (innerErr) {
          const msg = innerErr instanceof Error ? innerErr.message : String(innerErr);
          setIsPreparingAudio(false);
          setIsSpeaking(false);
          setPlayingMessageId(null);
          setOrbMood('idle');
          setMessages((prev) =>
            prev.map((m) => (m.id === entry.id ? { ...m, ttsStatus: `TTS lỗi: ${msg}` } : m))
          );
        }
      }, 60);
      return true;
    } catch (synthErr) {
      const msg = synthErr instanceof Error ? synthErr.message : String(synthErr);
      setMessages((prev) =>
        prev.map((m) => (m.id === entry.id ? { ...m, ttsStatus: `TTS lỗi: ${msg}` } : m))
      );
      return false;
    }
  };

  const speakReply = async (
    text: string,
    lang: DraftAssistantLanguageCode,
    opts: {
      turnId: number;
      entry: AssistantChatEntry;
      signal: AbortSignal;
    }
  ) => {
    const { turnId, entry, signal } = opts;
    const ttsText = buildTtsText(text, 120);
    const cacheKey = `${lang}::${ttsText}`;
    const preparedEntry: AssistantChatEntry = { ...entry, ttsText, cacheKey };

    // Luôn hiển thị câu trả lời dạng chữ ngay lập tức và giữ nút "Nghe lại" cạnh mỗi tin nhắn AI
    appendMessageOnce(preparedEntry);

    if (!isSpeakerEnabled) {
      triggerHappyThenIdle();
      return;
    }

    let objectUrl = clientAudioCacheRef.current.get(cacheKey);
    if (!objectUrl) {
      setIsPreparingAudio(true);
      setOrbMood('thinking');
      try {
        const blob = await synthesizeDraftAssistantSpeech(
          { text: ttsText, language: lang },
          10000,
          signal
        );
        if (turnId !== activeTurnIdRef.current) return;
        objectUrl = URL.createObjectURL(blob);
        clientAudioCacheRef.current.set(cacheKey, objectUrl);
      } catch (err) {
        if (turnId !== activeTurnIdRef.current || isAbortError(err)) return;
        const errDetail = err instanceof Error ? err.message : String(err);
        const startedFallback = trySpeechSynthesisFallback(
          turnId,
          preparedEntry,
          ttsText,
          lang,
          errDetail
        );
        if (!startedFallback) {
          setIsPreparingAudio(false);
          setIsSpeaking(false);
          setPlayingMessageId(null);
          triggerHappyThenIdle();
        }
        return;
      }
    }

    if (turnId !== activeTurnIdRef.current) return;

    setIsPreparingAudio(false);
    const audio = new Audio(objectUrl);
    audio.preload = 'auto';
    audioRef.current = audio;

    audio.onplay = () => {
      if (turnId !== activeTurnIdRef.current) return;
      setIsPreparingAudio(false);
      setIsSpeaking(true);
      setPlayingMessageId(preparedEntry.id);
      setOrbMood('speaking');
      setMessages((prev) =>
        prev.map((m) =>
          m.id === preparedEntry.id ? { ...m, ttsStatus: 'TTS: OK (server)' } : m
        )
      );
    };
    audio.onended = () => {
      if (turnId !== activeTurnIdRef.current) return;
      if (audioRef.current === audio) audioRef.current = null;
      setIsSpeaking(false);
      setPlayingMessageId(null);
      triggerHappyThenIdle();
    };
    audio.onerror = () => {
      if (turnId !== activeTurnIdRef.current) return;
      if (audioRef.current === audio) audioRef.current = null;
      const startedFallback = trySpeechSynthesisFallback(
        turnId,
        preparedEntry,
        ttsText,
        lang,
        'Audio playback error'
      );
      if (!startedFallback) {
        setIsPreparingAudio(false);
        setIsSpeaking(false);
        setPlayingMessageId(null);
        setOrbMood('idle');
      }
    };

    try {
      await audio.play();
    } catch (playErr) {
      if (turnId !== activeTurnIdRef.current) return;
      if (audioRef.current === audio) audioRef.current = null;
      const errDetail = playErr instanceof Error ? playErr.message : String(playErr);
      const startedFallback = trySpeechSynthesisFallback(
        turnId,
        preparedEntry,
        ttsText,
        lang,
        errDetail
      );
      if (!startedFallback) {
        setIsPreparingAudio(false);
        setIsSpeaking(false);
        setPlayingMessageId(null);
        setOrbMood('idle');
      }
    }
  };

  const handleReplayMessage = async (entry: AssistantChatEntry) => {
    unlockAudioContext();
    if (playingMessageId === entry.id && (isSpeaking || isPreparingAudio)) {
      cancelActiveSpeech();
      return;
    }
    cancelActiveSpeech();
    const turnId = activeTurnIdRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    setErrorMsg('');
    setMessages((prev) =>
      prev.map((m) => (m.id === entry.id ? { ...m, ttsStatus: undefined } : m))
    );
    await speakReply(entry.text, selectedLang, {
      turnId,
      entry,
      signal: controller.signal,
    });
  };

  const applyDirectTextFill = (rawText: string, fromVoice: boolean, bannerText?: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    onAutoFill({
      insertText: clean,
      fromVoice,
      spokenTranscript: clean,
    });
    setAutoFillBannerLabel(
      bannerText ||
        (fromVoice ? 'Đã tự động điền nội dung vừa nói' : 'Đã điền thẳng vào ô nội dung nguồn')
    );
    setAutoFillBanner(true);
  };

  const handleDirectFillClick = () => {
    const clean = input.trim();
    if (!clean) return;
    cancelActiveSpeech();
    setManualEmotion(null);
    setErrorMsg('');
    setMicErrorKind('');
    const userMsgId = `u-${Date.now()}`;
    const aiMsgId = `a-${Date.now() + 1}`;
    const quick = getQuickReplies(selectedLang);
    appendMessageOnce({ id: userMsgId, role: 'user', text: clean, fromVoice: false });
    appendMessageOnce({
      id: aiMsgId,
      role: 'assistant',
      text: quick.directFill,
    });
    applyDirectTextFill(clean, false, 'Đã điền thẳng vào ô nội dung nguồn');
    setInput('');
    triggerHappyThenIdle();
  };

  const submitPrompt = async (rawPrompt: string, fromVoice: boolean) => {
    const prompt = rawPrompt.trim();
    if (!prompt) return;

    unlockAudioContext();
    cancelActiveSpeech();

    const turnId = activeTurnIdRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    setManualEmotion(null);
    setErrorMsg('');
    setMicErrorKind('');
    setAutoFillBanner(false);
    if (!fromVoice) setInput('');

    const userMsgId = `u-${turnId}-${Date.now()}`;
    const aiMsgId = `a-${turnId}-${Date.now() + 1}`;
    appendMessageOnce({ id: userMsgId, role: 'user', text: prompt, fromVoice });

    const deliverAssistantReply = async (
      replyText: string,
      sources?: DraftAssistantSourceLink[],
      consultation?: ConsultationSyncPayload
    ) => {
      if (turnId !== activeTurnIdRef.current) return;
      const ttsText = buildTtsText(replyText, 120);
      const cacheKey = `${selectedLang}::${ttsText}`;
      const entry: AssistantChatEntry = {
        id: aiMsgId,
        role: 'assistant',
        text: replyText,
        ttsText,
        cacheKey,
        sources,
        consultation,
      };

      // Hiển thị chữ trả lời ngay lập tức (không chờ TTS tải xong) và giữ nút Nghe lại
      appendMessageOnce(entry);

      setHistory((prev) => [
        ...prev.slice(-8),
        { role: 'user', content: prompt },
        { role: 'assistant', content: replyText },
      ]);

      // Nếu nút Loa đang TẮT: chỉ hiện reply ngay, biểu cảm happy rồi về idle
      if (!isSpeakerEnabled) {
        triggerHappyThenIdle();
        return;
      }

      // Nếu nút Loa đang BẬT: đọc qua Gemini TTS (gemini-3.8-flash-lite-tts) hoặc fallback ngay sang window.speechSynthesis
      setSending(false);
      await speakReply(replyText, selectedLang, {
        turnId,
        entry,
        signal: controller.signal,
      });
    };

    // Chặn giấy tờ tùy thân / hộ tịch nhà nước: KHÔNG dán vào ô nguồn, từ chối lịch sự bằng selectedLang
    if (isCivilOrIdentityDocRequest(prompt)) {
      const refusalText = getQuickReplies(selectedLang).civilRefusal;
      setLiveTranscript('');
      setErrorMsg(refusalText);
      await deliverAssistantReply(refusalText);
      return;
    }

    // Phân biệt rõ: yêu cầu SỬA CHI TIẾT CỤ THỂ (oldValue -> newValue) vs TẠO / SOẠN TÀI LIỆU MỚI
    const stripVn = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .trim();

    const asciiPrompt = stripVn(prompt);
    const isSpecificEditCmd =
      /\b(doi|thay|sua|chinh|cap nhat)\b[\s\S]{1,40}\b(thanh|sang|bang|len|ve|->)\b/.test(asciiPrompt) ||
      Boolean(parseVietnameseCycleCommand(prompt).oldCycle && parseVietnameseCycleCommand(prompt).newCycle);

    const isCreateDocCmd =
      !isSpecificEditCmd &&
      /^(?:hay\s+|vui long\s+|xin\s+|giup toi\s+|toi muon\s+|minh muon\s+|em muon\s+|anh muon\s+|chi muon\s+|ban hay\s+|can\s+)*(?:tao|soan thao|soan|lap|viet|xay dung|lam|create|draft|write)\b/.test(
        asciiPrompt
      );

    // Câu ngắn / chào hỏi: tạo reply tức thì theo bảng map selectedLang rồi đi đúng luồng đồng bộ loa
    if (isShortGreetingOrTest(prompt)) {
      const quick = getQuickReplies(selectedLang);
      const quickReply = fromVoice ? quick.greetingVoice : quick.greetingText;
      if (fromVoice && hasOpenDocument) {
        applyDirectTextFill(prompt, true, 'Đã tự động điền nội dung vừa nói');
      }
      setLiveTranscript('');
      await deliverAssistantReply(quickReply);
      return;
    }

    // LUỒNG TƯ VẤN TRƯỚC: Khi chưa mở tài liệu (hoặc người dùng yêu cầu tạo/tư vấn mẫu mới),
    // KHÔNG nhảy thẳng sang Bước 1/Bước 2 ngay lập tức — hãy gọi Gemini 3.5 Flash-Lite tư vấn trước!
    const shouldConsultFirst =
      Boolean(onConsultationResult || onAiAutoDraft || onOpenManualPicker) &&
      (!hasOpenDocument || isCreateDocCmd);

    if (shouldConsultFirst) {
      setLiveTranscript('');
      setSending(true);
      setOrbMood('thinking');
      try {
        const provided = catalogCandidatesProvider
          ? catalogCandidatesProvider(prompt)
          : { suggestedDomain: '', candidates: [] };
        const consultRes = await consultAssistantWithAI(
          {
            message: prompt,
            history: history.slice(-6),
            language: selectedLang,
            candidateTemplates: provided.candidates,
          },
          20000,
          controller.signal
        );
        if (turnId !== activeTurnIdRef.current) return;

        const syncPayload: ConsultationSyncPayload = {
          prompt,
          reply: consultRes.reply,
          bullets: consultRes.bullets || [],
          suggestedTemplateIds: consultRes.suggestedTemplateIds || [],
          suggestedDomain: consultRes.suggestedDomain || provided.suggestedDomain || '',
          isHealthQuery: Boolean(consultRes.isHealthQuery),
          collectedFacts: consultRes.collectedFacts,
          language: selectedLang,
        };
        onConsultationResult?.(syncPayload);
        setSending(false);
        await deliverAssistantReply(consultRes.reply, [], syncPayload);
        return;
      } catch (err) {
        if (turnId !== activeTurnIdRef.current || isAbortError(err)) return;
        const reason = extractFriendlyError(err);
        const fallbackReply = getQuickReplies(selectedLang).slowFallback;
        setErrorMsg(`${fallbackReply} (${reason})`);
        setSending(false);
        await deliverAssistantReply(fallbackReply);
        return;
      } finally {
        if (turnId === activeTurnIdRef.current) {
          setSending(false);
          setLiveTranscript('');
        }
      }
    }

    // Fallback khi không dùng luồng tư vấn trước
    if (isCreateDocCmd && onRequestCreateDocument) {
      setLiveTranscript('');
      onRequestCreateDocument(prompt, fromVoice);
      const replyText =
        selectedLang.startsWith('vi')
          ? 'Đã ghi nhận yêu cầu của bạn. Vui lòng chọn định dạng xuất (Word / PDF) ở Bước 1, sau đó bấm Tiếp tục để chọn biểu mẫu phù hợp đã lọc sẵn.'
          : 'Got it. Please choose your export format (Word / PDF) in Step 1, then click Continue to pick from pre-filtered templates.';
      await deliverAssistantReply(replyText);
      return;
    }

    setSending(true);
    setOrbMood('thinking');
    try {
      const res = await sendDraftAssistantMessage(
        {
          message: prompt,
          history: history.slice(-8),
          contextSummary,
          useSearchGrounding,
          model: selectedModel || 'gemini-3.5-flash-lite',
          fromVoice,
          language: selectedLang,
        },
        15000,
        controller.signal
      );

      if (turnId !== activeTurnIdRef.current) return;

      const cycleFallback = parseVietnameseCycleCommand(prompt);
      const directive: DraftAssistantAutoFill = res.autoFill || {};
      const oldCycle = directive.cycleOld || directive.oldCycle || cycleFallback.oldCycle;
      const newCycle = directive.cycleNew || directive.newCycle || cycleFallback.newCycle;
      const suggestedTitle = directive.title?.trim() || directive.suggestedTitle?.trim();
      const mergedSections = directive.sectionUpdates || directive.sections;

      const rawReplacements = [
        ...(directive.replacements ?? []),
        ...(directive.fieldUpdates ?? []).map((u) => ({
          oldValue: u.oldValue,
          newValue: u.newValue,
          scope: u.scope ?? ('selected' as const),
        })),
      ].filter((u) => u.oldValue?.trim() && u.newValue?.trim());

      const uniqueReplacements: AutoFillReplacement[] = [];
      const seenRep = new Set<string>();
      for (const rep of rawReplacements) {
        const dedupKey = `${rep.oldValue.trim().toLowerCase()}->${rep.newValue.trim().toLowerCase()}`;
        if (!seenRep.has(dedupKey)) {
          seenRep.add(dedupKey);
          uniqueReplacements.push({
            oldValue: rep.oldValue.trim(),
            newValue: rep.newValue.trim(),
            scope: rep.scope === 'all' ? 'all' : 'selected',
          });
        }
      }

      const autoRunUpdate = Boolean(directive.autoRunUpdate) || detectAutoRunCommand(prompt);

      const formattedSections = mergedSections
        ? Object.entries(mergedSections)
            .filter(([k, v]) => k.trim() && v.trim())
            .map(([k, v]) => `${k.trim()}\n${v.trim()}`)
            .join('\n\n')
        : '';

      const hasStructuredEdits = Boolean(
        oldCycle ||
          newCycle ||
          suggestedTitle ||
          (mergedSections && Object.keys(mergedSections).length > 0) ||
          uniqueReplacements.length > 0 ||
          autoRunUpdate
      );

      const insertText =
        directive.insertText?.trim() ||
        formattedSections ||
        (fromVoice && !hasStructuredEdits ? res.reply.trim() : undefined);

      // Chỉ chạy nhánh sửa giá trị (oldValue -> newValue) khi thực sự đang mở tài liệu có sẵn
      const hasExplicitReplacements = uniqueReplacements.length > 0 || Boolean(oldCycle && newCycle);
      const shouldApply = Boolean(hasOpenDocument && hasExplicitReplacements);

      if (shouldApply) {
        onAutoFill({
          insertText: undefined,
          oldCycle,
          newCycle,
          suggestedTitle,
          sections: mergedSections,
          replacements: uniqueReplacements.length > 0 ? uniqueReplacements : undefined,
          fieldUpdates: uniqueReplacements.length > 0 ? uniqueReplacements : undefined,
          autoRunUpdate: Boolean(autoRunUpdate && hasExplicitReplacements),
          fromVoice,
          spokenTranscript: prompt,
        });
        setAutoFillBannerLabel(
          `Đã tự động cập nhật ${uniqueReplacements.length || 1} chi tiết trên tài liệu đang mở (có thể Hoàn tác)`
        );
        setAutoFillBanner(true);
      } else if (!hasOpenDocument && onRequestCreateDocument && !onConsultationResult && prompt.length >= 12) {
        onRequestCreateDocument(prompt, fromVoice);
      }

      setSending(false);
      await deliverAssistantReply(res.reply, res.sources || []);
    } catch (err) {
      if (turnId !== activeTurnIdRef.current || isAbortError(err)) return;
      const reason = extractFriendlyError(err);
      const fallbackReply = getQuickReplies(selectedLang).slowFallback;
      setErrorMsg(`${fallbackReply} (${reason})`);
      setSending(false);
      await deliverAssistantReply(fallbackReply);
    } finally {
      if (turnId === activeTurnIdRef.current) {
        setSending(false);
        setLiveTranscript('');
      }
    }
  };

  const stopListening = (processIfHasText = true) => {
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
    if (processIfHasText && !didProcessVoiceRef.current) {
      const combined = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
      if (combined) {
        didProcessVoiceRef.current = true;
        void submitPrompt(combined, true);
      }
    }
  };

  const classifyAndReportMicError = (errorName: string) => {
    const code = (errorName || '').toLowerCase();
    const inIframe = isRunningInIframe();

    if (
      code === 'notfounderror' ||
      code === 'devicesnotfounderror' ||
      code === 'audio-capture'
    ) {
      setMicErrorKind('no-device');
      setErrorMsg(
        'Không tìm thấy thiết bị Micro trên máy. Hãy cắm micro hoặc kiểm tra cài đặt âm thanh, hoặc gõ nội dung rồi bấm "Điền thẳng vào nội dung nguồn".'
      );
      return;
    }

    if (
      code === 'notallowederror' ||
      code === 'permissiondeniederror' ||
      code === 'not-allowed' ||
      code === 'service-not-allowed' ||
      code === 'securityerror'
    ) {
      if (inIframe) {
        setMicErrorKind('iframe');
        setErrorMsg(
          'Khung xem trước (iframe) đang chặn quyền Micro của trình duyệt. Hãy mở ứng dụng ở tab mới để dùng giọng nói, hoặc gõ bên dưới và bấm "Điền thẳng vào nội dung nguồn".'
        );
      } else {
        setMicErrorKind('denied');
        setErrorMsg(
          'Bạn đã chặn hoặc chưa cấp quyền Micro cho trang này. Hãy bấm biểu tượng ổ khóa/micro trên thanh địa chỉ trình duyệt, chọn "Cho phép" rồi thử lại.'
        );
      }
      return;
    }

    setMicErrorKind('other');
    setErrorMsg(
      'Không nghe rõ giọng nói hoặc không khởi động được Micro. Bạn có thể thử lại hoặc gõ bên dưới và bấm "Điền thẳng vào nội dung nguồn".'
    );
  };

  const toggleMic = async () => {
    unlockAudioContext();
    cancelActiveSpeech();
    setManualEmotion(null);
    setErrorMsg('');
    setMicErrorKind('');

    if (isRequestingMic) return;

    if (isListening) {
      stopListening(true);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicErrorKind('unsupported');
      setErrorMsg(
        'Trình duyệt chưa hỗ trợ nhận diện giọng nói. Bạn có thể dùng Chrome/Edge hoặc gõ ở ô bên dưới rồi bấm "Điền thẳng vào nội dung nguồn".'
      );
      return;
    }

    finalTranscriptRef.current = '';
    interimTranscriptRef.current = '';
    didProcessVoiceRef.current = false;
    setLiveTranscript('');
    setAutoFillBanner(false);

    // Chỉ gọi getUserMedia bên trong click handler của nút Micro và đóng track ngay
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      setIsRequestingMic(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {
            // ignore
          }
        });
      } catch (err) {
        const name = err instanceof Error ? err.name : String(err || '');
        classifyAndReportMicError(name);
        return;
      } finally {
        setIsRequestingMic(false);
      }
    }

    try {
      const recognition = new Ctor();
      recognition.lang = selectedLang;
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let finalText = '';
        let interimText = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const item = event.results[i];
          const text = item?.[0]?.transcript || '';
          if (item?.isFinal) finalText += `${text} `;
          else interimText += `${text} `;
        }
        finalTranscriptRef.current = finalText.trim();
        interimTranscriptRef.current = interimText.trim();
        setLiveTranscript(`${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim());
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        const code = event?.error || '';
        if (code !== 'aborted') {
          if (code === 'no-speech') {
            setMicErrorKind('other');
            setErrorMsg('Chưa nghe thấy giọng nói. Bạn vui lòng nói gần micro hơn rồi thử lại nhé.');
          } else {
            classifyAndReportMicError(code);
          }
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        if (!didProcessVoiceRef.current) {
          const combined = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
          if (combined) {
            didProcessVoiceRef.current = true;
            void submitPrompt(combined, true);
          }
        }
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch (err) {
      setIsListening(false);
      const name = err instanceof Error ? err.name : '';
      classifyAndReportMicError(name);
    }
  };

  const handleClearSpoken = () => {
    stopListening(false);
    cancelActiveSpeech();
    setLiveTranscript('');
    setMessages([]);
    setHistory([]);
    setErrorMsg('');
    setMicErrorKind('');
    setAutoFillBanner(false);
    setInput('');
    setManualEmotion(null);
    setOrbMood('idle');
  };

  const hasContent = Boolean(messages.length > 0 || liveTranscript || autoFillBanner);
  const newTabUrl = getCleanNewTabUrl();

  return (
    <div className="rounded-xl border border-sky-400/25 bg-[#070d18] text-slate-100 shadow-lg overflow-hidden">
      {/* Accordion Header */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-white/5"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate text-xs font-semibold text-sky-100">{title}</span>
          {!isOpen && hasContent && (
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-sky-400"
              title="Trợ lý đã có dữ liệu trao đổi"
            />
          )}
        </div>
        {isOpen ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-sky-300" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-sky-300" />
        )}
      </button>

      {isOpen && (
        <div className="border-t border-white/10 bg-[radial-gradient(ellipse_at_top,_rgba(14,165,233,0.16),_rgba(7,13,24,1)_62%)] px-4 pb-4 pt-3 space-y-3">
          {/* Orb centerpiece on deep dark background */}
          <div className="flex flex-col items-center">
          <div
            className={`relative flex flex-col items-center cursor-grab active:cursor-grabbing select-none ${
              isBouncing ? 'animate-bounce' : ''
            } ${isWakingUp ? 'animate-pulse' : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onClick={handleOrbClick}
            style={{
              transform: isDragging
                ? `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0px) scale(1.05)`
                : isFainted
                  ? 'translate3d(0px, 10px, 0px)'
                  : 'translate3d(0px, 0px, 0px) scale(1)',
              transition: isDragging ? 'none' : 'transform 0.45s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
            }}
          >
            {pokeBubble && (
              <div className="absolute -top-11 z-30 rounded-xl bg-sky-500 px-3 py-1 text-xs font-semibold text-slate-950 shadow-lg animate-bounce whitespace-nowrap">
                {pokeBubble}
                <div className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-sky-500" />
              </div>
            )}
            <CloudOrbFace
              emotion={mappedOrbEmotion}
              size={172}
              animationsEnabled={animationsEnabled}
              pupilOffset={pupilOffset}
              showSpinStars={showSpinStars}
              isDragging={isDragging}
              tiltDeg={tiltDeg}
              title={
                isFainted
                  ? 'Bấm để đánh thức quả cầu!'
                  : isListening
                    ? 'Chạm để dừng nghe'
                    : `Giữ và quay vòng để chơi cùng pet (${activeLangOption.label})`
              }
            />
          </div>

            {/* Status label directly below orb */}
            <div className="mt-0.5 text-center text-xs font-medium text-sky-100/90">
              {sending || isPreparingAudio ? (
                <span className="inline-flex items-center gap-1.5 text-sky-200">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {statusText}
                </span>
              ) : (
                statusText
              )}
            </div>

            {/* Real-time speech transcript */}
            {(isListening || liveTranscript) && (
              <div className="mt-2 w-full rounded-lg border border-sky-400/35 bg-sky-950/55 px-3 py-2 text-center text-xs text-sky-100">
                {liveTranscript ? (
                  <span>&ldquo;{liveTranscript}&rdquo;</span>
                ) : (
                  <span className="italic text-sky-200/80">
                    Hãy nói nội dung bằng {activeLangOption.label}...
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Round Control Bar + Ngôn ngữ nói & nghe */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void toggleMic()}
              disabled={isRequestingMic}
              aria-pressed={isListening}
              title={
                isRequestingMic
                  ? 'Đang kiểm tra quyền Micro...'
                  : isListening
                    ? 'Tắt micro và xử lý ngay'
                    : `Bật micro nói (${activeLangOption.label})`
              }
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-all disabled:opacity-60 ${
                isListening
                  ? 'border-rose-300 bg-rose-500 text-white shadow-[0_0_24px_rgba(244,63,94,0.55)]'
                  : 'border-sky-300/60 bg-sky-500/20 text-sky-100 hover:bg-sky-500/35 hover:scale-105'
              }`}
            >
              {isRequestingMic ? (
                <Loader2 className="h-4.5 w-4.5 animate-spin" />
              ) : isListening ? (
                <MicOff className="h-4.5 w-4.5" />
              ) : (
                <Mic className="h-4.5 w-4.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                unlockAudioContext();
                if (isSpeakerEnabled) {
                  cancelActiveSpeech();
                }
                setIsSpeakerEnabled((v) => !v);
              }}
              aria-pressed={isSpeakerEnabled}
              title={
                isSpeakerEnabled
                  ? `Tắt đọc loa (${activeLangOption.label})`
                  : `Bật đọc loa (${activeLangOption.label})`
              }
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                isSpeakerEnabled
                  ? 'border-emerald-300/70 bg-emerald-500/25 text-emerald-100'
                  : 'border-white/18 bg-slate-900/80 text-slate-300 hover:border-sky-300/45 hover:text-white'
              }`}
            >
              {isSpeakerEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setUseSearchGrounding((v) => !v)}
              aria-pressed={useSearchGrounding}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-semibold transition-colors ${
                useSearchGrounding
                  ? 'border-sky-300/80 bg-sky-500/30 text-white'
                  : 'border-white/18 bg-slate-900/80 text-slate-300 hover:border-sky-300/45 hover:text-white'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Tìm nguồn Google</span>
            </button>

            <button
              type="button"
              onClick={handleClearSpoken}
              title="Xóa hội thoại"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/18 bg-slate-900/80 text-slate-300 hover:border-rose-400/55 hover:text-rose-200 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>

            <label
              className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-slate-900/90 px-2.5 py-1.5 text-[11px] text-sky-100"
              title="Ngôn ngữ nói & nghe"
            >
              <Languages className="h-3.5 w-3.5 shrink-0 text-sky-300" />
              <span className="sr-only">Ngôn ngữ nói &amp; nghe</span>
              <select
                aria-label="Ngôn ngữ nói & nghe"
                value={selectedLang}
                onChange={(e) => setSelectedLang(e.target.value as DraftAssistantLanguageCode)}
                className="max-w-[168px] cursor-pointer bg-transparent pr-1 text-[11px] font-medium text-sky-100 focus:outline-none"
              >
                {SPEECH_LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code} className="bg-slate-900 text-slate-100">
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Motion toggle */}
          <div className="flex justify-center pt-0.5">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10.5px] text-slate-400 select-none">
              <input
                type="checkbox"
                checked={animationsEnabled}
                onChange={(e) => setAnimationsEnabled(e.target.checked)}
                className="h-3 w-3 accent-sky-400"
              />
              <span>Hiệu ứng chuyển động quả cầu</span>
            </label>
          </div>

          {/* Auto-fill confirmation banner with Undo */}
          {autoFillBanner && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-400/45 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-100">
              <span className="font-medium">{autoFillBannerLabel}</span>
              {canUndo && onUndo && (
                <button
                  type="button"
                  onClick={() => {
                    onUndo();
                    setAutoFillBanner(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-300/60 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500/35"
                >
                  <Undo2 className="h-3 w-3" />
                  Hoàn tác
                </button>
              )}
            </div>
          )}

          {/* Error message with clean iframe new-tab URL */}
          {errorMsg && (
            <div className="rounded-lg border border-rose-400/40 bg-rose-950/55 px-3 py-2 text-xs text-rose-100 space-y-2">
              <p className="leading-relaxed">{errorMsg}</p>
              {micErrorKind === 'iframe' && (
                <a
                  href={newTabUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-sky-300/50 bg-sky-500/20 px-2.5 py-1 text-[11px] font-semibold text-sky-100 hover:bg-sky-500/35"
                >
                  <ExternalLink className="h-3 w-3" />
                  Mở ứng dụng ở tab mới
                </a>
              )}
            </div>
          )}

          {/* Chat messages — expanded spacious area for comfortable multi-turn consultation */}
          {messages.length > 0 && (
            <div
              ref={chatScrollRef}
              className="min-h-[240px] max-h-[440px] space-y-3 overflow-y-auto rounded-xl border border-white/14 bg-slate-950/75 p-3.5 text-[12.5px]"
            >
              {messages.map((msg) =>
                msg.role === 'user' ? (
                  <div
                    key={msg.id}
                    className="rounded-lg border border-sky-400/20 bg-sky-950/35 px-3 py-2 text-slate-200 leading-relaxed"
                  >
                    <span className="font-semibold text-sky-300">
                      {msg.fromVoice ? 'Bạn vừa nói: ' : 'Bạn vừa nhập: '}
                    </span>
                    {msg.text}
                  </div>
                ) : (
                  <div
                    key={msg.id}
                    className="space-y-2 rounded-lg border border-white/10 bg-white/[0.04] p-3"
                  >
                    <div className="whitespace-pre-wrap leading-relaxed text-slate-100">
                      {msg.text}
                    </div>
                    {msg.consultation && (
                      <div className="space-y-2 rounded-md border border-sky-400/20 bg-slate-900/75 p-2.5">
                        {msg.consultation.isHealthQuery && (
                          <div className="rounded border border-amber-400/35 bg-amber-500/12 px-2 py-1 text-[10.5px] leading-snug text-amber-200">
                            Lưu ý an toàn: Thông tin chỉ mang tính tham khảo chung, không thay thế chẩn đoán hay đơn thuốc từ bác sĩ.
                          </div>
                        )}
                        {msg.consultation.bullets.length > 0 && (
                          <ul className="space-y-1 pl-3.5 text-[11.5px] leading-relaxed text-slate-200 list-disc">
                            {msg.consultation.bullets.map((b, bi) => (
                              <li key={bi}>{b}</li>
                            ))}
                          </ul>
                        )}
                        {msg.consultation.suggestedTemplateIds.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {msg.consultation.suggestedTemplateIds.map((tplId) => {
                              const meta = resolveTemplateMeta?.(tplId);
                              if (!meta) return null;
                              return (
                                <button
                                  key={tplId}
                                  type="button"
                                  onClick={() => onAiAutoDraft?.(tplId, msg.consultation?.prompt)}
                                  className="inline-flex max-w-full items-center gap-1 rounded border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-100 hover:bg-emerald-500/25"
                                >
                                  <span className="font-mono text-emerald-300">{meta.code}</span>
                                  <span className="truncate max-w-[210px]">{meta.title}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              onAiAutoDraft?.(
                                msg.consultation?.suggestedTemplateIds[0],
                                msg.consultation?.prompt
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
                          >
                            <Sparkles className="h-3 w-3" />
                            <span>Tự điền &amp; mở chỉnh sửa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenManualPicker?.(
                                msg.consultation?.suggestedDomain,
                                msg.consultation?.prompt
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-md border border-sky-300/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-sky-100 hover:bg-sky-500/28"
                          >
                            <LayoutGrid className="h-3 w-3" />
                            <span>Xem thêm mẫu khác trong kho</span>
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleReplayMessage(msg)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-100 transition-colors hover:bg-sky-500/28"
                      >
                        {playingMessageId === msg.id && isPreparingAudio ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin" />
                            <span>Đang chuẩn bị giọng đọc...</span>
                          </>
                        ) : playingMessageId === msg.id && isSpeaking ? (
                          <>
                            <Square className="h-3 w-3 fill-current" />
                            <span>Dừng đọc</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3 fill-current" />
                            <span>Nghe lại</span>
                          </>
                        )}
                      </button>
                    </div>
                    {msg.ttsStatus && (
                      <div className="text-[10px] font-mono leading-snug text-slate-400 break-words">
                        {msg.ttsStatus}
                      </div>
                    )}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="border-t border-white/10 pt-1.5 space-y-1">
                        <div className="text-[10.5px] font-semibold text-sky-300">
                          Nguồn Google đã tra cứu:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.map((src, idx) => (
                            <a
                              key={`${src.url}-${idx}`}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex max-w-full items-center gap-1 rounded border border-sky-400/30 bg-sky-950/60 px-2 py-0.5 text-[10.5px] text-sky-200 hover:bg-sky-800/60"
                            >
                              <span className="max-w-[180px] truncate">{src.title}</span>
                              <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          )}

          {/* Spacious multi-line text input + send + direct fill button */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              unlockAudioContext();
              void submitPrompt(input, false);
            }}
            className="space-y-2 pt-1"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={3}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    unlockAudioContext();
                    if (!sending && input.trim()) {
                      void submitPrompt(input, false);
                    }
                  }
                }}
                disabled={sending}
                placeholder={`Mô tả nhu cầu, đơn vị, đối tượng, thời gian hoặc yêu cầu riêng trong ${modeLabel}... (Enter để gửi, Shift+Enter xuống dòng)`}
                className="flex-1 min-h-[76px] max-h-[160px] resize-y rounded-xl border border-white/18 bg-slate-900/90 px-3.5 py-2.5 text-xs leading-relaxed text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none"
              />
              <button
                type="submit"
                onClick={unlockAudioContext}
                disabled={sending || !input.trim()}
                aria-label="Gửi yêu cầu"
                title="Gửi cho Trợ lý AI tư vấn & thu thập thông tin"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:opacity-45 transition-colors"
              >
                <Send className="h-4.5 w-4.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleDirectFillClick}
              disabled={!input.trim()}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/12 px-3 py-1.5 text-[11.5px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/22 disabled:opacity-40"
            >
              <CornerDownLeft className="h-3.5 w-3.5" />
              <span>Điền thẳng vào nội dung nguồn</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
