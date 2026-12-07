import Taro, { useRouter } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import { storage } from '../../services/storage'
import InlineText from '../../components/InlineText'

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  const s = new Set(a)
  return b.every((x) => s.has(x))
}

export default function ResultPage() {
  const router = useRouter()
  const sessionId = router.params.sessionId || ''
  const session = storage.getSession(sessionId)

  if (!session) {
    return (
      <View className='page'>
        <View className='card empty'>未找到该次练习记录</View>
      </View>
    )
  }

  const allQuestions = new Map(storage.listAllQuestions().map((q) => [q.id, q]))
  const pct = session.total > 0 ? Math.round((session.score / session.total) * 100) : 0

  return (
    <View className='page'>
      <View className='card' style={{ textAlign: 'center', padding: '24px 16px' }}>
        <View className='muted'>{session.bankTitle}</View>
        <View
          style={{
            fontSize: '42px',
            fontWeight: 700,
            color: pct >= 60 ? '#16a34a' : '#dc2626',
            margin: '8px 0',
          }}
        >
          {pct}%
        </View>
        <View className='muted' style={{ marginBottom: '16px' }}>
          答对 {session.score} / {session.total} 题
        </View>
        <View
          className='btn btn-primary btn-block'
          onClick={() => Taro.switchTab({ url: '/pages/banks/index' })}
        >
          返回题库首页
        </View>
      </View>

      {session.questionIds.map((qid, idx) => {
        const q = allQuestions.get(qid)
        if (!q) return null
        const chosen = session.answers[qid] || []
        const correct = sameSet(chosen, q.answer)
        return (
          <View key={qid} className='card'>
            <View className='row between' style={{ marginBottom: '6px' }}>
              <Text className='muted'>第 {idx + 1} 题</Text>
              <Text style={{ color: correct ? '#16a34a' : '#dc2626', fontWeight: 600 }}>
                {correct ? '答对' : '答错'}
              </Text>
            </View>
            <InlineText text={q.stem} />
            <View className='muted' style={{ marginTop: '8px' }}>
              你的答案：{chosen.length > 0 ? chosen.join(', ') : '未作答'} · 正确答案：
              {q.answer.join(', ')}
            </View>
            {q.explanation && (
              <View className='muted' style={{ marginTop: '4px' }}>
                解析：{q.explanation}
              </View>
            )}
          </View>
        )
      })}
    </View>
  )
}
