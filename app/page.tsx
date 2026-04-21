'use client'

import { useState, useRef, useCallback, useEffect } from 'react'

interface AnalysisResult {
  outfit: string
  expression: string
  activity: string
  message: string
}

function resizeImage(
  file: File,
  maxSize = 1200,
  quality = 0.88
): Promise<{ base64: string; mediaType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = document.createElement('img')
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let { width, height } = img
        if (width > maxSize || height > maxSize) {
          const ratio = Math.min(maxSize / width, maxSize / height)
          width = Math.round(width * ratio)
          height = Math.round(height * ratio)
        }
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(img, 0, 0, width, height)
        const mediaType = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
        const base64 = canvas.toDataURL(mediaType, quality).split(',')[1]
        resolve({ base64, mediaType })
      }
      img.onerror = reject
      img.src = e.target?.result as string
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function Spinner({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  )
}

export default function Home() {
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null)
  const [imageBase64, setImageBase64] = useState<string | null>(null)
  const [imageMediaType, setImageMediaType] = useState<string>('image/jpeg')
  const [childName, setChildName] = useState('')
  const [academyName, setAcademyName] = useState('')
  const [dateStr, setDateStr] = useState('')
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const today = new Date()
    const y = today.getFullYear()
    const m = today.getMonth() + 1
    const d = today.getDate()
    setDateStr(`${y}년 ${m}월 ${d}일`)
  }, [])

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('이미지 파일만 업로드할 수 있습니다.')
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('파일 크기는 15MB 이하여야 합니다.')
      return
    }

    setError(null)
    setAnalysis(null)

    const blobUrl = URL.createObjectURL(file)
    setImagePreview(blobUrl)

    try {
      const { base64, mediaType } = await resizeImage(file)
      setImageBase64(base64)
      setImageMediaType(mediaType)
      setImageDataUrl(`data:${mediaType};base64,${base64}`)
    } catch {
      setError('이미지 처리 중 오류가 발생했습니다.')
    }
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const file = e.dataTransfer.files[0]
      if (file) handleFile(file)
    },
    [handleFile]
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback(() => setIsDragging(false), [])

  const analyzePhoto = async () => {
    if (!imageBase64) return
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: imageBase64,
          mediaType: imageMediaType,
          childName,
          academyName,
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '분석 실패')
      setAnalysis(data.analysis)
    } catch (err) {
      setError(err instanceof Error ? err.message : '사진 분석 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  const downloadCard = async () => {
    if (!cardRef.current) return
    setDownloading(true)
    try {
      const html2canvas = (await import('html2canvas')).default
      const canvas = await html2canvas(cardRef.current, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        imageTimeout: 15000,
      })
      const link = document.createElement('a')
      const name = childName || '아이'
      link.download = `${name}_포토카드_${dateStr.replace(/\s/g, '')}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    } catch {
      setError('다운로드 중 오류가 발생했습니다. 다시 시도해주세요.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #FFF8F0 0%, #FFF0F8 50%, #F0F4FF 100%)' }}>
      {/* ── Header ── */}
      <header style={{ background: 'rgba(255,255,255,0.85)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #FFE4D6' }} className="sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-5 py-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center text-xl" style={{ background: 'linear-gradient(135deg, #FF8A65, #FF5722)' }}>
            📸
          </div>
          <div>
            <h1 className="text-lg font-black" style={{ color: '#2D3748' }}>포토 코멘트 AI</h1>
            <p className="text-xs" style={{ color: '#A0AEC0' }}>AI가 아이 사진을 분석하고 감성 카드를 만들어드립니다</p>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* ── Hero ── */}
        <div className="text-center mb-10">
          <h2 className="text-3xl font-black mb-3" style={{ color: '#2D3748' }}>
            아이의 소중한 순간을<br />
            <span style={{ background: 'linear-gradient(90deg, #FF8A65, #E91E63)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              감동적인 카드
            </span>로 전달하세요
          </h2>
          <p style={{ color: '#718096' }} className="text-sm">
            학원에서 학부모에게 보내는 특별한 AI 사진 코멘트 서비스
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* ── Left Panel ── */}
          <div className="space-y-5">
            {/* Upload */}
            <div className="bg-white rounded-3xl p-6 shadow-sm" style={{ border: '1px solid #FFE4D6' }}>
              <h3 className="font-bold mb-4 flex items-center gap-2" style={{ color: '#2D3748' }}>
                <span className="w-7 h-7 rounded-xl flex items-center justify-center text-sm" style={{ background: '#FFF0E8' }}>📷</span>
                사진 업로드
              </h3>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                className="relative rounded-2xl cursor-pointer transition-all duration-200 overflow-hidden"
                style={{
                  border: `2px dashed ${isDragging ? '#FF8A65' : '#FFD5C0'}`,
                  background: isDragging ? '#FFF5F0' : '#FAFAFA',
                  minHeight: '220px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {imagePreview ? (
                  <div className="w-full p-4">
                    <img
                      src={imagePreview}
                      alt="업로드된 사진"
                      className="max-h-64 mx-auto rounded-xl object-contain"
                      style={{ boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
                    />
                    <p className="text-center text-xs mt-3" style={{ color: '#A0AEC0' }}>
                      클릭하여 다른 사진 선택
                    </p>
                  </div>
                ) : (
                  <div className="text-center p-8">
                    <div className="text-5xl mb-3">🖼️</div>
                    <p className="font-semibold mb-1" style={{ color: '#4A5568' }}>사진을 드래그하거나 클릭하세요</p>
                    <p className="text-xs" style={{ color: '#A0AEC0' }}>JPG · PNG · WebP · GIF (최대 15MB)</p>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleFile(file)
                    e.target.value = ''
                  }}
                />
              </div>
            </div>

            {/* Details */}
            <div className="bg-white rounded-3xl p-6 shadow-sm" style={{ border: '1px solid #FFE4D6' }}>
              <h3 className="font-bold mb-4 flex items-center gap-2" style={{ color: '#2D3748' }}>
                <span className="w-7 h-7 rounded-xl flex items-center justify-center text-sm" style={{ background: '#FFF0E8' }}>✏️</span>
                카드 정보
              </h3>

              <div className="space-y-3">
                {[
                  { label: '아이 이름', value: childName, setter: setChildName, placeholder: '예: 김민준' },
                  { label: '학원 이름', value: academyName, setter: setAcademyName, placeholder: '예: 해피 영어학원' },
                  { label: '날짜', value: dateStr, setter: setDateStr, placeholder: '예: 2025년 4월 21일' },
                ].map(({ label, value, setter, placeholder }) => (
                  <div key={label}>
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: '#718096' }}>{label}</label>
                    <input
                      type="text"
                      value={value}
                      onChange={(e) => setter(e.target.value)}
                      placeholder={placeholder}
                      className="w-full px-4 py-2.5 rounded-xl text-sm transition-all duration-150"
                      style={{
                        border: '1.5px solid #E2E8F0',
                        color: '#2D3748',
                        outline: 'none',
                        background: '#FAFAFA',
                      }}
                      onFocus={(e) => { e.target.style.borderColor = '#FF8A65'; e.target.style.background = '#FFF' }}
                      onBlur={(e) => { e.target.style.borderColor = '#E2E8F0'; e.target.style.background = '#FAFAFA' }}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="rounded-2xl p-4 text-sm flex items-start gap-2" style={{ background: '#FFF5F5', border: '1px solid #FED7D7', color: '#C53030' }}>
                <span>⚠️</span>
                <span>{error}</span>
              </div>
            )}

            {/* Analyze Button */}
            <button
              onClick={analyzePhoto}
              disabled={!imageBase64 || loading}
              className="w-full py-4 rounded-2xl font-bold text-base transition-all duration-200 flex items-center justify-center gap-2"
              style={
                !imageBase64 || loading
                  ? { background: '#E2E8F0', color: '#A0AEC0', cursor: 'not-allowed' }
                  : {
                      background: 'linear-gradient(135deg, #FF8A65 0%, #E91E63 100%)',
                      color: '#fff',
                      boxShadow: '0 8px 24px rgba(255,87,34,0.35)',
                      cursor: 'pointer',
                    }
              }
            >
              {loading ? (
                <>
                  <Spinner className="w-5 h-5" />
                  AI가 분석 중입니다...
                </>
              ) : (
                <>✨ AI 사진 분석하기</>
              )}
            </button>

            {/* Loading hint */}
            {loading && (
              <p className="text-center text-xs" style={{ color: '#A0AEC0' }}>
                Claude AI가 사진을 꼼꼼히 살펴보고 있어요 (10~20초 소요)
              </p>
            )}
          </div>

          {/* ── Right Panel: Card Preview ── */}
          <div>
            {analysis ? (
              <div className="space-y-4 animate-fade-in-up">
                {/* Download button */}
                <div className="flex items-center justify-between">
                  <h3 className="font-bold" style={{ color: '#2D3748' }}>🎨 완성된 포토 카드</h3>
                  <button
                    onClick={downloadCard}
                    disabled={downloading}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm transition-all duration-200"
                    style={{
                      background: downloading ? '#E2E8F0' : 'linear-gradient(135deg, #9C27B0, #E91E63)',
                      color: downloading ? '#A0AEC0' : '#fff',
                      boxShadow: downloading ? 'none' : '0 4px 16px rgba(156,39,176,0.3)',
                    }}
                  >
                    {downloading ? (
                      <><Spinner className="w-4 h-4" /> 저장 중...</>
                    ) : (
                      <>📥 PNG 다운로드</>
                    )}
                  </button>
                </div>

                {/* ── THE CARD (captured by html2canvas) ── */}
                <div
                  ref={cardRef}
                  style={{
                    width: '100%',
                    background: '#ffffff',
                    borderRadius: '24px',
                    overflow: 'hidden',
                    fontFamily: '"Noto Sans KR", "Apple SD Gothic Neo", sans-serif',
                    boxShadow: '0 20px 60px rgba(0,0,0,0.12)',
                  }}
                >
                  {/* Card Header */}
                  <div
                    style={{
                      background: 'linear-gradient(135deg, #FF8A65 0%, #FF4081 100%)',
                      padding: '28px 24px 20px',
                      textAlign: 'center',
                      position: 'relative',
                      overflow: 'hidden',
                    }}
                  >
                    {/* Decorative circles */}
                    <div style={{ position: 'absolute', top: '-30px', right: '-30px', width: '120px', height: '120px', borderRadius: '50%', background: 'rgba(255,255,255,0.12)' }} />
                    <div style={{ position: 'absolute', bottom: '-20px', left: '-20px', width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(255,255,255,0.10)' }} />

                    <div style={{ position: 'relative', zIndex: 1 }}>
                      <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '11px', marginBottom: '6px', letterSpacing: '0.05em' }}>
                        {academyName || '우리 학원'} · {dateStr}
                      </p>
                      <h2 style={{ color: '#ffffff', fontSize: '22px', fontWeight: 900, margin: 0, lineHeight: 1.3 }}>
                        {childName ? `${childName}의 오늘 🌟` : '오늘의 소중한 순간 🌟'}
                      </h2>
                      <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '11px', marginTop: '6px' }}>
                        AI 포토 코멘트 카드
                      </p>
                    </div>
                  </div>

                  {/* Photo */}
                  {imageDataUrl && (
                    <div
                      style={{
                        padding: '20px 24px 12px',
                        display: 'flex',
                        justifyContent: 'center',
                        background: 'linear-gradient(180deg, #FFF5F0 0%, #ffffff 100%)',
                      }}
                    >
                      <div
                        style={{
                          width: '160px',
                          height: '160px',
                          borderRadius: '20px',
                          overflow: 'hidden',
                          border: '4px solid #ffffff',
                          boxShadow: '0 8px 30px rgba(255,87,34,0.2)',
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imageDataUrl}
                          alt={childName || '아이'}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          crossOrigin="anonymous"
                        />
                      </div>
                    </div>
                  )}

                  {/* Analysis Sections */}
                  <div style={{ padding: '8px 20px 20px' }}>
                    {/* Outfit */}
                    <div
                      className="animate-fade-in-up-delay-1"
                      style={{
                        background: '#FFF5F5',
                        borderRadius: '16px',
                        padding: '14px 16px',
                        marginBottom: '10px',
                        borderLeft: '3px solid #FC8181',
                      }}
                    >
                      <p style={{ fontSize: '11px', fontWeight: 700, color: '#C53030', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        👗 오늘의 복장
                      </p>
                      <p style={{ fontSize: '12px', color: '#4A5568', lineHeight: 1.7, margin: 0 }}>
                        {analysis.outfit}
                      </p>
                    </div>

                    {/* Expression */}
                    <div
                      className="animate-fade-in-up-delay-2"
                      style={{
                        background: '#FFFAF0',
                        borderRadius: '16px',
                        padding: '14px 16px',
                        marginBottom: '10px',
                        borderLeft: '3px solid #F6AD55',
                      }}
                    >
                      <p style={{ fontSize: '11px', fontWeight: 700, color: '#C05621', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        😊 표정 &amp; 감정
                      </p>
                      <p style={{ fontSize: '12px', color: '#4A5568', lineHeight: 1.7, margin: 0 }}>
                        {analysis.expression}
                      </p>
                    </div>

                    {/* Activity */}
                    <div
                      className="animate-fade-in-up-delay-3"
                      style={{
                        background: '#F0FFF4',
                        borderRadius: '16px',
                        padding: '14px 16px',
                        marginBottom: '10px',
                        borderLeft: '3px solid #68D391',
                      }}
                    >
                      <p style={{ fontSize: '11px', fontWeight: 700, color: '#276749', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        ✨ 자세 &amp; 활동
                      </p>
                      <p style={{ fontSize: '12px', color: '#4A5568', lineHeight: 1.7, margin: 0 }}>
                        {analysis.activity}
                      </p>
                    </div>

                    {/* Message */}
                    <div
                      className="animate-fade-in-up-delay-4"
                      style={{
                        background: 'linear-gradient(135deg, #EBF4FF 0%, #F5F0FF 100%)',
                        borderRadius: '16px',
                        padding: '16px',
                        borderLeft: '3px solid #9B8EC4',
                      }}
                    >
                      <p style={{ fontSize: '11px', fontWeight: 700, color: '#553C9A', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        💌 선생님의 메시지
                      </p>
                      <p style={{ fontSize: '12px', color: '#4A5568', lineHeight: 1.8, margin: 0, fontStyle: 'italic' }}>
                        &ldquo;{analysis.message}&rdquo;
                      </p>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div
                    style={{
                      padding: '14px 24px',
                      background: 'linear-gradient(135deg, #FFF5F0 0%, #FFF0F8 100%)',
                      borderTop: '1px solid #FFE4D6',
                      textAlign: 'center',
                    }}
                  >
                    <p style={{ fontSize: '11px', color: '#A0AEC0', margin: 0 }}>
                      {academyName || '학원'}에서{childName ? ` ${childName} 학생` : ' 여러분의 아이'}을 항상 응원합니다 💕
                    </p>
                    <p style={{ fontSize: '10px', color: '#CBD5E0', marginTop: '4px', marginBottom: 0 }}>
                      Powered by AI Photo Comment
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              /* Empty state */
              <div className="bg-white rounded-3xl p-8 text-center h-full flex flex-col items-center justify-center" style={{ border: '1px solid #FFE4D6', minHeight: '500px' }}>
                <div
                  className="w-20 h-20 rounded-3xl flex items-center justify-center text-4xl mb-5 upload-pulse"
                  style={{ background: 'linear-gradient(135deg, #FFF0E8, #FFE4D6)' }}
                >
                  🎨
                </div>
                <h3 className="text-lg font-bold mb-2" style={{ color: '#2D3748' }}>
                  완성된 카드가 여기에 나타납니다
                </h3>
                <p className="text-sm mb-6" style={{ color: '#A0AEC0' }}>
                  사진을 업로드하고 AI 분석을 시작하면<br />
                  아름다운 코멘트 카드를 생성합니다
                </p>

                <div className="w-full rounded-2xl p-5 text-left" style={{ background: '#FFF8F4', border: '1px solid #FFE4D6' }}>
                  <p className="text-xs font-bold mb-3" style={{ color: '#FF8A65' }}>카드에 담기는 내용</p>
                  {[
                    { icon: '👗', label: '오늘의 복장', desc: '색상, 스타일, 코디 분석' },
                    { icon: '😊', label: '표정 & 감정', desc: '기분, 에너지, 분위기 포착' },
                    { icon: '✨', label: '자세 & 활동', desc: '동작, 활동, 환경 묘사' },
                    { icon: '💌', label: '선생님의 메시지', desc: '학부모께 보내는 따뜻한 한마디' },
                  ].map(({ icon, label, desc }) => (
                    <div key={label} className="flex items-center gap-3 mb-2 last:mb-0">
                      <span className="text-lg">{icon}</span>
                      <div>
                        <p className="text-xs font-semibold" style={{ color: '#4A5568', margin: 0 }}>{label}</p>
                        <p className="text-xs" style={{ color: '#A0AEC0', margin: 0 }}>{desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Footer ── */}
      <footer className="text-center py-8 mt-4" style={{ color: '#CBD5E0', fontSize: '12px' }}>
        <p>AI Photo Comment · Claude Opus 4.7 Vision</p>
      </footer>
    </div>
  )
}
