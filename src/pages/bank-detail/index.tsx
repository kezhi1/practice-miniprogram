import { useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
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
  const [memorizeMode, setMemorizeMode] = useState(false)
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

  const startQuiz = (limit: number) => {
    if (questions.length === 0) return
    Taro.navigateTo({
      url: `/pages/quiz/index?source=${bank.id}&limit=${limit}&mode=${drawMode}`,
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
    return (
      <View className='page'>
        <View className='card' style={{ padding: '12px 14px' }}>
          <View className='row between'>
            <View>
              <Text className='title'>背题模式</Text>
              <View className='muted'>{bank.title} · 共 {questions.length} 题</View>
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

        {questions.map((q, idx) => {
          const showNotes = noteHitsMap[q.id] !== undefined
          return (
            <View key={q.id} className='card' style={{ padding: '14px' }}>
              <View style={{ marginBottom: '8px' }}>
                <Text className='tag' style={{ marginRight: '6px' }}>
                  {idx + 1}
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

        <View className='row gap-8' style={{ marginBottom: '10px' }}>
          <View className='btn btn-primary' style={{ flex: 1 }} onClick={() => startQuiz(50)}>
            抽 {Math.min(50, questions.length)} 题开刷
          </View>
          {questions.length > 50 && (
            <View
              className='btn btn-secondary'
              onClick={() => startQuiz(questions.length)}
            >
              全库刷
            </View>
          )}
        </View>

        <View
          className='btn btn-soft btn-block'
          onClick={() => {
            if (questions.length === 0) return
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
