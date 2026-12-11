import type { MetadataRoute } from 'next'
import { PRIVATE_PATHS, SITE_URL } from '@/lib/seo/site'

// Crawlers de buscadores y de IA (entrenamiento, búsqueda y navegación a pedido del usuario).
// La landing es pública y queremos que todos puedan leerla; lo privado queda fuera para todos.
const AI_AND_SEARCH_BOTS = [
  'Googlebot', 'Bingbot', 'Applebot', 'DuckDuckBot', 'YandexBot',
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User',
  'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'anthropic-ai',
  'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended',
  'Bytespider', 'CCBot', 'cohere-ai', 'meta-externalagent', 'Amazonbot', 'MistralAI-User', 'DuckAssistBot',
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: ['/', '/llms.txt'], disallow: PRIVATE_PATHS },
      { userAgent: AI_AND_SEARCH_BOTS, allow: ['/', '/llms.txt', '/llms-full.txt'], disallow: PRIVATE_PATHS },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
