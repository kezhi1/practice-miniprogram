import { useMemo, useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View, Text, Input } from '@tarojs/components'
import type { NoteChunk, NoteDoc } from '../../core/noteChunker'
import { searchNoteChunks } from '../../core/search'
import { storage } from '../../services/storage'
import InlineText from '../../components/InlineText'
import RelatedNotesPanel from '../../components/RelatedNotesPanel'

export default function NotesPage() {
  const [notes, setNotes] = useState<NoteDoc[]>([])
  const [allChunks, setAllChunks] = useState<NoteChunk[]>([])
  const [query, setQuery] = useState('')
  const [readingNote, setReadingNote] = useState<NoteDoc | null>(null)
  const [inNoteQuery, setInNoteQuery] = useState('')

  const reload = () => {
    const nextNotes = storage.listNotes()
    setNotes(nextNotes)
    setAllChunks(storage.listAllNoteChunks())
    setReadingNote((cur) => (cur && nextNotes.some((n) => n.id === cur.id) ? cur : null))
  }

  useDidShow(() => {
    reload()
  })

  const totalChunks = useMemo(
    () => notes.reduce((sum, n) => sum + n.chunkCount, 0),
    [notes]
  )

  const searchHits = useMemo(() => {
    if (!query.trim()) return []
    return searchNoteChunks(query, allChunks, 8)
  }, [query, allChunks])

  const readingChunks = useMemo(() => {
    if (!readingNote) return []
    const list = allChunks
      .filter((c) => c.noteId === readingNote.id)
      .sort((a, b) => a.order - b.order)
    const kw = inNoteQuery.trim().toLowerCase()
    if (!kw) return list
    return list.filter(
      (c) =>
        c.headingPath.toLowerCase().includes(kw) ||
        c.content.toLowerCase().includes(kw)
    )
  }, [readingNote, allChunks, inNoteQuery])

  const openNote = (note: NoteDoc) => {
    setReadingNote(note)
    setInNoteQuery('')
    Taro.pageScrollTo({ scrollTop: 0, duration: 150 })
  }

  const handleDeleteNote = async (note: NoteDoc) => {
    const res = await Taro.showModal({
      title: '删除笔记',
      content: `确定删除笔记「${note.title}」吗？`,
      confirmColor: '#dc2626',
    })
    if (!res.confirm) return
    storage.deleteNote(note.id)
    reload()
  }

  if (readingNote) {
    return (
      <View className='page'>
        <View className='card' style={{ padding: '12px 14px' }}>
          <View className='row between'>
            <View style={{ flex: 1, marginRight: '10px' }}>
              <Text className='title'>{readingNote.title}</Text>
              <View className='muted'>共 {readingNote.chunkCount} 个知识片段</View>
            </View>
            <View
              className='btn btn-soft btn-sm'
              onClick={() => {
                setReadingNote(null)
                setInNoteQuery('')
              }}
            >
              返回列表
            </View>
          </View>
        </View>

        <View className='search-box row between'>
          <Input
            style={{ flex: 1 }}
            value={inNoteQuery}
            onInput={(e) => setInNoteQuery(e.detail.value)}
            placeholder='在当前笔记内筛选关键词...'
          />
          {inNoteQuery.trim() ? (
            <Text
              className='accent-text'
              style={{ fontSize: '13px', marginLeft: '8px' }}
              onClick={() => setInNoteQuery('')}
            >
              清空
            </Text>
          ) : null}
        </View>

        {readingChunks.length === 0 ? (
          <View className='card empty'>当前笔记内未匹配到「{inNoteQuery}」</View>
        ) : (
          readingChunks.map((chunk) => (
            <View
              key={chunk.id}
              className='card'
              style={{ borderLeft: '3px solid #111111' }}
            >
              <View
                className='subtitle'
                style={{ fontSize: '14px', marginBottom: '8px', color: '#111111' }}
              >
                {chunk.headingPath}
              </View>
              <View style={{ fontSize: '14px', lineHeight: 1.75 }}>
                {chunk.content.split('\n').map((line, i) => (
                  <View key={i} style={{ marginBottom: '4px' }}>
                    <InlineText text={line} />
                  </View>
                ))}
              </View>
            </View>
          ))
        )}
      </View>
    )
  }

  return (
    <View className='page'>
      <View className='search-box row between'>
        <Input
          style={{ flex: 1 }}
          value={query}
          onInput={(e) => setQuery(e.detail.value)}
          placeholder='离线秒查本地笔记（如：preserve、二叉树、高内聚）'
        />
        {query.trim() ? (
          <Text
            className='accent-text'
            style={{ fontSize: '13px', marginLeft: '8px' }}
            onClick={() => setQuery('')}
          >
            清空
          </Text>
        ) : null}
      </View>

      {query.trim() ? (
        <View style={{ marginBottom: '16px' }}>
          <View className='section-header' style={{ marginTop: '4px' }}>
            <Text className='title'>检索结果（{searchHits.length}）</Text>
            <Text className='muted'>离线匹配</Text>
          </View>
          <RelatedNotesPanel hits={searchHits} emptyText='没有找到匹配的笔记段落，换个关键词试试' />
        </View>
      ) : null}

      <View className='import-banner'>
        <View className='row between' style={{ marginBottom: '8px' }}>
          <View>
            <Text className='title'>导入学习笔记</Text>
            <View className='muted' style={{ marginTop: '2px' }}>
              支持 Word / 文本，自动切分知识点，刷题看错题时离线秒查
            </View>
          </View>
        </View>
        <View className='row gap-8'>
          <View
            className='btn btn-primary btn-sm'
            style={{ flex: 1 }}
            onClick={() => Taro.navigateTo({ url: '/pages/import/index?kind=note' })}
          >
            + 导入笔记 / 选内置笔记
          </View>
        </View>
      </View>

      <View className='section-header'>
        <Text className='title'>我的笔记库（{notes.length}）</Text>
        <Text className='muted'>共 {totalChunks} 个知识片段</Text>
      </View>

      {notes.length === 0 ? (
        <View className='card empty'>
          <View style={{ fontWeight: 600, color: '#111111', marginBottom: '6px' }}>
            还没有本地笔记
          </View>
          <View className='muted' style={{ marginBottom: '14px' }}>
            导入 Word / 文本笔记或选用内置速记笔记后，既可随时翻阅，也能在刷题时离线秒查
          </View>
          <View
            className='btn btn-primary btn-sm'
            onClick={() => Taro.navigateTo({ url: '/pages/import/index?kind=note' })}
          >
            去导入第一份笔记
          </View>
        </View>
      ) : (
        notes.map((n) => (
          <View key={n.id} className='card' onClick={() => openNote(n)}>
            <View className='row between' style={{ marginBottom: '6px' }}>
              <Text className='subtitle'>{n.title}</Text>
              <Text className='tag'>{n.chunkCount} 片段</Text>
            </View>
            <View className='row between'>
              <Text className='accent-text' style={{ fontSize: '13px' }}>
                点击阅读全文 →
              </Text>
              <Text
                style={{ color: '#b91c1c', fontSize: '13px' }}
                onClick={(e) => {
                  e.stopPropagation()
                  handleDeleteNote(n)
                }}
              >
                删除
              </Text>
            </View>
          </View>
        ))
      )}
    </View>
  )
}
