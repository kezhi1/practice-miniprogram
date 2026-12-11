import { useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { View, Text, Input } from '@tarojs/components'
import type { Bank, Question } from '../../core/types'
import { DRAW_MODE_LABEL, type DrawMode } from '../../core/draw'
import { bankToMarkdown } from '../../core/exportMd'
import { buildQuestionQuery, searchNoteChunks, type SearchHit } from '../../core/search'
import { storage } from '../../services/storage'
import { exportMarkdownFile } from '../../services/fileIO'
import InlineText from '../../components/InlineText'
import RelatedNotesPanel from '../../components/RelatedNotesPanel'

export default function BankDetailPage() {
  const router = useRouter()
  const bankId = router.params.id || ''
  const [bank, setBank] = useState<Bank | undefined>()
  const [questions, setQuestions] = useState<Question[]>([])
  const [drawMode, setDrawMode] = useState<DrawMode>(() => storage.loadDrawMode())
  const [quizLimit, setQuizLimit] = useState<number>(() => storage.loadQuizLimit())
  const [customLimitText, setCustomLimitText] = useState('')
  const [memorizeMode, setMemorizeMode] = useState(false)
  const [memorizePage, setMemorizePage] = useState(0)
  const [showAnswers, setShowAnswers] = useState(true)
  const [noteHitsMap, setNoteHitsMap] = useState<Record<string, SearchHit[] | undefined>>({})

  const reload = () => {
    setBank(storage.getBank(bankId))
    setQuestions(storage.listBankQuestions(bankId))
  }

  useDidShow(() => {
    reload()
  })

  if (!bank) {
    return (
      <View className='page'>
        <View className='card empty'>题库不存在或已被删除</View>
      </View>
    )
  }

  const handleMode = (m: DrawMode) => {
    setDrawMode(m)
    storage.saveDrawMode(m)
  }

  const handleExport = async () => {
    const md = bankToMarkdown(bank, questions)
    const result = await exportMarkdownFile(`${bank.title}.md`, md)
    Taro.showToast({
      title: result === 'shared' ? '已调起转发' : '已复制文本到剪贴板',
      icon: 'success',
    })
  }

  const handleDelete = async () => {
    const res = await Taro.showModal({
      title: '删除题库',
      content: `确定删除「${bank.title}」及全部 ${questions.length} 道题目吗？`,
      confirmColor: '#dc2626',
    })
    if (!res.confirm) return
    storage.deleteBank(bank.id)
    Taro.navigateBack()
  }

  const handleLimit = (n: number) => {
    setQuizLimit(n)
    setCustomLimitText('')
    storage.saveQuizLimit(n)
  }

  const effectiveLimit =
    questions.length === 0 ? 0 : Math.max(1, Math.min(quizLimit, questions.length))

  const startQuiz = (limit: number) => {
    if (questions.length === 0) return
    const finalLimit = Math.max(1, Math.min(limit, questions.length))
    Taro.navigateTo({
      url: `/pages/quiz/index?source=${bank.id}&limit=${finalLimit}&mode=${drawMode}`,
    })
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

  if (memorizeMode) {
    const pageSize = 30
    const totalPages = Math.max(1, Math.ceil(questions.length / pageSize))
    const safePage = Math.min(memorizePage, totalPages - 1)
    const startIdx = safePage * pageSize
    const pageQuestions = questions.slice(startIdx, startIdx + pageSize)

    const goPage = (next: number) => {
      setMemorizePage(next)
      Taro.pageScrollTo({ scrollTop: 0, duration: 150 })
    }

    return (
      <View className='page'>
        <View className='card' style={{ padding: '12px 14px' }}>
          <View className='row between'>
            <View>
              <Text className='title'>背题模式</Text>
              <View className='muted'>
                {bank.title} · 第 {startIdx + 1}-{startIdx + pageQuestions.length} / {questions.length} 题
              </View>
            </View>
            <View className='row gap-8'>
              <View
                className={`btn btn-sm ${showAnswers ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setShowAnswers((v) => !v)}
              >
                {showAnswers ? '隐藏答案' : '显示答案'}
              </View>
              <View
                className='btn btn-soft btn-sm'
                onClick={() => setMemorizeMode(false)}
              >
                返回
              </View>
            </View>
          </View>
        </View>

        {pageQuestions.map((q, idx) => {
          const globalIdx = startIdx + idx
          const showNotes = noteHitsMap[q.id] !== undefined
          return (
            <View key={q.id} className='card' style={{ padding: '14px' }}>
              <View style={{ marginBottom: '8px' }}>
                <Text className='tag' style={{ marginRight: '6px' }}>
                  {globalIdx + 1}
                </Text>
                <InlineText text={q.stem} />
              </View>

              <View style={{ marginBottom: '8px' }}>
                {q.options.map((opt) => {
                  const isCorrect = q.answer.includes(opt.key)
                  return (
                    <View
                      key={opt.key}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '8px',
                        marginBottom: '4px',
                        fontSize: '14px',
                        background: showAnswers && isCorrect ? '#f0fdf4' : '#fafaf9',
                        color: showAnswers && isCorrect ? '#15803d' : '#18181b',
                        fontWeight: showAnswers && isCorrect ? 600 : 400,
                        border:
                          showAnswers && isCorrect
                            ? '1px solid #86efac'
                            : '1px solid #f4f4f5',
                      }}
                    >
                      <Text className='opt-key'>{opt.key}.</Text>
                      <InlineText text={opt.text} />
                    </View>
                  )
                })}
              </View>

              {showAnswers && q.explanation && (
                <View
                  className='muted'
                  style={{
                    padding: '6px 10px',
                    background: '#fafaf9',
                    borderRadius: '8px',
                    marginBottom: '8px',
                  }}
                >
                  解析：{q.explanation}
                </View>
              )}

              <View className='row between' style={{ fontSize: '12px' }}>
                <Text className='accent-text' onClick={() => toggleNotes(q)}>
                  {showNotes ? '收起笔记 ▲' : '查相关笔记'}
                </Text>
                {showAnswers && (
                  <Text className='muted'>答案：{q.answer.join(', ')}</Text>
                )}
              </View>

              {showNotes && (
                <RelatedNotesPanel hits={noteHitsMap[q.id] || []} question={q} />
              )}
            </View>
          )
        })}

        {totalPages > 1 && (
          <View className='card' style={{ padding: '12px 14px' }}>
            <View className='row between'>
              <View
                className={`btn btn-sm ${safePage > 0 ? 'btn-soft' : 'btn-secondary'}`}
                onClick={() => safePage > 0 && goPage(safePage - 1)}
              >
                上一页
              </View>
              <Text className='muted'>
                第 {safePage + 1} / {totalPages} 页
              </Text>
              <View
                className={`btn btn-sm ${safePage < totalPages - 1 ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => safePage < totalPages - 1 && goPage(safePage + 1)}
              >
                下一页
              </View>
            </View>
          </View>
        )}
      </View>
    )
  }

  return (
    <View className='page'>
      <View className='card'>
        <Text className='title' style={{ display: 'block', marginBottom: '6px' }}>
          {bank.title}
        </Text>
        <View className='muted' style={{ marginBottom: '12px' }}>
          共 {questions.length} 题 · 单选 {questions.filter((q) => q.type === 'single').length} / 多选{' '}
          {questions.filter((q) => q.type === 'multiple').length} / 判断{' '}
          {questions.filter((q) => q.type === 'judge').length}
        </View>

        <Text className='muted' style={{ display: 'block', marginBottom: '8px' }}>
          抽题策略
        </Text>
        <View className='row gap-8' style={{ marginBottom: '16px' }}>
          {(['random', 'unseen', 'weak'] as DrawMode[]).map((m) => (
            <View
              key={m}
              className={`btn ${drawMode === m ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1, fontSize: '13px', padding: '8px 6px' }}
              onClick={() => handleMode(m)}
            >
              {DRAW_MODE_LABEL[m]}
            </View>
          ))}
        </View>

        <Text className='muted' style={{ display: 'block', marginBottom: '8px' }}>
          本次题量
        </Text>
        <View className='row gap-8' style={{ flexWrap: 'wrap', marginBottom: '10px' }}>
          {[10, 20, 30, 50].map((n) => {
            const active = customLimitText === '' && quizLimit === n
            return (
              <View
                key={n}
                className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1, minWidth: '54px' }}
                onClick={() => handleLimit(n)}
              >
                {n} 题
              </View>
            )
          })}
          <View
            className={`btn btn-sm ${customLimitText === '' && quizLimit >= questions.length && questions.length > 0 ? 'btn-primary' : 'btn-secondary'}`}
            style={{ flex: 1, minWidth: '54px' }}
            onClick={() => handleLimit(Math.max(1, questions.length))}
          >
            全部
          </View>
        </View>
        <View className='row gap-8' style={{ marginBottom: '16px' }}>
          <Input
            type='number'
            value={customLimitText}
            placeholder={`自定义题数（1 ~ ${Math.max(1, questions.length)}）`}
            onInput={(e) => {
              const val = e.detail.value.replace(/\D/g, '')
              setCustomLimitText(val)
              const parsed = Number(val)
              if (parsed >= 1) {
                setQuizLimit(parsed)
                storage.saveQuizLimit(parsed)
              }
            }}
            style={{
              flex: 1,
              border: '1px solid #e4e4e7',
              borderRadius: '10px',
              padding: '7px 12px',
              fontSize: '14px',
              background: '#fafaf9',
            }}
          />
        </View>

        <View className='row gap-8' style={{ marginBottom: '10px' }}>
          <View
            className='btn btn-primary btn-block'
            onClick={() => startQuiz(effectiveLimit)}
          >
            开始刷题（共 {effectiveLimit} 题）
          </View>
        </View>

        <View
          className='btn btn-soft btn-block'
          onClick={() => {
            if (questions.length === 0) return
            setMemorizePage(0)
            setMemorizeMode(true)
          }}
        >
          背题模式（速览答案与笔记）
        </View>
      </View>

      <View className='card'>
        <View className='row gap-8'>
          <View className='btn btn-secondary' style={{ flex: 1 }} onClick={handleExport}>
            导出 .md 备份
          </View>
          <View className='btn btn-danger' onClick={handleDelete}>
            删除题库
          </View>
        </View>
      </View>
    </View>
  )
}
