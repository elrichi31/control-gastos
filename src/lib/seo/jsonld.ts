import { FAQ, ORG, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from './site'

/** Grafo schema.org de la landing: Organization + WebSite + SoftwareApplication + FAQPage. */
export function landingJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: ORG.name, url: ORG.url, brand: { '@id': `${SITE_URL}/#app` }, logo: `${SITE_URL}/icon-512x512.png` },
      { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: SITE_URL, name: SITE_NAME, description: SITE_DESCRIPTION, inLanguage: 'es', publisher: { '@id': `${SITE_URL}/#org` } },
      {
        '@type': 'SoftwareApplication', '@id': `${SITE_URL}/#app`, name: SITE_NAME, url: SITE_URL, description: SITE_DESCRIPTION,
        applicationCategory: 'FinanceApplication', operatingSystem: 'Web, Android, iOS (PWA)', inLanguage: 'es',
        image: `${SITE_URL}/opengraph-image`, publisher: { '@id': `${SITE_URL}/#org` },
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        featureList: ['Registro de gastos', 'Presupuestos mensuales por categoría', 'Gastos recurrentes automáticos', 'Categorías y etiquetas', 'Estadísticas de gasto', 'Sugerencias de categoría y método de pago', 'Compras en el exterior con ISD e IVA', 'Exportación de gastos en CSV y JSON', 'App instalable (PWA)', 'Modo claro y oscuro', 'Eliminar cuenta y datos', 'Servidor MCP para asistentes de IA como ChatGPT'],
      },
      { '@type': 'FAQPage', '@id': `${SITE_URL}/#faq`, mainEntity: FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  }
}

/** `<` escapado para que el JSON nunca cierre el <script> que lo contiene. */
export const serializeJsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c')
