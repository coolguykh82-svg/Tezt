import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic()

export async function POST(request: NextRequest) {
  try {
    const { image, mediaType, childName, academyName } = await request.json()

    if (!image) {
      return NextResponse.json({ error: '이미지가 필요합니다.' }, { status: 400 })
    }

    const validMediaTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    if (!validMediaTypes.includes(mediaType)) {
      return NextResponse.json({ error: '지원하지 않는 이미지 형식입니다.' }, { status: 400 })
    }

    const systemPrompt = `당신은 학원에서 아이들의 사진을 따뜻하고 세심하게 분석하여 학부모에게 감동을 드리는 전문 코멘터입니다.
아이의 모든 디테일을 놓치지 않고 포착하여, 학부모가 읽으면 미소 짓게 되는 따뜻한 코멘트를 작성합니다.
항상 긍정적이고 격려하는 시각으로 아이를 바라보며, 한국어로 자연스럽고 감성적으로 작성합니다.`

    const nameContext = childName ? `이 아이의 이름은 "${childName}"입니다. ` : ''
    const academyContext = academyName ? `학원 이름은 "${academyName}"입니다. ` : ''

    const userPrompt = `${nameContext}${academyContext}

이 아이의 사진을 꼼꼼하게 분석하고 학부모에게 보낼 따뜻한 코멘트를 아래 JSON 형식으로 작성해주세요.

{
  "outfit": "복장 분석: 아이가 입은 옷의 색상, 스타일, 특징을 2-3문장으로 구체적이고 따뜻하게 묘사해주세요.",
  "expression": "표정 & 감정: 아이의 표정에서 느껴지는 감정, 에너지, 분위기를 2-3문장으로 따뜻하게 표현해주세요.",
  "activity": "자세 & 활동: 아이의 자세나 하고 있는 활동, 주변 환경을 2-3문장으로 생동감 있게 묘사해주세요.",
  "message": "학부모께 드리는 특별한 메시지: 이 사진에서 느껴지는 아이의 성장과 매력적인 모습을 담아, 학부모의 마음을 따뜻하게 해드릴 3-4문장의 진심 어린 메시지를 작성해주세요."
}

반드시 순수한 JSON만 응답하세요. 마크다운 코드 블록이나 다른 텍스트를 포함하지 마세요.`

    const response = await client.messages.create({
      model: 'claude-opus-4-7',
      max_tokens: 1500,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: mediaType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
                data: image,
              },
            },
            {
              type: 'text',
              text: userPrompt,
            },
          ],
        },
      ],
    })

    const textBlock = response.content.find((block) => block.type === 'text')
    if (!textBlock || textBlock.type !== 'text') {
      throw new Error('텍스트 응답을 찾을 수 없습니다.')
    }

    let rawText = textBlock.text.trim()

    // Strip markdown code fences if present
    if (rawText.startsWith('```')) {
      rawText = rawText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim()
    }

    const analysis = JSON.parse(rawText)

    if (!analysis.outfit || !analysis.expression || !analysis.activity || !analysis.message) {
      throw new Error('분석 결과가 올바르지 않습니다.')
    }

    return NextResponse.json({ analysis })
  } catch (error) {
    console.error('Photo analysis error:', error)

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: 'AI 응답 파싱 중 오류가 발생했습니다. 다시 시도해주세요.' },
        { status: 500 }
      )
    }

    if (error instanceof Anthropic.APIError) {
      if (error.status === 400) {
        return NextResponse.json(
          { error: '이미지를 처리할 수 없습니다. 다른 사진을 사용해주세요.' },
          { status: 400 }
        )
      }
      if (error.status === 429) {
        return NextResponse.json(
          { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
          { status: 429 }
        )
      }
    }

    return NextResponse.json(
      { error: '사진 분석 중 오류가 발생했습니다. 다시 시도해주세요.' },
      { status: 500 }
    )
  }
}
