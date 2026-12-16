import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import PublicLayout from './PublicLayout'

const slug = decodeURIComponent(window.location.pathname.split('/')[2] ?? '')
const date = (iso) => new Date(iso).toLocaleDateString('en-CA', { dateStyle: 'long' })

export default function BlogPage() {
  const [posts, setPosts] = useState(null)
  useEffect(() => {
    let query = supabase.from('posts').select('*').eq('status', 'published').order('published_at', { ascending: false })
    if (slug) query = query.eq('slug', slug)
    query.then(({ data }) => setPosts(data ?? []))
  }, [])

  const post = slug ? posts?.[0] : null
  return (
    <PublicLayout title={post?.title ?? 'Journal'}>
      {!posts && <p className="text-bone/60">Loading…</p>}
      {posts && !posts.length && <p className="text-bone/70">{slug ? 'That post could not be found.' : 'No posts yet. Please check back soon.'}</p>}
      {post && (
        <article className="max-w-3xl">
          <p className="label mb-6 text-olive">{date(post.published_at)}</p>
          {post.cover_url && <img src={post.cover_url} alt="" className="mb-8 w-full rounded-3xl object-cover" />}
          <div className="whitespace-pre-wrap text-lg leading-relaxed text-bone/85">{post.content}</div>
          <a href="/blog" className="label mt-10 inline-block text-olive">← All posts</a>
        </article>
      )}
      {!slug && (
        <div className="grid gap-8 md:grid-cols-3">
          {posts?.map((p) => (
            <a key={p.id} href={`/blog/${p.slug}`} className="group">
              {p.cover_url && <img src={p.cover_url} alt="" className="mb-4 aspect-[4/3] w-full rounded-3xl object-cover" />}
              <p className="label text-olive">{date(p.published_at)}</p>
              <h2 className="mt-2 font-display text-4xl group-hover:text-olive">{p.title}</h2>
              <p className="mt-2 text-bone/70">{p.excerpt}</p>
            </a>
          ))}
        </div>
      )}
    </PublicLayout>
  )
}
