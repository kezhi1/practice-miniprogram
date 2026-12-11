import { getCet4BankMd, CET4_NOTE_MD } from './builtin/cet4'
import { getCet6BankMd, CET6_NOTE_MD } from './builtin/cet6'
import { NCRE2_BANK_MD, NCRE2_NOTE_MD } from './builtin/ncre2'

export interface BuiltinPack {
  id: string
  title: string
  shortTitle: string
  desc: string
  questionCount: number
  tags: string[]
  bankFileName: string
  noteFileName: string
  getBankMd: () => string
  noteMd: string
}

export const BUILTIN_PACKS: BuiltinPack[] = [
  {
    id: 'cet4',
    title: '英语四级核心词汇辨析（500题）',
    shortTitle: '英语四级 CET-4',
    desc: '120 道语境辨析 + 380 道高频词义速刷，附系统备考精讲笔记',
    questionCount: 500,
    tags: ['英语四级', '词义辨析', '含精讲笔记'],
    bankFileName: '英语四级核心词汇辨析.md',
    noteFileName: '英语四级系统备考全笔记.md',
    getBankMd: getCet4BankMd,
    noteMd: CET4_NOTE_MD,
  },
  {
    id: 'cet6',
    title: '英语六级进阶词汇辨析（800题）',
    shortTitle: '英语六级 CET-6',
    desc: '120 道语境形近词辨析 + 680 道进阶词义速刷，附进阶提分全笔记',
    questionCount: 800,
    tags: ['英语六级', '形近词辨析', '含精讲笔记'],
    bankFileName: '英语六级进阶词汇辨析.md',
    noteFileName: '英语六级进阶提分全笔记.md',
    getBankMd: getCet6BankMd,
    noteMd: CET6_NOTE_MD,
  },
  {
    id: 'ncre2',
    title: '计算机二级公共基础（80题）',
    shortTitle: '计算机二级',
    desc: '涵盖数据结构、算法、软件工程、数据库与系统综合高频考点及精讲笔记',
    questionCount: 80,
    tags: ['计算机二级', '公共基础', '含精讲笔记'],
    bankFileName: '计算机二级公共基础.md',
    noteFileName: '计算机二级公共基础系统精讲笔记.md',
    getBankMd: () => NCRE2_BANK_MD,
    noteMd: NCRE2_NOTE_MD,
  },
]
