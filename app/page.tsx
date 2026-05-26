'use client'

import React, { useState, useEffect, useRef } from 'react';
import {
  Wand2, Download, Plus, Trash2, ArrowUp, ArrowDown, ChevronLeft, ChevronRight,
  RefreshCw, Sparkles, CheckCircle, AlertTriangle,
  Copy, Bookmark, Share2, Image as ImageIcon, X
} from 'lucide-react';

const API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";
const BRAND_COLORS = { primary: '#0066CC', secondary: '#FF6B00', light: '#3399FF', dark: '#003D80', lightBg: '#F5F8FC', darkBg: '#06111F' };
const BANNED_WORDS = ['압도적', '미친', '대박', '레전드', '무조건 성공', '인생역전', '월천'];

const SYSTEM_PROMPT = `당신은 '천재교과서 스마트해법수학 영업팀장 이강훈 전용 인스타그램 콘텐츠 AI'입니다.
다음 지침에 따라 인스타그램 카드뉴스(6~7장) 기획안을 JSON 포맷으로만 응답하세요.

[역할]
- B2B: 예비/현직 원장 대상 (가맹 유치, 운영 인사이트)
- B2C: 재원 학생 학부모 대상 (학습 효과, 신뢰)
- 톤앤매너: 현장을 아는 선배/전문가. 담백하고 실무적. 과장/허세/상업적 느낌 배제.

[제약사항]
- 절대 금지어: 압도적, 미친, 대박, 레전드, 무조건 성공, 인생역전, 월천, Tiknote
- CTA 규정: DM 문의 유도보다는 "저장과 공유"를 유도하는 문구를 최우선으로 사용하세요.
- 제목 글자수: 15자 이내

[응답 JSON 스키마]
{
  "metadata": {
    "mode": "B2B 또는 B2C",
    "category": "B1~B5 또는 C1~C5 중 하나",
    "season": "현재 시즌 관련 태그",
    "target": "타깃 독자",
    "hookReason": "저장 핵심 이유",
    "caption": "인스타 본문 캡션",
    "hashtags": ["#스마트해법수학"]
  },
  "cards": [
    {
      "id": 1,
      "bgType": "DARK",
      "mainCopy": "핵심 문장",
      "subCopy": "보조 설명",
      "body": "본문 상세 내용",
      "useCharacter": false,
      "imagePrompt": "A modern 3D illustration featuring the exact typographic layout... Aspect ratio 4:5. Brand colors (Deep blue, orange)."
    }
  ],
  "coaching": {
    "scores": {"hook": 8, "value": 9, "emotion": 7, "save": 8, "brand": 9},
    "strengths": ["강점1"],
    "weaknesses": ["개선점1"],
    "suggestions": ["구체적 제안1"]
  }
}`;

interface CardData {
  id: number;
  bgType: string;
  mainCopy: string;
  subCopy: string;
  body: string;
  useCharacter: boolean;
  imagePrompt: string;
}

interface MetaData {
  mode: string;
  category: string;
  season: string;
  target: string;
  hookReason: string;
  caption: string;
  hashtags: string[];
}

interface ContentData {
  metadata: MetaData;
  cards: CardData[];
  coaching: {
    scores: Record<string, number>;
    strengths: string[];
    weaknesses: string[];
    suggestions: string[];
  };
}

interface ToastState {
  message: string;
  type: 'success' | 'error' | 'info';
}

const fetchGemini = async (prompt: string, systemInstruction: string = SYSTEM_PROMPT, retryCount: number = 0): Promise<ContentData> => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${API_KEY}`;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        tools: [{ "google_search": {} }],
        systemInstruction: { parts: [{ text: systemInstruction }] },
        generationConfig: { responseMimeType: "application/json" }
      })
    });
    if (!response.ok) throw new Error(`API Error: ${response.status}`);
    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("No text in response");
    return JSON.parse(text);
  } catch (error) {
    if (retryCount < 4) {
      await new Promise(r => setTimeout(r, Math.pow(2, retryCount) * 1000));
      return fetchGemini(prompt, systemInstruction, retryCount + 1);
    }
    throw error;
  }
};

const checkBannedWords = (text: string) => BANNED_WORDS.filter(word => text.includes(word));

export default function App() {
  const [topic, setTopic] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [data, setData] = useState<ContentData | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [isHtml2CanvasLoaded, setIsHtml2CanvasLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState('editor');

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
    script.onload = () => setIsHtml2CanvasLoaded(true);
    document.body.appendChild(script);
  }, []);

  const showToast = (message: string, type: ToastState['type'] = 'success') => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast({ message, type });
    toastTimeoutRef.current = setTimeout(() => setToast(null), 3000);
  };

  const handleInputFocus = (index: number) => setCurrentSlide(index);

  const handleGenerate = async (presetTopic: string | null = null) => {
    const query = presetTopic || topic;
    if (!query) return;
    setIsGenerating(true);
    setErrorMsg("");
    try {
      const today = new Date();
      const dateStr = today.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

      const prompt = `오늘 날짜는 ${dateStr}입니다.

