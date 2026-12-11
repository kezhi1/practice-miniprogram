import { describe, expect, it } from 'vitest'
import { parseMarkdown } from '../core/parser'
import { chunkMarkdownNote } from '../core/noteChunker'
import { searchNoteChunks } from '../core/search'
import { BUILTIN_PACKS } from './sampleBank'

describe('builtin exam packs', () => {
  it('包含英语四级(500题)、英语六级(800题)、计算机二级(80题)共1380题', () => {
    expect(BUILTIN_PACKS.map((p) => p.id)).toEqual(['cet4', 'cet6', 'ncre2'])
    expect(BUILTIN_PACKS.map((p) => p.questionCount)).toEqual([500, 800, 80])
  })

  it('每套内置题库解析 0 报错、题量准确、无重复题干、选项不重复且答案合法', () => {
    for (const pack of BUILTIN_PACKS) {
      const res = parseMarkdown(pack.getBankMd(), pack.bankFileName)
      const errors = res.issues.filter((i) => i.level === 'error')
      expect(errors, `${pack.id} 不应有解析错误`).toEqual([])
      expect(res.questions.length, `${pack.id} 题量应等于 ${pack.questionCount}`).toBe(
        pack.questionCount
      )
      expect(res.title).toBe(pack.title)

      const seenStems = new Set<string>()
      for (const q of res.questions) {
        const key = q.stem.trim().toLowerCase()
        expect(seenStems.has(key), `${pack.id} 存在重复题干: ${q.stem}`).toBe(false)
        seenStems.add(key)

        expect(q.options.length).toBeGreaterThanOrEqual(2)
        const uniqueOptTexts = new Set(q.options.map((o) => o.text.trim()))
        expect(uniqueOptTexts.size, `${pack.id} 存在重复选项: ${q.stem}`).toBe(q.options.length)

        expect(q.answer.length).toBeGreaterThanOrEqual(1)
        const optKeys = new Set(q.options.map((o) => o.key))
        for (const a of q.answer) {
          expect(optKeys.has(a), `${pack.id} 答案 ${a} 不在选项中: ${q.stem}`).toBe(true)
        }
        expect(q.explanation.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('每套内置配套笔记可正常切片并支持本地检索命中', () => {
    const sampleQueries: Record<string, string> = {
      cet4: 'preserve reserve conserve',
      cet6: 'complimentary complementary',
      ncre2: '二叉树 叶子结点 高内聚 低耦合',
    }

    for (const pack of BUILTIN_PACKS) {
      const parsed = chunkMarkdownNote(pack.noteMd, pack.noteFileName)
      expect(parsed.chunks.length, `${pack.id} 精讲笔记切片数应充足`).toBeGreaterThanOrEqual(18)
      expect(pack.noteMd, `${pack.id} 笔记不应包含小程序不支持的 Markdown 表格`).not.toMatch(/\|\s*---/)

      const chunks = parsed.chunks.map((c, idx) => ({
        ...c,
        id: `${pack.id}-${idx}`,
        noteId: pack.id,
        noteTitle: parsed.title,
      }))
      const hits = searchNoteChunks(sampleQueries[pack.id], chunks, 3)
      expect(hits.length, `${pack.id} 笔记检索应命中`).toBeGreaterThan(0)
    }
  })
})
