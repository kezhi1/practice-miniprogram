import { useMemo, useState } from 'react'
import Taro, { useDidShow, useLoad } from '@tarojs/taro'
import { View, Text, Textarea, Input } from '@tarojs/components'
import { parseMarkdown } from '../../core/parser'
import { chunkMarkdownNote } from '../../core/noteChunker'
import { AI_IMPORT_PROMPT } from '../../core/importPrompt'
import { buildDocxConvertPrompt, NOTE_IMPORT_PROMPT } from '../../core/ragPrompt'
import { storage } from '../../services/storage'
import { BUILTIN_PACKS, type BuiltinPack } from '../../services/sampleBank'
import { pickDocxFromWeChat, pickMarkdownFromWeChat } from '../../services/fileIO'

type ImportKind = 'bank' | 'note'

export default function ImportPage() {
  const [kind, setKind] = useState<ImportKind>('bank')
  const [raw, setRaw] = useState('')
  const [fileName, setFileName] = useState('')
  const [customTitle, setCustomTitle] = useState('')
  const [docxStatus, setDocxStatus] = useState('')
  const [showGuide, setShowGuide] = useState(false)
  const [importedBankTitles, setImportedBankTitles] = useState<string[]>([])
  const [importedNoteTitles, setImportedNoteTitles] = useState<string[]>([])

  const refreshImported = () => {
    setImportedBankTitles(storage.listBanks().map((b) => b.title))
    setImportedNoteTitles(storage.listNotes().map((n) => n.title))
  }

  useLoad((params) => {
    if (params?.kind === 'note' || params?.kind === 'bank') {
      setKind(params.kind)
    }
    refreshImported()
  })

  useDidShow(() => {
    refreshImported()
  })

  const handleImportBuiltin = (pack: BuiltinPack) => {
    if (kind === 'note') {
      const parsed = chunkMarkdownNote(pack.noteMd, pack.noteFileName)
      const existsNote = storage.listNotes().some((n) => n.title === parsed.title)
      if (existsNote) {
        Taro.showToast({ title: `「${pack.shortTitle}」笔记已在库中`, icon: 'none' })
        return
      }
      const res = storage.importNote(parsed)
      refreshImported()
      Taro.showToast({
        title: `已导入「${pack.shortTitle}」笔记（${res.chunkCount} 片段）`,
        icon: 'none',
      })
      return
    }

    const existingBank = storage.listBanks().find((b) => b.title === pack.title)
    if (existingBank) {
      Taro.showToast({ title: `「${pack.shortTitle}」已在题库中`, icon: 'none' })
      return
    }

    const parsedBank = parseMarkdown(pack.getBankMd(), pack.bankFileName)
    const bankRes = storage.importBank({
      title: parsedBank.title,
      tags: parsedBank.tags,
      questions: parsedBank.questions,
    })
    const parsedNote = chunkMarkdownNote(pack.noteMd, pack.noteFileName)
    const existsNote = storage.listNotes().some((n) => n.title === parsedNote.title)
    const noteRes = existsNote ? { chunkCount: 0 } : storage.importNote(parsedNote)
    refreshImported()
    Taro.showToast({
      title:
        noteRes.chunkCount > 0
          ? `已导入 ${bankRes.added} 题 + ${noteRes.chunkCount} 段笔记`
          : `已导入 ${bankRes.added} 题`,
      icon: 'success',
    })
  }

  const parsedBank = useMemo(() => {
    if (kind !== 'bank' || !raw.trim()) return null
    return parseMarkdown(raw, fileName || undefined)
  }, [kind, raw, fileName])

  const parsedNote = useMemo(() => {
    if (kind !== 'note' || !raw.trim()) return null
    return chunkMarkdownNote(raw, fileName || undefined)
  }, [kind, raw, fileName])

  const handlePickWeChat = async () => {
    try {
      const file = await pickMarkdownFromWeChat()
      if (!file) return
      setFileName(file.name)
      setRaw(file.content)
      Taro.showToast({ title: `已读取 ${file.name}`, icon: 'none' })
    } catch {
      Taro.showToast({ title: '读取文件失败，请确认是 .md 文本', icon: 'none' })
    }
  }

  const handlePickDocx = async () => {
    try {
      const file = await pickDocxFromWeChat()
      if (!file) return
      setFileName(file.name.replace(/\.docx$/i, '.md'))
      setRaw(file.text)
      const prompt = buildDocxConvertPrompt(file.text, kind)
      await Taro.setClipboardData({ data: prompt })
      setDocxStatus(`已提取 ${file.name} 文本，并自动复制「整理指令 + 原文」，可粘贴到外部 AI 整理后再粘贴回来。`)
      Taro.showToast({ title: '已提取文本并复制整理指令', icon: 'none' })
    } catch (err: unknown) {
      setDocxStatus('')
      const msg = err instanceof Error ? err.message : 'Word 导入失败'
      Taro.showToast({ title: msg, icon: 'none' })
    }
  }

  const handleCopyPrompt = async () => {
    const data = raw.trim()
      ? buildDocxConvertPrompt(raw, kind)
      : kind === 'bank'
        ? AI_IMPORT_PROMPT
        : NOTE_IMPORT_PROMPT
    await Taro.setClipboardData({ data })
    Taro.showToast({
      title: raw.trim() ? '已复制「整理指令 + 当前文本」' : '整理提示词已复制',
      icon: 'success',
    })
  }

  const handleImport = () => {
    if (kind === 'bank') {
      if (!parsedBank || parsedBank.questions.length === 0) {
        Taro.showToast({ title: '没有可导入的题目', icon: 'none' })
        return
      }
      const res = storage.importBank({
        title: customTitle.trim() || parsedBank.title,
        tags: parsedBank.tags,
        questions: parsedBank.questions,
      })
      Taro.showToast({
        title: `成功导入 ${res.added} 题${res.skipped > 0 ? `（跳过重复 ${res.skipped}）` : ''}`,
        icon: 'success',
      })
      setTimeout(() => Taro.navigateBack(), 600)
      return
    }

    if (!parsedNote || parsedNote.chunks.length === 0) {
      Taro.showToast({ title: '没有可切片的笔记内容', icon: 'none' })
      return
    }
    const res = storage.importNote({
      ...parsedNote,
      title: customTitle.trim() || parsedNote.title,
    })
    Taro.showToast({
      title: `已导入笔记（切分为 ${res.chunkCount} 个知识片段）`,
      icon: 'success',
    })
    setTimeout(() => Taro.navigateBack(), 600)
  }

  return (
    <View className='page'>
      <View className='card'>
        <View className='row gap-8'>
          <View
            className={`btn ${kind === 'bank' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ flex: 1 }}
            onClick={() => setKind('bank')}
          >
            导入为题库
          </View>
          <View
            className={`btn ${kind === 'note' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ flex: 1 }}
            onClick={() => setKind('note')}
          >
            导入为笔记
          </View>
        </View>
      </View>

      <View className='card'>
        <View className='row between' style={{ marginBottom: '4px' }}>
          <Text className='title'>
            {kind === 'bank' ? '内置精选免费题库' : '内置精选学习笔记'}
          </Text>
          <Text className='muted'>按需点选导入</Text>
        </View>
        <View className='muted' style={{ marginBottom: '12px' }}>
          {kind === 'bank'
            ? '无需准备文件，点选即可直接导入题库与配套本地笔记'
            : '点选即可直接导入配套考点速记笔记，刷题时离线秒查'}
        </View>
        {BUILTIN_PACKS.map((pack) => {
          const isImported =
            kind === 'bank'
              ? importedBankTitles.includes(pack.title)
              : importedNoteTitles.some((t) => pack.noteMd.includes(`title: ${t}`))
          return (
            <View
              key={pack.id}
              style={{
                padding: '11px 12px',
                borderRadius: '12px',
                background: '#fafaf9',
                border: '1px solid #e4e4e7',
                marginBottom: '8px',
              }}
            >
              <View className='row between' style={{ marginBottom: '4px' }}>
                <View className='row gap-8'>
                  <Text className='subtitle'>{pack.shortTitle}</Text>
                  <Text className='tag'>{pack.questionCount} 题</Text>
                </View>
                <View
                  className={`btn btn-sm ${isImported ? 'btn-secondary' : 'btn-primary'}`}
                  style={{ padding: '5px 12px' }}
                  onClick={() => handleImportBuiltin(pack)}
                >
                  {isImported ? '已导入' : kind === 'bank' ? '导入' : '导入笔记'}
                </View>
              </View>
              <View className='muted' style={{ fontSize: '12px' }}>
                {pack.desc}
              </View>
            </View>
          )
        })}
      </View>

      <View className='card' style={{ background: '#fafaf9', borderColor: '#d4d4d8' }}>
        <View className='row between' onClick={() => setShowGuide((v) => !v)}>
          <Text className='subtitle' style={{ color: '#111111' }}>
            不懂 .md 格式？3 步导入 Word / 任意文本
          </Text>
          <Text className='accent-text' style={{ fontSize: '12px' }}>
            {showGuide ? '收起 ▲' : '展开 ▼'}
          </Text>
        </View>
        {showGuide && (
          <View style={{ marginTop: '8px', fontSize: '13px', color: '#334155', lineHeight: 1.7 }}>
            <View>1. 把 Word（.docx）或资料发给微信「文件传输助手」</View>
            <View>2. 点下方「选 Word 文档」自动提取文字并复制整理指令，发给豆包 / DeepSeek / Kimi 整理</View>
            <View>3. 把 AI 回复的内容粘贴到下方输入框，即可一键导入</View>
            <View className='muted' style={{ marginTop: '4px' }}>
              小贴士：.md 其实就是普通纯文本文件，完全不需要自己学格式。
            </View>
          </View>
        )}
      </View>

      <View className='card'>
        <Text className='title' style={{ display: 'block', marginBottom: '8px' }}>
          方式一：从微信聊天导入文档
        </Text>
        <View className='muted' style={{ marginBottom: '12px' }}>
          {kind === 'bank'
            ? '支持 Word（.docx）自动提取文字，或直接导入已整理好的纯文本文件（.md / .txt）。'
            : '支持 Word（.docx）或纯文本笔记（.md / .txt），导入后自动切分知识片段，刷题离线秒查。'}
        </View>
        <View className='row gap-8' style={{ marginBottom: '8px' }}>
          <View className='btn btn-primary btn-sm' style={{ flex: 1 }} onClick={handlePickDocx}>
            选 Word 文档 (.docx)
          </View>
          <View className='btn btn-soft btn-sm' style={{ flex: 1 }} onClick={handlePickWeChat}>
            选文本文件 (.md/.txt)
          </View>
        </View>
        {docxStatus ? (
          <View style={{ color: '#111111', fontSize: '13px', marginBottom: '8px' }}>
            {docxStatus}
          </View>
        ) : null}
        <View className='btn btn-secondary btn-block btn-sm' onClick={handleCopyPrompt}>
          {raw.trim()
            ? '复制「整理指令 + 当前文本」（发给 AI 排版）'
            : kind === 'bank'
              ? '复制题库整理指令（发给豆包 / DeepSeek 等 AI）'
              : '复制笔记整理指令（发给豆包 / DeepSeek 等 AI）'}
        </View>
        <View
          style={{
            marginTop: '10px',
            padding: '8px 10px',
            borderRadius: '8px',
            background: '#fafaf9',
            border: '1px solid #e4e4e7',
            fontSize: '12px',
            color: '#52525b',
            lineHeight: 1.5,
          }}
        >
          提示：若直接解析失败或漏题，请点上方按钮复制原文与指令，交给豆包 / DeepSeek / Kimi 重新排版后再粘贴回来导入。
        </View>
      </View>

      <View className='card'>
        <Text className='title' style={{ display: 'block', marginBottom: '8px' }}>
          方式二：直接粘贴整理好的文本
        </Text>
        <Input
          placeholder={kind === 'bank' ? '题库名称（留空则自动识别）' : '笔记名称（留空则自动识别）'}
          value={customTitle}
          onInput={(e) => setCustomTitle(e.detail.value)}
          style={{
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '8px 10px',
            marginBottom: '10px',
          }}
        />
        <Textarea
          value={raw}
          onInput={(e) => setRaw(e.detail.value)}
          maxlength={-1}
          placeholder={kind === 'bank' ? '在此粘贴 Markdown 题目内容...' : '在此粘贴 Markdown 笔记内容...'}
          style={{
            width: '100%',
            minHeight: '160px',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '10px',
            boxSizing: 'border-box',
          }}
        />
      </View>

      {kind === 'bank' && parsedBank && (
        <View className='card'>
          <View className='row between' style={{ marginBottom: '8px' }}>
            <Text className='title'>解析预览</Text>
            <Text style={{ color: '#111111', fontWeight: 600 }}>
              {parsedBank.questions.length} 题可导入
            </Text>
          </View>
          <View className='muted' style={{ marginBottom: '8px' }}>
            识别标题：{customTitle.trim() || parsedBank.title}
          </View>
          {(parsedBank.questions.length === 0 || parsedBank.issues.length > 0) && (
            <View
              style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '10px',
                padding: '10px 12px',
                marginBottom: '10px',
              }}
            >
              {parsedBank.issues.length > 0 && (
                <View style={{ color: '#b91c1c', fontSize: '13px', marginBottom: '6px' }}>
                  发现 {parsedBank.issues.length} 处格式问题（第 {parsedBank.issues[0].line} 行：
                  {parsedBank.issues[0].message}）
                </View>
              )}
              <View style={{ color: '#52525b', fontSize: '12px', marginBottom: '8px' }}>
                解析不完整？可一键复制当前内容与整理指令，让 AI 重新排版后再粘贴回来。
              </View>
              <View className='btn btn-soft btn-sm btn-block' onClick={handleCopyPrompt}>
                复制给 AI 重新排版
              </View>
            </View>
          )}
          <View
            className={`btn btn-block ${parsedBank.questions.length > 0 ? 'btn-primary' : 'btn-secondary'}`}
            onClick={handleImport}
          >
            导入 {parsedBank.questions.length} 题
          </View>
        </View>
      )}

      {kind === 'note' && parsedNote && (
        <View className='card'>
          <View className='row between' style={{ marginBottom: '8px' }}>
            <Text className='title'>切片预览</Text>
            <Text style={{ color: '#111111', fontWeight: 600 }}>
              {parsedNote.chunks.length} 个知识片段
            </Text>
          </View>
          <View className='muted' style={{ marginBottom: '10px' }}>
            笔记标题：{customTitle.trim() || parsedNote.title}
          </View>
          <View
            className={`btn btn-block ${parsedNote.chunks.length > 0 ? 'btn-primary' : 'btn-secondary'}`}
            onClick={handleImport}
          >
            导入笔记（{parsedNote.chunks.length} 片段）
          </View>
        </View>
      )}
    </View>
  )
}