다음 주제로 카드뉴스를 만들어주세요: "${query}"

[필수 지시사항]
1. 활성화된 구글 검색 도구를 활용하여, 현재 날짜 기준 가장 최신의 교육 뉴스, 학사 일정(중간/기말고사, 방학 등), 트렌드를 검색하여 반영하세요.
2. 뻔한 일반론이 아니라, "지금 이 시점"에 학부모나 원장님이 가장 깊게 공감할 수 있는 구체적이고 시의적절한 정보를 카드뉴스 내용에 녹여내세요.`;

      const result = await fetchGemini(prompt);

      result.cards = result.cards.map((c, idx) => ({ ...c, id: c.id || Date.now() + idx, useCharacter: false }));
      setData(result);
      setCurrentSlide(0);
      setActiveTab('editor');
      showToast("최신 정보를 반영하여 카드뉴스가 생성되었습니다.");
    } catch {
      setErrorMsg("콘텐츠 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCardUpdate = (index: number, field: keyof CardData, value: string | boolean) => {
    if (!data) return;
    const newCards = [...data.cards];
    newCards[index] = { ...newCards[index], [field]: value };
    setData({ ...data, cards: newCards });
  };

  const generateImagePrompt = async (index: number) => {
    if (!data) return;
    const card = data.cards[index];
    let typographyInstruction = `1. Main Heading: The text "${card.mainCopy}" in large, bold typography.`;
    if (card.subCopy) typographyInstruction += `\n2. Subheading: The text "${card.subCopy}" placed above the main heading in a smaller, distinct font.`;
    if (card.body) typographyInstruction += `\n3. Body Paragraph: The text "${card.body}" placed below the main heading as a beautifully aligned paragraph.`;

    const characterInstruction = card.useCharacter
      ? `\n5. Character Integration: I have attached an image of a character to this prompt. You MUST incorporate this attached character into the design. Blend the character naturally into the scene so it matches the educational context and interacts well with the typography.`
      : `\n5. Character Integration: Do NOT include any human characters, avatars, or mascots. Focus purely on premium typography and abstract or educational background elements.`;

    const aiPrompt = `Create a highly optimized English prompt for ChatGPT (DALL-E 3) to generate a premium infographic/slide design that PERFECTLY integrates ALL the provided typography.

    Context of the slide: "${card.mainCopy} ${card.body}" (Use this to design subtle background elements)

    Typography to include EXACTLY:
    Main Copy: "${card.mainCopy}"
    Sub Copy: "${card.subCopy || 'None'}"
    Body Copy: "${card.body || 'None'}"

    Instructions for DALL-E 3 Prompt:
    1. Visual Style: Premium educational editorial design, flat vector or clean 3D elements matching the context.
    2. Typography Hierarchy: Explicitly instruct DALL-E to render ALL text in a structured layout.
       ${typographyInstruction}
       Emphasize that exact spelling is mandatory.
    3. Composition: Aspect ratio 4:5. Text should be perfectly aligned like a premium magazine layout.
    4. Color Palette: Brand colors (Deep Navy Blue, Bright Orange, Clean White/Light Gray background).${characterInstruction}

    Output strictly as JSON format:
    { "prompt": "A premium educational slide design about [context], featuring the exact text... Aspect ratio 4:5..." }`;

    try {
      showToast("DALL-E 3 최적화 프롬프트를 생성 중...", "info");
      const res = await fetchGemini(aiPrompt, "You are a master AI image prompt engineer specializing in ChatGPT DALL-E 3 typographic layouts.", 0) as unknown as { prompt: string };
      if(res.prompt) {
        handleCardUpdate(index, 'imagePrompt', res.prompt);
        showToast("프롬프트 재생성 완료.");
      }
    } catch(e) {
      showToast("이미지 프롬프트 생성 실패: " + (e instanceof Error ? e.message : String(e)), "error");
    }
  };

  const moveCard = (index: number, dir: number) => {
    if (!data) return;
    if (index + dir < 0 || index + dir >= data.cards.length) return;
    const newCards = [...data.cards];
    const temp = newCards[index];
    newCards[index] = newCards[index + dir];
    newCards[index + dir] = temp;
    setData({ ...data, cards: newCards });
    if(currentSlide === index) setCurrentSlide(index+dir);
  };

  const addCard = (index: number) => {
    if (!data) return;
    const newCard: CardData = {
      id: Date.now(), bgType: "LIGHT", mainCopy: "새로운 핵심 문장", subCopy: "추가 설명", body: "내용을 입력하세요", useCharacter: false,
      imagePrompt: "A premium editorial slide design featuring the exact text: subheading '추가 설명', main heading '새로운 핵심 문장', and paragraph '내용을 입력하세요'. Deep blue and orange colors."
    };
    const newCards = [...data.cards];
    newCards.splice(index + 1, 0, newCard);
    setData({ ...data, cards: newCards });
  };

  const removeCard = (index: number) => {
    if (!data) return;
    if (data.cards.length <= 3) return showToast("최소 3장의 카드가 필요합니다.", "error");
    const newCards = data.cards.filter((_, i) => i !== index);
    setData({ ...data, cards: newCards });
    if (currentSlide >= newCards.length) setCurrentSlide(newCards.length - 1);
  };

  const downloadSlide = async (index: number) => {
    if (!isHtml2CanvasLoaded || !slideRefs.current[index]) return;
    try {
      showToast("이미지 렌더링 중...", "info");
      await document.fonts.ready;
      const canvas = await (window as unknown as { html2canvas: (el: HTMLElement, opts: object) => Promise<HTMLCanvasElement> }).html2canvas(slideRefs.current[index]!, { scale: 2, useCORS: true, backgroundColor: null });
      const link = document.createElement('a');
      link.download = `smarthb_card_${index + 1}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast("저장되었습니다.");
    } catch {
      showToast("이미지 다운로드에 실패했습니다.", "error");
    }
  };

  const copyToClipboard = (text: string) => {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.top = "0"; textArea.style.left = "0"; textArea.style.position = "fixed";
    document.body.appendChild(textArea);
    textArea.focus(); textArea.select();
    try {
      if (document.execCommand('copy')) showToast("클립보드에 복사되었습니다.");
      else showToast("복사에 실패했습니다.", "error");
    } catch {
      showToast("복사에 실패했습니다.", "error");
    }
    document.body.removeChild(textArea);
  };

  const getCardStyle = (bgType: string) => {
    if (bgType === 'DARK') return { bg: '#0F172A', text: '#F8FAFC', accent: '#38BDF8', border: 'rgba(255,255,255,0.1)', secondaryText: '#94A3B8' };
    if (bgType === 'PRIMARY') return { bg: '#004799', text: '#FFFFFF', accent: '#FFB067', border: 'rgba(255,255,255,0.15)', secondaryText: '#BFDBFE' };
    return { bg: '#F8FAFC', text: '#0F172A', accent: '#0284C7', border: 'rgba(0,0,0,0.05)', secondaryText: '#64748B' };
  };

  return (
    <div className="flex flex-col lg:flex-row min-h-screen lg:h-screen bg-gray-50 text-gray-800 font-sans relative lg:overflow-hidden">
      <style dangerouslySetInnerHTML={{__html: `
        @import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/static/pretendard.css');
        @import url('https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@700;900&display=swap');
        .font-pretendard { font-family: 'Pretendard', sans-serif; }
        .font-noto-serif { font-family: 'Noto Serif KR', serif; }
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />

      {toast && (
        <div className={`fixed top-6 right-6 z-50 px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 transform transition-all duration-300 font-pretendard text-sm font-semibold
          ${toast.type === 'error' ? 'bg-red-600 text-white' : toast.type === 'info' ? 'bg-blue-600 text-white' : 'bg-green-600 text-white'}`}>
          {toast.type === 'error' ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
          {toast.message}
          <button onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="w-full lg:w-96 bg-white border-b lg:border-b-0 lg:border-r border-gray-200 flex flex-col shadow-sm z-10 flex-shrink-0">
        <div className="p-5 border-b border-gray-200">
          <h1 className="text-xl font-bold text-blue-900 flex items-center gap-2 mb-1">
            <Sparkles className="w-5 h-5 text-orange-500" /> 해법스튜디오 V9
          </h1>
          <p className="text-xs text-gray-500">실시간 검색 & 시의성 최적화 에디션</p>
        </div>

        <div className="p-5 flex flex-col gap-4 overflow-y-auto flex-grow">
          <div>
            <label className="block text-sm font-semibold mb-2 text-gray-700">새 콘텐츠 기획</label>
            <textarea
              className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none font-pretendard"
              rows={3} placeholder="예: 학부모 상담 시 등록률 높이는 꿀팁" value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleGenerate(); } }}
            />
            <button
              onClick={() => handleGenerate()} disabled={isGenerating || !topic}
              className="mt-3 w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium py-3 rounded-lg flex justify-center items-center gap-2 transition-colors font-pretendard shadow-md hover:shadow-lg"
            >
              {isGenerating ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Wand2 className="w-5 h-5" />}
              {isGenerating ? "최신 트렌드 반영 중..." : "카드뉴스 생성"}
            </button>
            {errorMsg && <p className="mt-2 text-xs text-red-600">{errorMsg}</p>}
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row bg-gray-100 font-pretendard lg:overflow-hidden">
        {data ? (
          <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-4 lg:p-8 relative">
            <div className="absolute top-4 right-4 flex gap-2 z-10">
               <button onClick={() => downloadSlide(currentSlide)} className="bg-white text-gray-700 px-3 py-2 rounded-md shadow text-sm font-medium hover:bg-gray-50 flex items-center gap-1 font-pretendard border border-gray-200">
                <Download className="w-4 h-4" /> 현재 장 저장
              </button>
            </div>

            <div className="relative w-full max-w-[420px] aspect-[4/5] bg-white shadow-2xl rounded-sm overflow-hidden flex flex-col">
              <div className="flex-1 relative overflow-hidden bg-gray-900">
                {data.cards.map((card, index) => {
                  const style = getCardStyle(card.bgType);
                  const isCover = index === 0;
                  const isLastSlide = index === data.cards.length - 1;

                  return (
                    <div
                      key={card.id} ref={el => { slideRefs.current[index] = el; }}
                      className={`absolute inset-0 transition-transform duration-300 ease-in-out p-8 flex flex-col`}
                      style={{
                        transform: `translateX(${(index - currentSlide) * 100}%)`, backgroundColor: style.bg, color: style.text,
                        backgroundImage: card.bgType === 'DARK' ? 'radial-gradient(circle at top right, #1E293B, #0F172A)' : card.bgType === 'PRIMARY' ? 'linear-gradient(135deg, #0055B3 0%, #002244 100%)' : 'radial-gradient(circle at bottom left, #FFFFFF, #F8FAFC)'
                      }}
                    >
                      {!isCover && !isLastSlide && (
                        <div className="absolute top-10 right-6 text-[120px] leading-none font-black font-pretendard pointer-events-none" style={{ color: style.text, opacity: 0.03 }}>
                          {(index).toString().padStart(2, '0')}
                        </div>
                      )}
                      <div className="opacity-80 text-xs font-bold tracking-widest z-20 mb-8 flex items-center gap-2 font-pretendard">
                        <div className="w-1 h-3 rounded-full" style={{ backgroundColor: style.accent }}></div> @smarthb_math_sales
                      </div>
                      {isCover && (
                        <div className="flex flex-col flex-1 justify-end pb-8 relative z-10 w-full">
                          {card.subCopy && (
                            <div className="mb-4">
                              <span className="inline-block px-3 py-1 rounded-full text-xs font-bold tracking-wider" style={{ backgroundColor: style.accent, color: card.bgType === 'LIGHT' ? '#fff' : '#0F172A' }}>
                                {card.subCopy}
                              </span>
                            </div>
                          )}
                          <h2 className="text-[2.5rem] font-noto-serif font-black leading-[1.25] tracking-tight break-keep" style={{ wordBreak: 'keep-all' }}>
                            {card.mainCopy.split('\\n').map((line, i) => <React.Fragment key={i}>{line}<br/></React.Fragment>)}
                          </h2>
                          <div className="w-12 h-1 mt-6 opacity-80" style={{ backgroundColor: style.accent }}></div>
                        </div>
                      )}
                      {!isCover && !isLastSlide && (
                        <div className="flex flex-col flex-1 justify-center relative z-10 w-full pt-8">
                          <div>
                            {card.subCopy && <p className="text-[13px] font-bold tracking-widest mb-2 uppercase" style={{ color: style.accent }}>{card.subCopy}</p>}
                            <h2 className="text-[1.8rem] font-noto-serif font-bold leading-[1.3] tracking-tight break-keep mb-6">{card.mainCopy}</h2>
                          </div>
                          {card.body && (
                            <div className="pl-5 border-l-[3px] text-[16px] leading-[1.8] break-keep font-medium font-pretendard" style={{ borderColor: style.accent, color: style.secondaryText }}>
                              {card.body}
                            </div>
                          )}
                        </div>
                      )}
                      {isLastSlide && (
                        <div className="flex flex-col flex-1 items-center justify-center relative z-10 w-full text-center">
                          <div className="w-16 h-16 rounded-full mb-6 flex items-center justify-center opacity-90 shadow-md" style={{ backgroundColor: style.accent, color: card.bgType === 'LIGHT' ? '#fff' : '#0F172A' }}>
                            <CheckCircle className="w-8 h-8" />
                          </div>
                          <h2 className="text-2xl font-noto-serif font-bold leading-[1.4] tracking-tight break-keep mb-3">{card.mainCopy}</h2>
                          {card.body && <p className="text-[15px] leading-[1.6] mb-12 opacity-80 break-keep font-pretendard max-w-[85%]">{card.body}</p>}
                          <div className="mt-auto w-full">
                            <p className="text-[11px] uppercase tracking-widest opacity-60 mb-2 font-pretendard">Insights by Lee Kang Hoon</p>
                            <div className="backdrop-blur-sm px-6 py-4 rounded-xl font-bold text-sm border flex items-center justify-center gap-8 w-full shadow-sm" style={{ borderColor: style.border, color: style.text, backgroundColor: card.bgType === 'LIGHT' ? '#FFFFFF' : 'rgba(255,255,255,0.05)' }}>
                              <div className="flex flex-col items-center gap-1 cursor-pointer hover:opacity-70 transition-opacity"><Bookmark className="w-6 h-6" style={{ color: style.accent }} /> <span className="text-[10px] tracking-wider opacity-80">저장하기</span></div>
                              <div className="w-px h-8 bg-gray-400/20"></div>
                              <div className="flex flex-col items-center gap-1 cursor-pointer hover:opacity-70 transition-opacity"><Share2 className="w-6 h-6" style={{ color: style.accent }} /> <span className="text-[10px] tracking-wider opacity-80">공유하기</span></div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="h-1.5 relative z-10 flex" style={{ backgroundColor: BRAND_COLORS.darkBg }}>
                {data.cards.map((_, idx) => <div key={idx} className={`flex-1 mx-[0.5px] h-full transition-all duration-300 ${idx === currentSlide ? 'opacity-100' : 'opacity-20'}`} style={{ backgroundColor: BRAND_COLORS.light }} />)}
              </div>

              <button onClick={() => setCurrentSlide(prev => Math.max(0, prev - 1))} className={`absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/90 rounded-full flex items-center justify-center shadow-md z-30 transition-opacity ${currentSlide === 0 ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}><ChevronLeft className="w-5 h-5 text-gray-800" /></button>
              <button onClick={() => setCurrentSlide(prev => Math.min(data.cards.length - 1, prev + 1))} className={`absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/90 rounded-full flex items-center justify-center shadow-md z-30 transition-opacity ${currentSlide === data.cards.length - 1 ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}><ChevronRight className="w-5 h-5 text-gray-800" /></button>
            </div>
            <div className="mt-4 text-gray-500 text-sm font-pretendard">슬라이드 {currentSlide + 1} / {data.cards.length}</div>
          </div>
        ) : (
          <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-8 text-gray-400 font-pretendard bg-gray-50">
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 text-center max-w-sm">
              <ImageIcon className="w-16 h-16 mx-auto mb-4 text-blue-100" />
              <h3 className="text-lg font-bold text-gray-800 mb-2">프리뷰 영역</h3>
              <p className="text-sm text-gray-500">좌측 패널에서 기획안 주제를 입력하고 생성 버튼을 눌러주세요.</p>
            </div>
          </div>
        )}

        {data && (
          <div className="w-full lg:w-1/2 bg-white border-t lg:border-t-0 lg:border-l border-gray-200 flex flex-col lg:max-h-screen lg:overflow-hidden font-pretendard">
            <div className="flex border-b border-gray-200 overflow-x-auto whitespace-nowrap hide-scrollbar flex-shrink-0">
              <button onClick={() => setActiveTab('editor')} className={`flex-1 min-w-[90px] py-3 text-[13px] font-semibold transition-colors ${activeTab === 'editor' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:bg-gray-50'}`}>카드 에디터</button>
              <button onClick={() => setActiveTab('imagePrompt')} className={`flex-1 min-w-[100px] py-3 text-[13px] font-semibold transition-colors ${activeTab === 'imagePrompt' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:bg-gray-50'}`}>이미지 프롬프트</button>
              <button onClick={() => setActiveTab('caption')} className={`flex-1 min-w-[100px] py-3 text-[13px] font-semibold transition-colors ${activeTab === 'caption' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:bg-gray-50'}`}>캡션 & 해시태그</button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 lg:p-6 bg-gray-50">
              {activeTab === 'editor' && (
                <div className="space-y-6 pb-20">
                  {data.cards.map((card, index) => {
                    const bannedInMain = checkBannedWords(card.mainCopy);
                    return (
                      <div key={card.id} className={`bg-white rounded-xl shadow-sm border ${index === currentSlide ? 'border-blue-500 ring-2' : 'border-gray-200 hover:border-blue-300'} p-4 transition-all cursor-pointer`} onClick={() => setCurrentSlide(index)}>
                        <div className="flex justify-between items-center mb-3">
                          <div className="flex items-center gap-2">
                            <span className="bg-blue-50 text-blue-700 text-xs font-bold px-2 py-1 rounded">{index === 0 ? '표지' : index === data.cards.length - 1 ? '엔딩(CTA)' : `본문 ${index}`}</span>
                            <select value={card.bgType} onChange={(e) => handleCardUpdate(index, 'bgType', e.target.value)} className="text-xs border-gray-300 rounded p-1 outline-none focus:ring-1 focus:ring-blue-500">
                              <option value="LIGHT">밝은 배경</option><option value="DARK">어두운 배경</option><option value="PRIMARY">브랜드 블루</option>
                            </select>
                          </div>
                          <div className="flex items-center gap-1">
                            <button onClick={(e) => { e.stopPropagation(); moveCard(index, -1); }} disabled={index === 0} className="p-1 text-gray-400 hover:text-blue-600 disabled:opacity-30"><ArrowUp className="w-4 h-4"/></button>
                            <button onClick={(e) => { e.stopPropagation(); moveCard(index, 1); }} disabled={index === data.cards.length - 1} className="p-1 text-gray-400 hover:text-blue-600 disabled:opacity-30"><ArrowDown className="w-4 h-4"/></button>
                            <div className="w-px h-4 bg-gray-200 mx-1"></div>
                            <button onClick={(e) => { e.stopPropagation(); addCard(index); }} className="p-1 text-green-600 hover:bg-green-50 rounded" title="아래에 추가"><Plus className="w-4 h-4"/></button>
                            <button onClick={(e) => { e.stopPropagation(); removeCard(index); }} className="p-1 text-red-500 hover:bg-red-50 rounded" title="삭제"><Trash2 className="w-4 h-4"/></button>
                          </div>
                        </div>
                        <div className="space-y-3">
                          <div>
                            <label className="text-xs font-semibold text-gray-500 mb-1 flex justify-between">서브 카피 (상단)</label>
                            <input type="text" value={card.subCopy} onFocus={() => handleInputFocus(index)} onChange={(e) => handleCardUpdate(index, 'subCopy', e.target.value)} className="w-full border border-gray-300 rounded px-3 py-2 text-sm outline-none focus:border-blue-500 transition-colors" />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-gray-500 mb-1 flex justify-between">메인 카피 (중앙 큰 제목) <span className={card.mainCopy.length > 20 ? "text-orange-500" : ""}>{card.mainCopy.length}/20자</span></label>
                            <input type="text" value={card.mainCopy} onFocus={() => handleInputFocus(index)} onChange={(e) => handleCardUpdate(index, 'mainCopy', e.target.value)} className={`w-full border rounded px-3 py-2 text-sm font-bold outline-none transition-colors ${bannedInMain.length ? 'border-red-500' : 'border-gray-300 focus:border-blue-500'}`} />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-gray-500 mb-1 block">본문 내용 (하단 단락)</label>
                            <textarea value={card.body} onFocus={() => handleInputFocus(index)} onChange={(e) => handleCardUpdate(index, 'body', e.target.value)} rows={3} className="w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-700 resize-none outline-none focus:border-blue-500 transition-colors" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'imagePrompt' && (
                <div className="space-y-4 pb-20">
                  <div className="bg-blue-50 border border-blue-100 p-4 rounded-lg mb-4 flex flex-col gap-2">
                    <h4 className="text-sm font-bold text-blue-900 flex items-center gap-1"><ImageIcon className="w-4 h-4"/> ChatGPT (DALL-E 3) 개별 프롬프트 제어</h4>
                    <p className="text-xs text-blue-800">우측 상단에 이미지를 첨부한 후 복사한 프롬프트를 붙여넣으세요. 캐릭터 체크 시 해당 에셋을 메인으로 활용해 디자인합니다.</p>
                  </div>

                  {data.cards.map((card, index) => (
                    <div key={card.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 cursor-pointer hover:border-blue-300 transition-colors" onClick={() => setCurrentSlide(index)}>
                      <div className="flex justify-between items-center mb-3">
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-sm text-gray-800">슬라이드 {index + 1}</span>
                          <label className="flex items-center gap-1 text-[11px] font-bold text-blue-800 cursor-pointer bg-blue-50 px-2 py-1 rounded-md border border-blue-100 hover:bg-blue-100 transition-colors">
                            <input
                              type="checkbox"
                              checked={card.useCharacter || false}
                              onChange={(e) => handleCardUpdate(index, 'useCharacter', e.target.checked)}
                              className="w-3 h-3 text-blue-600 rounded"
                            />
                            내 캐릭터 포함
                          </label>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={(e) => { e.stopPropagation(); generateImagePrompt(index); }} className="text-[11px] font-semibold flex items-center gap-1 text-orange-600 hover:bg-orange-50 px-2 py-1 rounded border border-orange-200 transition-colors"><Sparkles className="w-3 h-3" /> 재생성</button>
                          <button onClick={(e) => { e.stopPropagation(); copyToClipboard(card.imagePrompt); }} className="text-[11px] font-semibold flex items-center gap-1 text-blue-600 hover:bg-blue-50 px-2 py-1 rounded border border-blue-200 transition-colors"><Copy className="w-3 h-3" /> 복사</button>
                        </div>
                      </div>
                      <textarea readOnly value={card.imagePrompt} className="w-full bg-gray-50 border border-gray-200 rounded p-3 text-xs text-gray-600 resize-none h-24 outline-none focus:ring-1 focus:ring-blue-300" />
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'caption' && (
                <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold text-gray-800">인스타그램 업로드용</h3>
                    <button onClick={() => copyToClipboard(`${data.metadata.caption}\n\n${data.metadata.hashtags.join(' ')}`)} className="text-sm flex items-center gap-1 text-blue-600 hover:bg-blue-50 px-2 py-1 rounded transition-colors"><Copy className="w-4 h-4" /> 전체 복사</button>
                  </div>
                  <div className="mb-4">
                    <textarea className="w-full border border-gray-300 rounded-lg p-3 text-sm h-40 resize-none text-gray-700 leading-relaxed outline-none focus:border-blue-500 transition-colors" value={data.metadata.caption} onChange={(e) => setData({...data, metadata: {...data.metadata, caption: e.target.value}})} />
                  </div>
                  <div>
                    <textarea className="w-full border border-gray-300 rounded-lg p-3 text-sm h-20 resize-none text-blue-600 font-medium outline-none focus:border-blue-500 transition-colors" value={data.metadata.hashtags.join(' ')} onChange={(e) => setData({...data, metadata: {...data.metadata, hashtags: e.target.value.split(' ')}})} />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
