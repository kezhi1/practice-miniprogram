import { describe, it, expect } from 'vitest'
import { buildDocxConvertPrompt, buildRagExplainPrompt, NOTE_IMPORT_PROMPT } from './ragPrompt'
import type { Question } from './types'
import type { SearchHit } from './search'

const sampleQuestion: Question = {
  id: 'q1',
  bankId: 'b1',
  type: 'single',
  stem: 'TCP 三次握手中，第二次握手发送的标志位是什么？',
  options: [
    { key: 'A', text: 'SYN' },
    { key: 'B', text: 'SYN + ACK' },
  ],
  answer: ['B'],
  explanation: '',
  difficulty: 1,
  tags: [],
  wrongCount: 1,
  createdAt: 0,
  updatedAt: 0,
}

describe('ragPrompt', () => {
  it('builds RAG explain prompt with retrieved local note chunks', () => {
    const hits: SearchHit[] = [
      {
        score: 2.5,
        matchedTerms: ['TCP', '三次握手'],
        chunk: {
          id: 'c1',
          noteId: 'n1',
          noteTitle: '计算机网络',
          headingPath: '传输层 > TCP 连接管理',
          content: '第二次握手由服务端发送 SYN=1, ACK=1 报文段。',
          order: 0,
        },
      },
    ]

    const prompt = buildRagExplainPrompt(sampleQuestion, hits)
    expect(prompt).toContain('TCP 三次握手')
    expect(prompt).toContain('正确答案：B')
    expect(prompt).toContain('[笔记片段 1] 出处：传输层 > TCP 连接管理')
    expect(prompt).toContain('SYN=1, ACK=1')
  })

  it('builds fallback RAG prompt when no local notes matched', () => {
    const prompt = buildRagExplainPrompt(sampleQuestion, [])
    expect(prompt).toContain('本地笔记库暂未检索到相关段落')
  })

  it('builds docx convert prompt for note and bank', () => {
    const notePrompt = buildDocxConvertPrompt('第一章 概述', 'note')
    expect(notePrompt).toContain(NOTE_IMPORT_PROMPT)
    expect(notePrompt).toContain('第一章 概述')

    const bankPrompt = buildDocxConvertPrompt('1. 测试题', 'bank')
    expect(bankPrompt).toContain('1. 测试题')
  })
})
