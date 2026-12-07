import Taro from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import type { Question } from '../core/types'
import type { SearchHit } from '../core/search'
import { buildRagExplainPrompt } from '../core/ragPrompt'
import InlineText from './InlineText'

interface Props {
  hits: SearchHit[]
  question?: Question
  emptyText?: string
}

export default function RelatedNotesPanel({
  hits,
  question,
  emptyText = '未在本地笔记中找到相关内容，可先在首页导入 Markdown 笔记。',
}: Props) {
  const handleCopyRagPrompt = async () => {
    if (!question) return
    const prompt = buildRagExplainPrompt(question, hits)
    await Taro.setClipboardData({ data: prompt })
    Taro.showToast({
      title: hits.length > 0 ? '已复制（含本地笔记片段），去外部 AI 粘贴提问' : '已复制题目提问词，去外部 AI 粘贴提问',
      icon: 'none',
    })
  }

  return (
    <View style={{ marginTop: '10px' }}>
      {question && (
        <View style={{ marginBottom: '10px' }}>
          <View
            className='btn btn-soft btn-block'
            style={{ fontSize: '13px', padding: '8px 12px' }}
            onClick={handleCopyRagPrompt}
          >
            {hits.length > 0
              ? `复制提问词（附带 ${hits.length} 条本地笔记）`
              : '复制题目提问词（去外部 AI 讲解）'}
          </View>
        </View>
      )}

      {hits.length === 0 ? (
        <View className='card' style={{ background: '#f8fafc' }}>
          <Text className='muted'>{emptyText}</Text>
        </View>
      ) : (
        hits.map((h) => (
          <View
            key={h.chunk.id}
            className='card'
            style={{ background: '#fafaf9', borderLeft: '3px solid #111111' }}
          >
            <View className='row between' style={{ marginBottom: '4px' }}>
              <Text style={{ fontSize: '12px', color: '#111111', fontWeight: 600 }}>
                {h.chunk.headingPath}
              </Text>
            </View>
            {h.matchedTerms.length > 0 && (
              <View style={{ marginBottom: '6px' }}>
                {h.matchedTerms.map((t) => (
                  <Text key={t} className='tag'>
                    {t}
                  </Text>
                ))}
              </View>
            )}
            <InlineText text={h.chunk.content} />
          </View>
        ))
      )}
    </View>
  )
}
