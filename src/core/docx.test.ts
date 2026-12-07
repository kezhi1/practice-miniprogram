import { describe, expect, it } from 'vitest'
import { extractTextFromDocumentXml, splitTextForAI } from './docx'

describe('docx XML text extraction', () => {
  it('能正确提取 word/document.xml 中的段落与实体字符', () => {
    const xml = `
      <w:document>
        <w:body>
          <w:p><w:r><w:t>1. TCP &amp; UDP 的区别是什么？</w:t></w:r></w:p>
          <w:p><w:r><w:t>A. TCP 面向连接</w:t></w:r></w:p>
          <w:p><w:r><w:t>B. UDP 面向连接</w:t></w:r></w:p>
          <w:p><w:r><w:t>答案：A</w:t></w:r></w:p>
        </w:body>
      </w:document>
    `
    const text = extractTextFromDocumentXml(xml)
    expect(text).toContain('1. TCP & UDP 的区别是什么？')
    expect(text).toContain('A. TCP 面向连接')
    expect(text).toContain('答案：A')
  })

  it('能正确处理同一段落内的多个 run、软换行(<w:br/>)与制表符(<w:tab/>)', () => {
    const xml = `
      <w:document>
        <w:body>
          <w:p>
            <w:r><w:t>2. </w:t></w:r>
            <w:r><w:t>下列哪个协议</w:t></w:r>
            <w:r><w:t>属于应用层？</w:t></w:r>
            <w:r><w:br/></w:r>
            <w:r><w:t>A. HTTP</w:t><w:tab/><w:t>B. IP</w:t></w:r>
          </w:p>
        </w:body>
      </w:document>
    `
    const text = extractTextFromDocumentXml(xml)
    expect(text).toBe('2. 下列哪个协议属于应用层？\nA. HTTP\tB. IP')
  })

  it('能正确解码数字 XML 实体并跳过空段落', () => {
    const xml = `
      <w:document>
        <w:body>
          <w:p></w:p>
          <w:p><w:r><w:t>x &#60; 10 &#x26; y &#62; 0</w:t></w:r></w:p>
        </w:body>
      </w:document>
    `
    expect(extractTextFromDocumentXml(xml)).toBe('x < 10 & y > 0')
    expect(extractTextFromDocumentXml('')).toBe('')
  })

  it('按段落边界切分长文本', () => {
    const longText = Array.from({ length: 20 }, (_, i) => `第${i + 1}题：这是一个测试题目内容`).join('\n')
    const batches = splitTextForAI(longText, 100)
    expect(batches.length).toBeGreaterThan(1)
    expect(batches.every((b) => b.length <= 120)).toBe(true)
  })
})
