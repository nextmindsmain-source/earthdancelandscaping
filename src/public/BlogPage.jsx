import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import PublicLayout, { cta } from './PublicLayout'
import Prose from './Prose'
import { useSeo } from './seo'

const slug = decodeURIComponent(window.location.pathname.split('/')[2] ?? '')
const date = (iso) => new Date(iso).toLocaleDateString('en-CA', { dateStyle: 'long' })
const minutes = (text) => Math.max(1, Math.round(text.split(/\s+/).length / 200))
const INTRO = 'Landscaping tips for Niagara homes and businesses: planting, patios, retaining walls, water features and seasonal care.'

function Card({ post }) {
  return (
    <a href={`/blog/${post.slug}`} className="group flex flex-col">
      {post.cover_url && <span className="mb-4 block overflow-hidden rounded-3xl"><img src={post.cover_url} alt={post.title} loading="lazy" className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105" /></span>}
      <p className="label text-olive">{date(post.published_at)} · {minutes(post.content)} min read</p>
      <h2 className="mt-2 font-display text-3xl leading-tight group-hover:text-olive">{post.title}</h2>
      <p className="mt-2 text-bone/70">{post.excerpt}</p>
      <span className="label mt-3 text-bone group-hover:text-olive">Read article →</span>
    </a>
  )
}

export default function BlogPage() {
  const [posts, setPosts] = useState(null)
  useEffect(() => {
    supabase.from('posts').select('*').eq('status', 'published').order('published_at', { ascending: false }).then(({ data }) => setPosts(data ?? []))
  }, [])

  const post = slug ? posts?.find((p) => p.slug === slug) : null
  const related = post ? posts.filter((p) => p.id !== post.id).slice(0, 3) : []
  const title = slug ? post?.title ?? 'Journal' : 'Niagara landscaping journal'
  useSeo({
    title,
    description: post?.excerpt ?? INTRO,
    image: post?.cover_url ?? '/img/plantscapes.jpg',
    type: post ? 'article' : 'website',
    data: post && {
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title, description: post.excerpt,
      image: post.cover_url ? new URL(post.cover_url, window.location.origin).href : undefined,
      datePublished: post.published_at, mainEntityOfPage: window.location.origin + window.location.pathname,
      author: { '@type': 'Organization', name: 'Earthdance Landscaping' }, publisher: { '@type': 'Organization', name: 'Earthdance Landscaping' },
    },
  })

  return (
    <PublicLayout title={slug ? post?.title ?? 'Journal' : 'Journal'} narrow={!!post}>
      {!posts && <p className="text-bone/60">Loading…</p>}
      {posts && !posts.length && <p className="text-bone/70">No posts yet. Please check back soon.</p>}
      {slug && posts && !post && <p className="text-bone/70">That post could not be found. <a href="/blog" className="text-olive underline">See all posts</a></p>}
      {post && (
        <>
          <article className="mx-auto max-w-3xl">
            <p className="label mb-6 text-olive">{date(post.published_at)} · {minutes(post.content)} min read</p>
            {post.cover_url && <img src={post.cover_url} alt={post.title} className="mb-8 aspect-[16/9] w-full rounded-3xl object-cover" />}
            <Prose text={post.content} />
            <div className="mt-10 rounded-3xl border border-bone/15 p-6">
              <p className="font-display text-3xl">Planning a project in Niagara?</p>
              <p className="mb-4 mt-1 text-bone/70">Tell us about your yard and we will walk it with you.</p>
              <a href="/book" className={cta}>Book a consultation</a>
            </div>
            <a href="/blog" className="label mt-8 inline-block text-olive">← All posts</a>
          </article>
          {!!related.length && (
            <section className="mt-20">
              <h2 className="mb-6 font-display text-5xl">Keep reading</h2>
              <div className="grid gap-8 md:grid-cols-3">{related.map((p) => <Card key={p.id} post={p} />)}</div>
            </section>
          )}
        </>
      )}
      {!slug && !!posts?.length && (
        <>
          <p className="-mt-6 mb-10 max-w-2xl text-lg text-bone/70">{INTRO}</p>
          <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">{posts.map((p) => <Card key={p.id} post={p} />)}</div>
        </>
      )}
    </PublicLayout>
  )
}
