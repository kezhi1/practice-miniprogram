import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import type { Question } from '../../core/types'
import { isDue } from '../../core/srs'
import { FAV_BANK_ID, REVIEW_BANK_ID, WRONG_BANK_ID } from '../../core/draw'
import { buildQuestionQuery, searchNoteChunks, type SearchHit } from '../../core/search'
import { storage } from '../../services/storage'
import InlineText from '../../components/InlineText'
import RelatedNotesPanel from '../../components/RelatedNotesPanel'

type ReviewTab = 'srs' | 'wrong'

export default function ReviewPage() {
  const [tab, setTab] = useState<ReviewTab>('wrong')
  const [dueCount, setDueCount] = useState(0)
  const [favCount, setFavCount] = useState(0)
  const [wrongs, setWrongs] = useState<Question[]>([])
  const [noteHitsMap, setNoteHitsMap] = useState<Record<string, SearchHit[] | undefined>>({})
  const [expandedAns, setExpandedAns] = useState<Record<string, boolean>>({})

  const reload = () => {
    const all = storage.listAllQuestions()
    const now = Date.now()
    setDueCount(all.filter((q) => isDue(q, now)).length)
    setFavCount(all.filter((q) => q.fav).length)
    setWrongs(
      all
        .filter((q) => q.wrongCount > 0)
        .sort((a, b) => b.wrongCount - a.wrongCount)
    )
  }

  useDidShow(() => {
    reload()
  })

  const clearOne = (id: string) => {
    storage.updateQuestion(id, { wrongCount: 0 })
    reload()
    Taro.showToast({ title: '已移出错题本', icon: 'none' })
  }

  const toggleNotes = (q: Question) => {
    setNoteHitsMap((prev) => {
      if (prev[q.id] !== undefined) {
        const next = { ...prev }
        delete next[q.id]
        return next
      }
      const hits = searchNoteChunks(buildQuestionQuery(q), storage.listAllNoteChunks(), 3)
      return { ...prev, [q.id]: hits }
    })
  }

  return (
    <View className='page'>
      <View className='segment-bar'>
        <View
          className={`segment-item ${tab === 'wrong' ? 'segment-active' : ''}`}
          onClick={() => setTab('wrong')}
        >
          错题本（{wrongs.length}）
        </View>
        <View
          className={`segment-item ${tab === 'srs' ? 'segment-active' : ''}`}
          onClick={() => setTab('srs')}
        >
          复习与收藏（{dueCount}）
        </View>
      </View>

      {tab === 'srs' ? (
        <View>
          <View className='card'>
            <View className='row between' style={{ marginBottom: '8px' }}>
              <Text className='title'>今日到期复习</Text>
              <Text className='tag'>{dueCount} 题</Text>
            </View>
            <View className='muted' style={{ marginBottom: '14px' }}>
              基于间隔重复（SRS）算法，按记忆曲线自动安排错题与生疏题复习。
            </View>
            <View
              className={`btn btn-block ${dueCount > 0 ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                if (dueCount === 0) return
                Taro.navigateTo({ url: `/pages/quiz/index?source=${REVIEW_BANK_ID}` })
              }}
            >
              {dueCount > 0 ? `开始今日复习（${dueCount} 题）` : '今日复习已清空'}
            </View>
          </View>

          <View className='card'>
            <View className='row between' style={{ marginBottom: '8px' }}>
              <Text className='title'>我的收藏夹</Text>
              <Text className='tag'>{favCount} 题</Text>
            </View>
            <View className='muted' style={{ marginBottom: '14px' }}>
              答题时点击星标收藏的重点题、易错题会汇总在这里。
            </View>
            <View
              className={`btn btn-block ${favCount > 0 ? 'btn-soft' : 'btn-secondary'}`}
              onClick={() => {
                if (favCount === 0) return
                Taro.navigateTo({ url: `/pages/quiz/index?source=${FAV_BANK_ID}` })
              }}
            >
              {favCount > 0 ? `刷收藏题（${favCount} 题）` : '暂无收藏题目'}
            </View>
          </View>
        </View>
      ) : (
        <View>
          {wrongs.length > 0 && (
            <View style={{ marginBottom: '12px' }}>
              <View
                className='btn btn-primary btn-block'
                onClick={() => Taro.navigateTo({ url: `/pages/quiz/index?source=${WRONG_BANK_ID}` })}
              >
                集中重刷全部错题（{wrongs.length} 题）
              </View>
            </View>
          )}

          {wrongs.length === 0 ? (
            <View className='card empty'>
              <View style={{ fontWeight: 600, color: '#0f172a', marginBottom: '6px' }}>
                目前没有错题
              </View>
              <View className='muted'>继续保持，答错的题目会自动收录到这里</View>
            </View>
          ) : (
            wrongs.map((q) => {
              const showAns = Boolean(expandedAns[q.id])
              const showNotes = noteHitsMap[q.id] !== undefined
              return (
                <View key={q.id} className='card' style={{ padding: '12px 14px', marginBottom: '8px' }}>
                  <View style={{ marginBottom: '8px' }}>
                    <Text className='tag tag-warn' style={{ marginRight: '6px', verticalAlign: 'middle' }}>
                      错{q.wrongCount}
                    </Text>
                    <InlineText text={q.stem} />
                  </View>

                  <View className='row between' style={{ fontSize: '12px' }}>
                    <View className='row gap-12'>
                      <Text className='accent-text' onClick={() => toggleNotes(q)}>
                        {showNotes ? '收起笔记 ▲' : '查笔记'}
                      </Text>
                      <Text
                        className='muted'
                        onClick={() =>
                          setExpandedAns((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                        }
                      >
                        {showAns ? '隐藏答案' : '看答案'}
                      </Text>
                    </View>
                    <Text className='muted' onClick={() => clearOne(q.id)}>
                      已掌握
                    </Text>
                  </View>

                  {showAns && (
                    <View
                      style={{
                        marginTop: '8px',
                        paddingTop: '8px',
                        borderTop: '1px solid #f4f4f5',
                      }}
                    >
                      <View className='muted' style={{ color: '#111111', fontWeight: 500 }}>
                        答案：{q.answer.join(', ')}
                      </View>
                      {q.explanation && (
                        <View className='muted' style={{ marginTop: '4px' }}>
                          解析：{q.explanation}
                        </View>
                      )}
                    </View>
                  )}

                  {showNotes && (
                    <RelatedNotesPanel hits={noteHitsMap[q.id] || []} question={q} />
                  )}
                </View>
              )
            })
          )}
        </View>
      )}
    </View>
  )
}
