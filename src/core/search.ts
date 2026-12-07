import type { Question } from './types'
import type { NoteChunk } from './noteChunker'

export interface SearchHit {
  chunk: NoteChunk
  score: number
  matchedTerms: string[]
}

/** 常见中文停用词 + 刷题题干高频套话，避免干扰检索 */
const STOP_WORDS = new Set([
  '的', '了', '是', '在', '和', '与', '或', '及', '为', '于', '中', '上', '下',
  '有', '不', '这', '那', '个', '之', '以', '对', '把', '被', '从', '到', '等',
  '下列', '关于', '说法', '正确', '错误', '属于', '哪些', '哪个', '以下', '叙述',
  '描述', '选项', '作用', '特点', '主要', '不是', '不能', '可以',
])

/**
 * 中英混合分词器（零外部词典依赖）：
 * - 英文/数字：按词切分并转小写（如 tcp、http、syn）
 * - 中文：提取双字 Bi-gram（精度高）+ 单字（兜底召回），过滤停用词
 */
export function tokenize(text: string): string[] {
  if (!text) return []
  const tokens: string[] = []
  const lower = text.toLowerCase()

  // 1. 英文/数字词元
  const enMatches = lower.match(/[a-z0-9_+#.-]{2,}/g)
  if (enMatches) {
    for (const w of enMatches) {
      if (!STOP_WORDS.has(w)) tokens.push(w)
    }
  }

  // 2. 连续中文片段 → Bi-gram + 单字
  const zhRuns = lower.match(/[\u4e00-\u9fa5]+/g)
  if (zhRuns) {
    for (const run of zhRuns) {
      if (run.length === 1) {
        if (!STOP_WORDS.has(run)) tokens.push(run)
        continue
      }
      for (let i = 0; i < run.length - 1; i++) {
        const bg = run.slice(i, i + 2)
        if (!STOP_WORDS.has(bg)) tokens.push(bg)
      }
      // 短词补充单字提高召回
      for (let i = 0; i < run.length; i++) {
        const ch = run[i]
        if (!STOP_WORDS.has(ch)) tokens.push(ch)
      }
    }
  }

  return tokens
}

/**
 * 基于 BM25（k1=1.5, b=0.75）+ 标题加权（2.0x）的本地检索引擎
 */
export function searchNoteChunks(
  query: string,
  chunks: NoteChunk[],
  topK = 3
): SearchHit[] {
  if (!query.trim() || chunks.length === 0) return []

  const queryTerms = Array.from(new Set(tokenize(query)))
  if (queryTerms.length === 0) return []

  const k1 = 1.5
  const b = 0.75
  const N = chunks.length

  // 预先统计每个 chunk 的词频（标题路径权重 2x，正文权重 1x）
  const docs = chunks.map((chunk) => {
    const headingTokens = tokenize(chunk.headingPath)
    const bodyTokens = tokenize(chunk.content)
    const tf = new Map<string, number>()

    for (const t of headingTokens) tf.set(t, (tf.get(t) ?? 0) + 2)
    for (const t of bodyTokens) tf.set(t, (tf.get(t) ?? 0) + 1)

    const length = headingTokens.length * 2 + bodyTokens.length
    return { chunk, tf, length }
  })

  const avgdl = docs.reduce((sum, d) => sum + d.length, 0) / Math.max(1, N)

  // 计算每个查询词的文档频率 DF
  const df = new Map<string, number>()
  for (const term of queryTerms) {
    let count = 0
    for (const d of docs) {
      if (d.tf.has(term)) count++
    }
    df.set(term, count)
  }

  const hits: SearchHit[] = []
  for (const d of docs) {
    let score = 0
    const matched: string[] = []
    for (const term of queryTerms) {
      const f = d.tf.get(term) ?? 0
      if (f === 0) continue
      const n = df.get(term) ?? 0
      // BM25 IDF（加 1 防止小语料库出现负值）
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5))
      const tfNorm = (f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.length) / Math.max(1, avgdl)))
      // 长度 >= 2 的词（英文词、中文双字词）信息量更大，额外加权
      const termBoost = term.length >= 2 ? 1.5 : 0.6
      score += idf * tfNorm * termBoost
      if (term.length >= 2) matched.push(term)
    }
    if (score > 0) {
      hits.push({
        chunk: d.chunk,
        score,
        matchedTerms: matched.slice(0, 5),
      })
    }
  }

  hits.sort((a, b) => b.score - a.score)
  return hits.slice(0, topK)
}

/** 根据题目构造检索查询（题干 + 正确选项文本 + 解析） */
export function buildQuestionQuery(q: Pick<Question, 'stem' | 'options' | 'answer' | 'explanation'>): string {
  const rightOptTexts = q.options
    .filter((o) => q.answer.includes(o.key))
    .map((o) => o.text)
    .join(' ')
  return `${q.stem} ${rightOptTexts} ${q.explanation || ''}`
}
