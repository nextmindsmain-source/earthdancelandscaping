// A small, safe subset of Markdown for blog posts: ## headings, "- " lists, **bold** and [links](/path).
// Everything becomes React text, so nothing written in a post can run as HTML.
const INLINE = /(\*\*[^*]+\*\*|\[[^\]]+\]\((?:\/|https?:\/\/)[^)\s]*\))/g

const inline = (text) => text.split(INLINE).map((part, i) => {
  if (part.startsWith('**') && part.endsWith('**')) return <strong key={i} className="text-bone">{part.slice(2, -2)}</strong>
  const link = part.match(/^\[([^\]]+)\]\(((?:\/|https?:\/\/)[^)\s]*)\)$/)
  return link ? <a key={i} href={link[2]} className="text-olive underline underline-offset-4">{link[1]}</a> : part
})

export default function Prose({ text }) {
  const blocks = []
  let list = []
  let lines = []
  const flush = () => {
    if (list.length) blocks.push(<ul key={blocks.length} className="my-5 list-disc space-y-2 pl-6 marker:text-olive">{list.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>)
    if (lines.length) blocks.push(<p key={blocks.length} className="my-5 whitespace-pre-line">{inline(lines.join('\n'))}</p>)
    list = []
    lines = []
  }
  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) {
      flush()
      blocks.push(<h2 key={blocks.length} className="mb-3 mt-10 font-display text-4xl leading-tight text-bone">{line.slice(3)}</h2>)
    } else if (line.startsWith('- ')) {
      if (lines.length) flush()
      list.push(line.slice(2))
    } else if (!line.trim()) {
      flush()
    } else {
      if (list.length) flush()
      lines.push(line)
    }
  }
  flush()
  return <div className="text-lg leading-relaxed text-bone/80">{blocks}</div>
}
