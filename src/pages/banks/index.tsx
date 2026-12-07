import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import type { Bank } from '../../core/types'
import { parseMarkdown } from '../../core/parser'
import { chunkMarkdownNote } from '../../core/noteChunker'
import { WRONG_BANK_ID } from '../../core/draw'
import { storage, type HomeTipsConfig } from '../../services/storage'
import { SAMPLE_BANK_MD, SAMPLE_NOTE_MD } from '../../services/sampleBank'

const DAILY_QUOTES = [
  '积跬步，以至千里；刷百题，以破难关。',
  '凡事预则立，不预则废。',
  '书山有路勤为径，学海无涯苦作舟。',
  '温故而知新，可以为师矣。',
  '博观而约取，厚积而薄发。',
  '日拱一卒，功不唐捐。',
  '知行合一，止于至善。',
]

function getDaysLeft(dateStr: string): number | null {
  if (!dateStr) return null
  const parts = dateStr.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  const target = new Date(parts[0], parts[1] - 1, parts[2]).getTime()
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return Math.ceil((target - today) / 86400000)
}

interface BankRow {
  bank: Bank
  total: number
  attempts: number
  lastScore?: number
}

export default function BanksPage() {
  const [rows, setRows] = useState<BankRow[]>([])
  const [totalQuestions, setTotalQuestions] = useState(0)
  const [wrongCount, setWrongCount] = useState(0)
  const [noteCount, setNoteCount] = useState(0)
  const [tips, setTips] = useState<HomeTipsConfig>(() => storage.loadHomeTips())
  const [todayCount, setTodayCount] = useState(0)

  const reload = () => {
    const banks = storage.listBanks()
    setRows(
      banks.map((bank) => ({
        bank,
        ...storage.bankStats(bank.id),
      }))
    )
    const all = storage.listAllQuestions()
    setTotalQuestions(all.length)
    setWrongCount(all.filter((q) => q.wrongCount > 0).length)
    setNoteCount(storage.listNotes().length)
    setTips(storage.loadHomeTips())
    setTodayCount(storage.todayAnsweredCount())
  }

  useDidShow(() => {
    reload()
  })

  const handleImportSample = () => {
    const parsedBank = parseMarkdown(SAMPLE_BANK_MD, '计算机网络示例.md')
    const bankRes = storage.importBank({
      title: parsedBank.title,
      tags: parsedBank.tags,
      questions: parsedBank.questions,
    })
    const parsedNote = chunkMarkdownNote(SAMPLE_NOTE_MD, '计算机网络核心笔记.md')
    const noteRes = storage.importNote(parsedNote)
    reload()
    Taro.showToast({
      title: `已导入 ${bankRes.added} 题 + ${noteRes.chunkCount} 段笔记`,
      icon: 'success',
    })
  }

  return (
    <View className='page'>
      <View className='hero-card'>
        <View className='row between' style={{ marginBottom: '14px' }}>
          <View>
            <View className='brand-title' style={{ fontSize: '26px' }}>
              墨 · 题
            </View>
            <View style={{ fontSize: '12px', opacity: 0.78, marginTop: '3px', letterSpacing: '1px' }}>
              导入 Word / 文本 · 离线极速刷题
            </View>
          </View>
          <View
            style={{
              background: 'rgba(255,255,255,0.14)',
              padding: '5px 11px',
              borderRadius: '999px',
              fontSize: '12px',
            }}
            onClick={() => Taro.switchTab({ url: '/pages/notes/index' })}
          >
            笔记 {noteCount} 份 →
          </View>
        </View>

        <View className='row gap-8'>
          <View
            className='btn'
            style={{
              flex: 1.3,
              background: '#ffffff',
              color: '#111111',
              fontWeight: 600,
              padding: '11px 14px',
            }}
            onClick={() => Taro.navigateTo({ url: '/pages/import/index?kind=bank' })}
          >
            + 导入题库文档
          </View>
          <View
            className='btn'
            style={{
              flex: 1,
              background: 'rgba(255,255,255,0.14)',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.28)',
              padding: '11px 14px',
            }}
            onClick={() => Taro.navigateTo({ url: '/pages/import/index?kind=note' })}
          >
            + 导入笔记
          </View>
        </View>

        {(tips.showCountdown || tips.showDailyGoal || tips.showQuote) && (
          <View
            style={{
              marginTop: '14px',
              paddingTop: '12px',
              borderTop: '1px solid rgba(255,255,255,0.14)',
            }}
          >
            {(tips.showCountdown || tips.showDailyGoal) && (
              <View className='row gap-8' style={{ flexWrap: 'wrap', marginBottom: tips.showQuote ? '8px' : '0' }}>
                {tips.showCountdown && (
                  <View
                    style={{
                      background: 'rgba(255,255,255,0.12)',
                      padding: '4px 10px',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  >
                    {(() => {
                      const days = getDaysLeft(tips.examDate)
                      if (days === null) return `${tips.examName || '目标考试'} · 未设日期`
                      if (days > 0) return `距${tips.examName || '考试'} ${days} 天`
                      if (days === 0) return `${tips.examName || '考试'}就是今天，加油！`
                      return `${tips.examName || '考试'}已过 ${Math.abs(days)} 天`
                    })()}
                  </View>
                )}
                {tips.showDailyGoal && (
                  <View
                    style={{
                      background: 'rgba(255,255,255,0.12)',
                      padding: '4px 10px',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  >
                    今日 {todayCount} / {tips.dailyGoal} 题
                  </View>
                )}
              </View>
            )}
            {tips.showQuote && (
              <View
                className='serif-heading'
                style={{ fontSize: '12px', opacity: 0.82, fontWeight: 400 }}
              >
                “{DAILY_QUOTES[new Date().getDate() % DAILY_QUOTES.length]}”
              </View>
            )}
          </View>
        )}
      </View>

      <View className='stat-grid' style={{ marginBottom: '16px' }}>
        <View className='stat-box-light'>
          <View className='stat-num'>{rows.length}</View>
          <View className='muted'>题库</View>
        </View>
        <View className='stat-box-light'>
          <View className='stat-num'>{totalQuestions}</View>
          <View className='muted'>总题数</View>
        </View>
        <View
          className='stat-box-light'
          onClick={() => {
            if (wrongCount > 0) {
              Taro.navigateTo({ url: `/pages/quiz/index?source=${WRONG_BANK_ID}` })
            } else {
              Taro.switchTab({ url: '/pages/review/index' })
            }
          }}
        >
          <View className='stat-num' style={{ color: wrongCount > 0 ? '#b91c1c' : '#111111' }}>
            {wrongCount}
          </View>
          <View className='muted'>错题 →</View>
        </View>
      </View>

      <View className='section-header'>
        <Text className='title'>我的题库（{rows.length}）</Text>
        {rows.length > 0 && <Text className='muted'>点击开始刷题</Text>}
      </View>

      {rows.length === 0 ? (
        <View className='card empty'>
          <View style={{ fontWeight: 600, color: '#111111', marginBottom: '6px' }}>
            还没有题库
          </View>
          <View className='muted' style={{ marginBottom: '16px' }}>
            把 Word（.docx）或文本发给微信「文件传输助手」，点上方「+ 导入题库文档」即可开始；也可先导入示例体验
          </View>
          <View className='row gap-12' style={{ justifyContent: 'center' }}>
            <View className='btn btn-primary btn-sm' onClick={handleImportSample}>
              导入示例题库+笔记
            </View>
            <View
              className='btn btn-soft btn-sm'
              onClick={() => Taro.navigateTo({ url: '/pages/import/index?kind=bank' })}
            >
              导入自己的文档
            </View>
          </View>
        </View>
      ) : (
        rows.map(({ bank, total, attempts, lastScore }) => {
          const scorePct = lastScore ?? 0
          return (
            <View
              key={bank.id}
              className='card'
              onClick={() => Taro.navigateTo({ url: `/pages/bank-detail/index?id=${bank.id}` })}
            >
              <View className='row between' style={{ marginBottom: '6px' }}>
                <Text className='title'>{bank.title}</Text>
                <Text className='tag'>{total} 题</Text>
              </View>
              {bank.tags.length > 0 && (
                <View style={{ marginBottom: '6px' }}>
                  {bank.tags.map((t) => (
                    <Text key={t} className='tag'>
                      {t}
                    </Text>
                  ))}
                </View>
              )}
              <View className='progress-track'>
                <View className='progress-fill' style={{ width: `${attempts > 0 ? Math.max(scorePct, 6) : 0}%` }} />
              </View>
              <View className='row between'>
                <Text className='muted'>
                  {attempts > 0 ? `已练 ${attempts} 次 · 最近正确率 ${lastScore}%` : '尚未开始练习'}
                </Text>
                <Text className='accent-text' style={{ fontSize: '13px' }}>
                  开始刷题 →
                </Text>
              </View>
            </View>
          )
        })
      )}
    </View>
  )
}
