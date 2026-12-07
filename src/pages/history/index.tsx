import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View, Text, Switch, Input, Picker } from '@tarojs/components'
import type { Session } from '../../core/types'
import { storage, type FontScale, type HomeTipsConfig } from '../../services/storage'

const FS_LABELS: Record<FontScale, string> = {
  sm: '小',
  md: '中',
  lg: '大',
}

const GOAL_OPTIONS = [20, 30, 50, 100]

export default function HistoryPage() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [fontScale, setFontScale] = useState<FontScale>(() => storage.loadFontScale())
  const [tips, setTips] = useState<HomeTipsConfig>(() => storage.loadHomeTips())
  const [showSettings, setShowSettings] = useState(false)
  const [stats, setStats] = useState({ banks: 0, questions: 0, notes: 0 })

  useDidShow(() => {
    setSessions(storage.listSessions())
    setFontScale(storage.loadFontScale())
    setTips(storage.loadHomeTips())
    setStats({
      banks: storage.listBanks().length,
      questions: storage.listAllQuestions().length,
      notes: storage.listNotes().length,
    })
  })

  const changeScale = (s: FontScale) => {
    storage.saveFontScale(s)
    setFontScale(s)
    Taro.showToast({ title: `字号已设为「${FS_LABELS[s]}」`, icon: 'none' })
  }

  const updateTips = (patch: Partial<HomeTipsConfig>) => {
    setTips((prev) => {
      const next = { ...prev, ...patch }
      storage.saveHomeTips(next)
      return next
    })
  }

  return (
    <View className='page'>
      <View className='card'>
        <View className='row between' style={{ marginBottom: '12px' }}>
          <View>
            <Text className='title'>墨·题 学习档案</Text>
            <View className='muted'>数据 100% 存储在本机，离线可用</View>
          </View>
          <View
            className='btn btn-soft btn-sm'
            onClick={() => setShowSettings((v) => !v)}
          >
            {showSettings ? '完成' : '首页设置'}
          </View>
        </View>
        <View className='stat-grid'>
          <View className='stat-box-light'>
            <View className='stat-num accent-text'>{stats.banks}</View>
            <View className='muted'>题库</View>
          </View>
          <View className='stat-box-light'>
            <View className='stat-num accent-text'>{stats.questions}</View>
            <View className='muted'>总题数</View>
          </View>
          <View className='stat-box-light'>
            <View className='stat-num accent-text'>{stats.notes}</View>
            <View className='muted'>笔记</View>
          </View>
        </View>
      </View>

      {showSettings && (
        <View className='card' style={{ borderColor: '#111111' }}>
          <Text className='title' style={{ display: 'block', marginBottom: '4px' }}>
            首页小挂件（自选）
          </Text>
          <View className='muted' style={{ marginBottom: '12px' }}>
            按需开启，关闭后首页保持极简
          </View>

          <View className='row between' style={{ padding: '8px 0', borderBottom: '1px solid #f4f4f5' }}>
            <View>
              <Text className='subtitle'>考前倒计时</Text>
              <View className='muted'>在首页显示距离考试天数</View>
            </View>
            <Switch
              color='#111111'
              checked={tips.showCountdown}
              onChange={(e) => updateTips({ showCountdown: e.detail.value })}
            />
          </View>

          {tips.showCountdown && (
            <View style={{ padding: '10px 0', borderBottom: '1px solid #f4f4f5' }}>
              <Input
                value={tips.examName}
                placeholder='考试名称（如：期末考、软考）'
                onInput={(e) => updateTips({ examName: e.detail.value })}
                style={{
                  border: '1px solid #e4e4e7',
                  borderRadius: '8px',
                  padding: '7px 10px',
                  marginBottom: '8px',
                  fontSize: '14px',
                }}
              />
              <Picker
                mode='date'
                value={tips.examDate || '2026-12-31'}
                onChange={(e) => updateTips({ examDate: e.detail.value })}
              >
                <View
                  className='row between'
                  style={{
                    border: '1px solid #e4e4e7',
                    borderRadius: '8px',
                    padding: '7px 10px',
                    fontSize: '14px',
                  }}
                >
                  <Text className='muted'>考试日期</Text>
                  <Text className='accent-text'>{tips.examDate || '点击选择日期 →'}</Text>
                </View>
              </Picker>
            </View>
          )}

          <View className='row between' style={{ padding: '8px 0', borderBottom: '1px solid #f4f4f5' }}>
            <View>
              <Text className='subtitle'>今日刷题目标</Text>
              <View className='muted'>在首页显示今日已完成题数进度</View>
            </View>
            <Switch
              color='#111111'
              checked={tips.showDailyGoal}
              onChange={(e) => updateTips({ showDailyGoal: e.detail.value })}
            />
          </View>

          {tips.showDailyGoal && (
            <View className='row gap-8' style={{ padding: '10px 0', borderBottom: '1px solid #f4f4f5' }}>
              {GOAL_OPTIONS.map((n) => (
                <View
                  key={n}
                  className={`btn btn-sm ${tips.dailyGoal === n ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ flex: 1 }}
                  onClick={() => updateTips({ dailyGoal: n })}
                >
                  {n} 题
                </View>
              ))}
            </View>
          )}

          <View className='row between' style={{ paddingTop: '8px' }}>
            <View>
              <Text className='subtitle'>每日书卷一句</Text>
              <View className='muted'>首页展示一句极简备考格言</View>
            </View>
            <Switch
              color='#111111'
              checked={tips.showQuote}
              onChange={(e) => updateTips({ showQuote: e.detail.value })}
            />
          </View>
        </View>
      )}

      <View className='card'>
        <View className='row between'>
          <View>
            <Text className='subtitle'>答题字号</Text>
            <View className='muted'>调整题目与解析显示大小</View>
          </View>
          <View className='row gap-8'>
            {(['sm', 'md', 'lg'] as FontScale[]).map((s) => (
              <View
                key={s}
                className={`btn btn-sm ${fontScale === s ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => changeScale(s)}
              >
                {FS_LABELS[s]}
              </View>
            ))}
          </View>
        </View>
      </View>

      <View className='section-header'>
        <Text className='title'>练习历史（{sessions.length}）</Text>
        {sessions.length > 0 && <Text className='muted'>点击查看详情</Text>}
      </View>

      {sessions.length === 0 ? (
        <View className='card empty'>还没有练习记录，去首页挑一个题库开始吧</View>
      ) : (
        sessions.map((s) => {
          const pct = s.total > 0 ? Math.round((s.score / s.total) * 100) : 0
          return (
            <View
              key={s.id}
              className='card'
              onClick={() => Taro.navigateTo({ url: `/pages/result/index?sessionId=${s.id}` })}
            >
              <View className='row between'>
                <Text className='subtitle'>{s.bankTitle}</Text>
                <Text style={{ fontWeight: 700, color: pct >= 60 ? '#111111' : '#b91c1c' }}>
                  {pct}%
                </Text>
              </View>
              <View className='row between' style={{ marginTop: '6px' }}>
                <Text className='muted'>
                  答对 {s.score} / {s.total} 题
                </Text>
                <Text className='muted'>
                  {new Date(s.finishedAt).toLocaleDateString()}
                </Text>
              </View>
            </View>
          )
        })
      )}
    </View>
  )
}
