export type CompactItem =
  | [stem: string, options: [string, string, string, string], answer: 'A' | 'B' | 'C' | 'D', explanation: string]
  | [stem: string, options: [string, string], answer: 'A' | 'B', explanation: string, type: 'judge']

export type VocabEntry = [word: string, pos: string, meaning: string]

const KEYS = ['A', 'B', 'C', 'D'] as const

function simpleHash(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/**
 * 将紧凑词表 [word, pos, meaning] 确定性转换为标准 4 选 1 词义选择题：
 * - 优先从同词性词条中抽取 3 个不重复干扰项，提升辨析质量
 * - 正确选项位置按词条哈希均匀分布在 A/B/C/D
 */
export function buildVocabItems(entries: VocabEntry[], levelLabel: string): CompactItem[] {
  const byPos = new Map<string, VocabEntry[]>()
  for (const e of entries) {
    const arr = byPos.get(e[1]) || []
    arr.push(e)
    byPos.set(e[1], arr)
  }

  return entries.map(([word, pos, meaning], idx) => {
    const seed = simpleHash(`${levelLabel}:${word}:${idx}`)
    const samePos = byPos.get(pos) || entries
    const distractors: string[] = []
    const used = new Set<string>([meaning])

    const pickFrom = (pool: VocabEntry[], stepOffset: number) => {
      const len = pool.length
      if (len === 0) return
      const stride = (seed % Math.max(1, len - 1)) + 1
      let cursor = (seed + stepOffset) % len
      for (let tries = 0; tries < len && distractors.length < 3; tries++) {
        const cand = pool[cursor][2]
        if (!used.has(cand)) {
          used.add(cand)
          distractors.push(cand)
        }
        cursor = (cursor + stride) % len
      }
    }

    pickFrom(samePos, 7)
    if (distractors.length < 3) {
      pickFrom(entries, 13)
    }

    const ansIdx = seed % 4
    const opts: string[] = []
    let dIdx = 0
    for (let i = 0; i < 4; i++) {
      opts.push(i === ansIdx ? meaning : distractors[dIdx++])
    }

    const stem = `【${levelLabel}词汇】"${word}" (${pos}) 最贴切的中文意思是？`
    const explanation = `${word} (${pos})：${meaning}。`
    return [stem, opts as [string, string, string, string], KEYS[ansIdx], explanation]
  })
}

export function buildBankMarkdown(title: string, tags: string[], items: CompactItem[]): string {
  const header = `---\ntitle: ${title}\ntags: [${tags.join(', ')}]\n---\n\n`
  const body = items
    .map((item, idx) => {
      const [stem, opts, ans, exp, kind] = item
      const optLines = opts.map((t, i) => `- ${KEYS[i]}. ${t}`).join('\n')
      const typeLine = kind === 'judge' ? '\n> 类型：判断' : ''
      return `## ${idx + 1}. ${stem}\n${optLines}\n> 答案：${ans}${typeLine}\n> 解析：${exp}`
    })
    .join('\n\n')
  return header + body + '\n'
}
