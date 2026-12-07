import { RichText } from '@tarojs/components'
import { renderInlineHtml } from '../core/inlineMd'

interface Props {
  text: string
  className?: string
}

export default function InlineText({ text, className }: Props) {
  return <RichText className={className} nodes={renderInlineHtml(text)} />
}
