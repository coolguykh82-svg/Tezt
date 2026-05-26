import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '해법스튜디오 V9 | 인스타그램 카드뉴스 AI',
  description: '스마트해법수학 영업팀장 전용 인스타그램 카드뉴스 생성기. 실시간 검색 & 시의성 최적화.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
