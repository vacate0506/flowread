import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export interface MarkdownViewProps {
  content: string
}

/** Lazily loaded Markdown renderer so react-markdown + remark-gfm stay off the initial critical path. */
export default function MarkdownView({ content }: MarkdownViewProps) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
}
