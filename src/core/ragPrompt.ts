import type { Question } from './types'
import type { SearchHit } from './search'
import { AI_IMPORT_PROMPT } from './importPrompt'

export const NOTE_IMPORT_PROMPT =
  '请将下面这段学习资料（可能来自 Word 文档提取的纯文本，请自动去除页码、页眉页脚和多余空行）整理为结构清晰的笔记，使用合理的 # / ## / ### 标题层级和要点列表，保留关键概念、定义与易错点，不要用代码块包裹，只输出整理后的正文：'

/**
 * 构建「本地 RAG 错题讲解」提示词：
 * 把题目 + 选项 + 正确答案 + 本地 BM25 召回的笔记片段拼装好，供用户一键复制到外部 AI 工具提问。
 */
export function buildRagExplainPrompt(q: Question, hits: SearchHit[]): string {
  const optionsText = q.options.map((o) => `${o.key}. ${o.text}`).join('\n')
  const contextText =
    hits.length > 0
      ? hits
          .map(
            (h, idx) =>
              `[笔记片段 ${idx + 1}] 出处：${h.chunk.headingPath}\n${h.chunk.content}`
          )
          .join('\n\n')
      : '（本地笔记库暂未检索到相关段落，请直接基于专业知识简洁讲解）'

  return [
    '你是一位简洁高效的刷题助教。请优先结合我提供的【参考笔记片段】来讲解下面这道题，指出为什么选正确答案、干扰项错在哪，并引用笔记出处；控制在 200 字以内，条理清晰。',
    '',
    '【题目】',
    q.stem,
    optionsText,
    `正确答案：${q.answer.join(', ')}`,
    '',
    '【参考笔记片段】',
    contextText,
  ]
    .filter((line) => line !== undefined)
    .join('\n')
}

/**
 * 构建「Word 纯文本转 Markdown」提示词，供用户复制到外部 AI 工具整理后再粘贴回小程序导入。
 */
export function buildDocxConvertPrompt(rawText: string, kind: 'bank' | 'note'): string {
  const instruction = kind === 'note' ? NOTE_IMPORT_PROMPT : AI_IMPORT_PROMPT
  return `${instruction}\n\n---\n\n${rawText.trim()}`
}
