import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import type { Question } from '../../core/types'
import { WRONG_BANK_ID } from '../../core/draw'
import { buildQuestionQuery, searchNoteChunks, type SearchHit } from '../../core/search'
import { storage } from '../../services/storage'
import InlineText from '../../components/InlineText'
import RelatedNotesPanel from '../../components/RelatedNotesPanel'

export default function WrongPage() {
  const [wrongs, setWrongs] = useState<Question[]>([])
  const [noteHitsMap, setNoteHitsMap] = useState<Record<string, SearchHit[] | undefined>>({})

  const reload = () => {
    const list = storage
      .listAllQuestions()
      .filter((q) => q.wrongCount > 0)
      .sort((a, b) => b.wrongCount - a.wrongCount)
    setWrongs(list)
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
      <View className='row between' style={{ marginBottom: '12px' }}>
        <Text className='title'>错题本（{wrongs.length}）</Text>
        {wrongs.length > 0 && (
          <View
            className='btn btn-primary'
            style={{ padding: '6px 14px', fontSize: '14px' }}
            onClick={() => Taro.navigateTo({ url: `/pages/quiz/index?source=${WRONG_BANK_ID}` })}
          >
            重刷错题
          </View>
        )}
      </View>

      {wrongs.length === 0 ? (
        <View className='card empty'>目前没有错题，继续保持！</View>
      ) : (
        wrongs.map((q) => (
          <View key={q.id} className='card'>
            <View className='row between' style={{ marginBottom: '6px' }}>
              <Text className='tag'>错 {q.wrongCount} 次</Text>
              <Text
                style={{ color: '#64748b', fontSize: '13px' }}
                onClick={() => clearOne(q.id)}
              >
                标记已掌握
              </Text>
            </View>
            <InlineText text={q.stem} />
            <View className='muted' style={{ marginTop: '8px' }}>
              正确答案：{q.answer.join(', ')}
            </View>
            {q.explanation && (
              <View className='muted' style={{ marginTop: '4px' }}>
                解析：{q.explanation}
              </View>
            )}
            <View style={{ marginTop: '10px' }}>
              <Text
                style={{ color: '#2563eb', fontSize: '13px', fontWeight: 500 }}
                onClick={() => toggleNotes(q)}
              >
                {noteHitsMap[q.id] !== undefined ? '收起相关笔记 ▲' : '查相关笔记 🔍'}
              </Text>
              {noteHitsMap[q.id] !== undefined && (
                <RelatedNotesPanel hits={noteHitsMap[q.id] || []} question={q} />
              )}
            </View>
          </View>
        ))
      )}
    </View>
  )
}
