import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// BASE_PATH: the folder the site is served from ('/' by default, '/<repo>/' on a project page).
const base = process.env.BASE_PATH ?? '/'
// SITE_URL: the live address (e.g. https://example.com). Link previews need a full address for
// the image, so the share tags are only added when it is set.
const site = process.env.SITE_URL?.replace(/\/$/, '')

/** Adds the link-preview tags (LinkedIn, Discord, iMessage, X) to index.html at build time. */
function sharePreview(): Plugin {
  return {
    name: 'share-preview',
    transformIndexHtml(html) {
      if (!site) return html
      const url = site + base
      const title = html.match(/<title>(.*?)<\/title>/)?.[1] ?? ''
      const desc = html.match(/<meta name="description" content="(.*?)"/)?.[1] ?? ''
      const tags = [
        ['og:type', 'website'], ['og:url', url], ['og:title', title], ['og:description', desc],
        ['og:image', `${url}og.png`], ['og:image:width', '1200'], ['og:image:height', '630'],
        ['og:image:alt', 'The Extended Whistle Forecast: blown calls for each day of the last week'],
      ].map(([k, v]) => `    <meta property="${k}" content="${v}" />`)
      tags.push('    <meta name="twitter:card" content="summary_large_image" />')
      return html.replace('  </head>', `${tags.join('\n')}\n  </head>`)
    },
  }
}

export default defineConfig({
  base,
  plugins: [react(), sharePreview()],
})
