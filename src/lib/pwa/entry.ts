/** Crawlers de buscadores, IA y previsualizadores de enlaces: deben ver la landing, nunca el login. */
const CRAWLER_UA = /bot\b|bot\/|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|whatsapp|telegram|skypeuripreview|chatgpt-user|perplexity|claude-user|google-read-aloud|lighthouse|headlesschrome/i

export const isCrawler = (userAgent: string) => CRAWLER_UA.test(userAgent)

/** UA is available on the first request; installed desktop PWA supplies an explicit entry hint. */
export function mobileEntryTarget(pathname: string, userAgent: string, pwa: boolean, authenticated: boolean) {
  if (pathname !== '/') return null
  // Googlebot smartphone y otros crawlers llevan "Android"/"iPhone" en el UA: sin esta guarda indexarían el login.
  if (!pwa && (isCrawler(userAgent) || !/iPhone|iPad|iPod|Android/i.test(userAgent))) return null
  return authenticated ? '/dashboard?gasto=normal' : '/auth/login'
}
