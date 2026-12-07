import { useMemo, useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View, Text, Input } from '@tarojs/components'
import { chunkMarkdownNote, type NoteDoc } from '../../core/noteChunker'
import { searchNoteChunks } from '../../core/search'
import { storage } from '../../services/storage'
import { SAMPLE_NOTE_MD } from '../../services/sampleBank'
import RelatedNotesPanel from '../../components/RelatedNotesPanel'

export default function NotesPage() {
  const [notes, setNotes] = useState<NoteDoc[]>([])
  const [query, setQuery] = useState('')

  const reload = () => {
    setNotes(storage.listNotes())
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
    return searchNoteChunks(query, storage.listAllNoteChunks(), 8)
  }, [query, notes])

  const handleImportSampleNote = () => {
    const parsedNote = chunkMarkdownNote(SAMPLE_NOTE_MD, '计算机网络核心笔记.md')
    const res = storage.importNote(parsedNote)
    reload()
    Taro.showToast({
      title: `已导入示例笔记（${res.chunkCount} 个片段）`,
      icon: 'success',
    })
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

  return (
    <View className='page'>
      <View className='search-box row between'>
        <Input
          style={{ flex: 1 }}
          value={query}
          onInput={(e) => setQuery(e.detail.value)}
          placeholder='离线秒查本地笔记（如：三次握手、交换机）'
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
            <Text className='title'>
              导入学习笔记
            </Text>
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
            + 导入笔记文档
          </View>
          {notes.length === 0 && (
            <View
              className='btn btn-soft btn-sm'
              style={{ flex: 1 }}
              onClick={handleImportSampleNote}
            >
              导入示例笔记
            </View>
          )}
        </View>
      </View>

      <View className='section-header'>
        <Text className='title'>我的笔记库（{notes.length}）</Text>
        <Text className='muted'>共 {totalChunks} 个知识片段</Text>
      </View>

      {notes.length === 0 ? (
        <View className='card empty'>
          <View style={{ fontWeight: 600, color: '#0f172a', marginBottom: '6px' }}>
            还没有本地笔记
          </View>
          <View className='muted' style={{ marginBottom: '14px' }}>
            导入 Markdown 或 Word 笔记后，答题解析与错题本会自动关联对应知识点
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
          <View key={n.id} className='card'>
            <View className='row between' style={{ marginBottom: '6px' }}>
              <Text className='subtitle'>{n.title}</Text>
              <Text className='tag'>{n.chunkCount} 片段</Text>
            </View>
            <View className='row between'>
              <Text className='muted'>已建立本地倒排索引，随时可查</Text>
              <Text
                style={{ color: '#dc2626', fontSize: '13px' }}
                onClick={() => handleDeleteNote(n)}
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
