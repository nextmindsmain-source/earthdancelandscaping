import { useEffect } from 'react'

const SITE = 'Earthdance Landscaping'

function tag(selector, create, attribute, value) {
  let el = document.head.querySelector(selector)
  if (!el) {
    el = create()
    document.head.appendChild(el)
  }
  el.setAttribute(attribute, value)
}

const meta = (key, name) => () => {
  const el = document.createElement('meta')
  el.setAttribute(key, name)
  return el
}

/** Title, description, canonical, social tags and structured data for the current page. */
export function useSeo({ title, description, image, type = 'website', data }) {
  const json = data ? JSON.stringify(data) : ''
  useEffect(() => {
    const url = window.location.origin + window.location.pathname
    const full = `${title} | ${SITE}`
    const picture = image ? new URL(image, window.location.origin).href : ''
    document.title = full
    tag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), 'href', url)
    const tags = [['property', 'og:title', full], ['property', 'og:type', type], ['property', 'og:url', url]]
    if (description) tags.push(['name', 'description', description], ['property', 'og:description', description])
    if (picture) tags.push(['property', 'og:image', picture], ['name', 'twitter:card', 'summary_large_image'])
    tags.forEach(([key, name, value]) => tag(`meta[${key}="${name}"]`, meta(key, name), 'content', value))
    if (!json) return
    const script = Object.assign(document.createElement('script'), { type: 'application/ld+json', textContent: json })
    document.head.appendChild(script)
    return () => script.remove()
  }, [title, description, image, type, json])
}
