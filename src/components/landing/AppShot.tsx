import styles from './landing.module.css'

/**
 * Captura real de la app, con datos de ejemplo, en los dos temas. El CSS muestra
 * la del tema activo y `loading="lazy"` evita descargar la otra.
 * Cómo regenerarlas: docs/design/landing.md.
 */
export function AppShot({ name, alt, width, height, className = '' }: { name: string; alt: string; width: number; height: number; className?: string }) {
  return (
    <>
      {(['light', 'dark'] as const).map(theme => (
        // Ya están en WebP y al tamaño final: no hace falta el optimizador.
        // eslint-disable-next-line @next/next/no-img-element
        <img key={theme} src={`/landing/${name}-${theme}.webp`} alt={alt} width={width} height={height} loading="lazy" decoding="async" className={`${styles.shot} ${theme === 'light' ? styles.shotLight : styles.shotDark} ${className}`} />
      ))}
    </>
  )
}
