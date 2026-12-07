import { describe, expect, it } from 'vitest'
import { chunkMarkdownNote, type NoteChunk } from './noteChunker'
import { buildQuestionQuery, searchNoteChunks } from './search'

const SAMPLE_MD = `---
title: 计算机网络笔记
tags: [网络, 计网]
---

# 计算机网络

## 传输层

### TCP 三次握手
TCP 建立连接需要三次握手：第一次客户端发送 SYN，第二次服务端回复 SYN+ACK，第三次客户端发送 ACK 防止历史失效连接请求突然传到服务端。

### UDP 特点
UDP 是无连接的传输层协议，开销小、速度快，常用于 DNS 和实时音视频。

## 数据链路层

### 交换机与路由器
普通二层交换机工作在数据链路层，根据 MAC 地址转发数据帧；路由器工作在网络层，根据 IP 地址转发分组。
`

describe('noteChunker & BM25 search', () => {
  it('按标题层级切片并保留完整路径', () => {
    const parsed = chunkMarkdownNote(SAMPLE_MD)
    expect(parsed.title).toBe('计算机网络笔记')
    expect(parsed.tags).toEqual(['网络', '计网'])
    expect(parsed.chunks.length).toBe(3)
    expect(parsed.chunks[0].headingPath).toBe('计算机网络 > 传输层 > TCP 三次握手')
    expect(parsed.chunks[2].headingPath).toBe('计算机网络 > 数据链路层 > 交换机与路由器')
  })

  it('BM25 检索能精准召回对应知识点段落', () => {
    const parsed = chunkMarkdownNote(SAMPLE_MD)
    const chunks: NoteChunk[] = parsed.chunks.map((c, i) => ({
      id: `c-${i}`,
      noteId: 'n-1',
      noteTitle: parsed.title,
      ...c,
    }))

    const tcpHits = searchNoteChunks('TCP 三次握手第三次的作用是什么？', chunks, 2)
    expect(tcpHits.length).toBeGreaterThan(0)
    expect(tcpHits[0].chunk.headingPath).toContain('TCP 三次握手')

    const switchQuery = buildQuestionQuery({
      stem: '交换机工作在 OSI 模型的哪一层？',
      options: [
        { key: 'A', text: '数据链路层' },
        { key: 'B', text: '网络层' },
      ],
      answer: ['A'],
      explanation: '普通二层交换机根据 MAC 地址转发。',
    })
    const switchHits = searchNoteChunks(switchQuery, chunks, 2)
    expect(switchHits.length).toBeGreaterThan(0)
    expect(switchHits[0].chunk.headingPath).toContain('交换机与路由器')
  })
})
