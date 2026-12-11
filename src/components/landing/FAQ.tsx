import { FAQ as FAQ_ITEMS } from '@/lib/seo/site'
import styles from './landing.module.css'

/** Preguntas frecuentes: texto visible y rastreable (coincide con el FAQPage de JSON-LD). */
export function FAQ() {
  return (
    <section id="faq" className={`${styles.container} ${styles.faq}`} aria-labelledby="faq-title">
      <h2 id="faq-title">Preguntas frecuentes</h2>
      <div className={styles.faqList}>
        {FAQ_ITEMS.map(({ q, a }) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </div>
    </section>
  )
}
