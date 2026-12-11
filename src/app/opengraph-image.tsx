import { ImageResponse } from 'next/og'
import { SITE_NAME } from '@/lib/seo/site'

export const alt = 'BethaSpend: control de gastos personales'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 90, background: '#0b0d0c', color: '#ffffff' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 40, color: '#4ade80', fontWeight: 700 }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: '#4ade80', color: '#0b0d0c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 38 }}>B</div>
          {SITE_NAME}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 48, fontSize: 92, fontWeight: 800, lineHeight: 1.05 }}>
          <span>Tu dinero.</span>
          <span style={{ color: '#4ade80' }}>bajo control.</span>
        </div>
        <div style={{ marginTop: 40, fontSize: 32, color: '#a1a8a4' }}>Gastos, presupuestos y recurrentes en un solo lugar · bethaspend.com</div>
      </div>
    ),
    size,
  )
}
