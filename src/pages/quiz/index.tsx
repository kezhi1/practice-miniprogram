import { useEffect, useRef, useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { View, Text, Swiper, SwiperItem, ScrollView } from '@tarojs/components'
import type { Question, Session } from '../../core/types'
import {
  drawQuestions,
  FAV_BANK_ID,
  REVIEW_BANK_ID,
  uid,
  WRONG_BANK_ID,
  type DrawMode,
} from '../../core/draw'
import { isDue, nextReview } from '../../core/srs'
import { buildQuestionQuery, searchNoteChunks, type SearchHit } from '../../core/search'
import { storage } from '../../services/storage'
import InlineText from '../../components/InlineText'
import RelatedNotesPanel from '../../components/RelatedNotesPanel'

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  const s = new Set(a)
  return b.every((x) => s.has(x))
}

export default function QuizPage() {
  const router = useRouter()
  const source = router.params.source || ''
  const limit = Number(router.params.limit || 50)
  const mode = (router.params.mode as DrawMode) || storage.loadDrawMode()

  const [questions, setQuestions] = useState<Question[]>([])
  const [bankTitle, setBankTitle] = useState('练习')
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string[]>>({})
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [noteHitsMap, setNoteHitsMap] = useState<Record<string, SearchHit[] | undefined>>({})
  const [fontScale] = useState(() => storage.loadFontScale())
  const startedAtRef = useRef(Date.now())

  useEffect(() => {
    const all = storage.listAllQuestions()
    let pool: Question[] = []
    let title = '练习'

    if (source === WRONG_BANK_ID) {
      pool = all.filter((q) => q.wrongCount > 0)
      title = '错题本练习'
    } else if (source === FAV_BANK_ID) {
      pool = all.filter((q) => q.fav)
      title = '收藏夹练习'
    } else if (source === REVIEW_BANK_ID) {
      const now = Date.now()
      pool = all.filter((q) => isDue(q, now))
      title = '今日复习'
    } else {
      const bank = storage.getBank(source)
      title = bank?.title || '题库练习'
      pool = storage.listBankQuestions(source)
    }

    setBankTitle(title)
    Taro.setNavigationBarTitle({ title })

    // 尝试恢复草稿
    const draft = storage.getDraft(source)
    if (draft && draft.questionIds.length > 0) {
      const map = new Map(pool.map((q) => [q.id, q]))
      const restored = draft.questionIds
        .map((id) => map.get(id))
        .filter((q): q is Question => Boolean(q))
      if (restored.length > 0) {
        setQuestions(restored)
        setAnswers(draft.answers || {})
        setIndex(Math.min(draft.idx || 0, restored.length - 1))
        startedAtRef.current = draft.startedAt || Date.now()
        return
      }
    }

    const drawn = drawQuestions(pool, mode, limit)
    setQuestions(drawn)
  }, [source, limit, mode])

  // 自动保存草稿
  useEffect(() => {
    if (questions.length === 0) return
    storage.saveDraft({
      sourceKey: source,
      bankTitle,
      questionIds: questions.map((q) => q.id),
      answers,
      flags: [],
      idx: index,
      startedAt: startedAtRef.current,
      mode: 'practice',
    })
  }, [source, bankTitle, questions, answers, index])

  const toggleOption = (q: Question, key: string) => {
    setAnswers((prev) => {
      const cur = prev[q.id] || []
      if (q.type === 'multiple') {
        const next = cur.includes(key) ? cur.filter((x) => x !== key) : [...cur, key].sort()
        return { ...prev, [q.id]: next }
      }
      return { ...prev, [q.id]: [key] }
    })
  }

  const toggleFav = (q: Question) => {
    const nextFav = !q.fav
    storage.updateQuestion(q.id, { fav: nextFav })
    setQuestions((prev) => prev.map((x) => (x.id === q.id ? { ...x, fav: nextFav } : x)))
  }

  const toggleNotes = (q: Question) => {
    setNoteHitsMap((prev) => {
      if (prev[q.id] !== undefined) {
        const next = { ...prev }
        delete next[q.id]
        return next
      }
      const query = buildQuestionQuery(q)
      const hits = searchNoteChunks(query, storage.listAllNoteChunks(), 3)
      return { ...prev, [q.id]: hits }
    })
  }

  const handleSubmit = () => {
    const now = Date.now()
    const updates: Array<{ id: string; patch: Partial<Question> }> = []
    let correctCount = 0

    for (const q of questions) {
      const chosen = answers[q.id] || []
      const correct = sameSet(chosen, q.answer)
      if (correct) correctCount++

      const srsPatch = nextReview(q, correct, now)
      updates.push({
        id: q.id,
        patch: {
          ...srsPatch,
          seenCount: (q.seenCount ?? 0) + 1,
          wrongCount: correct ? q.wrongCount : q.wrongCount + 1,
          lastWrongAt: correct ? q.lastWrongAt : now,
          updatedAt: now,
        },
      })
    }

    storage.bulkUpdateQuestions(updates)
    storage.deleteDraft(source)

    const session: Session = {
      id: uid(),
      bankId: source,
      bankTitle,
      questionIds: questions.map((q) => q.id),
      answers,
      startedAt: startedAtRef.current,
      finishedAt: now,
      score: correctCount,
      total: questions.length,
    }
    storage.saveSession(session)

    Taro.redirectTo({ url: `/pages/result/index?sessionId=${session.id}` })
  }

  if (questions.length === 0) {
    return (
      <View className='page'>
        <View className='card empty'>当前没有可刷的题目</View>
      </View>
    )
  }

  const answeredCount = Object.values(answers).filter((a) => a.length > 0).length

  return (
    <View className={`fs-${fontScale}`} style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <View
        className='row between'
        style={{ padding: '10px 16px', background: '#ffffff', borderBottom: '1px solid #e2e8f0' }}
      >
        <Text className='muted'>
          第 {index + 1} / {questions.length} 题（已答 {answeredCount}）
        </Text>
        <View
          className='btn btn-primary'
          style={{ padding: '4px 12px', fontSize: '13px' }}
          onClick={handleSubmit}
        >
          交卷
        </View>
      </View>

      <Swiper
        current={index}
        onChange={(e) => setIndex(e.detail.current)}
        style={{ flex: 1 }}
      >
        {questions.map((q) => {
          const chosen = answers[q.id] || []
          const isRevealed = Boolean(revealed[q.id])
          const typeLabel = q.type === 'multiple' ? '多选' : q.type === 'judge' ? '判断' : '单选'
          return (
            <SwiperItem key={q.id}>
              <ScrollView scrollY style={{ height: '100%' }}>
                <View className='page'>
                  <View className='card'>
                    <View className='row between' style={{ marginBottom: '10px' }}>
                      <Text className='tag'>{typeLabel}</Text>
                      <Text
                        style={{ color: q.fav ? '#eab308' : '#94a3b8', fontSize: '14px' }}
                        onClick={() => toggleFav(q)}
                      >
                        {q.fav ? '★ 已收藏' : '☆ 收藏'}
                      </Text>
                    </View>
                    <InlineText text={q.stem} />
                  </View>

                  {q.options.map((opt) => {
                    const selected = chosen.includes(opt.key)
                    const isRight = q.answer.includes(opt.key)
                    let cls = 'opt-item'
                    if (isRevealed) {
                      if (isRight) cls += ' opt-correct'
                      else if (selected) cls += ' opt-wrong'
                    } else if (selected) {
                      cls += ' opt-selected'
                    }
                    return (
                      <View
                        key={opt.key}
                        className={cls}
                        onClick={() => toggleOption(q, opt.key)}
                      >
                        <Text className='opt-key'>{opt.key}.</Text>
                        <View style={{ flex: 1 }}>
                          <InlineText text={opt.text} />
                        </View>
                      </View>
                    )
                  })}

                  <View className='row between' style={{ marginTop: '12px' }}>
                    <View
                      className='btn btn-secondary'
                      style={{ fontSize: '14px', padding: '8px 14px' }}
                      onClick={() => setRevealed((p) => ({ ...p, [q.id]: !p[q.id] }))}
                    >
                      {isRevealed ? '隐藏答案' : '查看答案'}
                    </View>
                    <View className='row gap-8'>
                      {index > 0 && (
                        <View
                          className='btn btn-secondary'
                          style={{ fontSize: '14px', padding: '8px 14px' }}
                          onClick={() => setIndex(index - 1)}
                        >
                          上一题
                        </View>
                      )}
                      {index < questions.length - 1 ? (
                        <View
                          className='btn btn-primary'
                          style={{ fontSize: '14px', padding: '8px 14px' }}
                          onClick={() => setIndex(index + 1)}
                        >
                          下一题
                        </View>
                      ) : (
                        <View
                          className='btn btn-primary'
                          style={{ fontSize: '14px', padding: '8px 14px' }}
                          onClick={handleSubmit}
                        >
                          交卷看分
                        </View>
                      )}
                    </View>
                  </View>

                  {isRevealed && (
                    <View className='card' style={{ marginTop: '12px', background: '#f8fafc' }}>
                      <View className='row between' style={{ marginBottom: '6px' }}>
                        <Text style={{ fontWeight: 600, color: '#16a34a' }}>
                          正确答案：{q.answer.join(', ')}
                        </Text>
                        <Text
                          style={{ color: '#2563eb', fontSize: '13px', fontWeight: 500 }}
                          onClick={() => toggleNotes(q)}
                        >
                          {noteHitsMap[q.id] !== undefined ? '收起笔记 ▲' : '查相关笔记 🔍'}
                        </Text>
                      </View>
                      {q.explanation ? (
                        <InlineText text={q.explanation} className='muted' />
                      ) : (
                        <Text className='muted'>暂无解析</Text>
                      )}
                      {noteHitsMap[q.id] !== undefined && (
                        <RelatedNotesPanel hits={noteHitsMap[q.id] || []} question={q} />
                      )}
                    </View>
                  )}
                </View>
              </ScrollView>
            </SwiperItem>
          )
        })}
      </Swiper>
    </View>
  )
}
