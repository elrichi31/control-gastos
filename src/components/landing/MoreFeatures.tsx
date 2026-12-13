import { Sparkles, Tag, Globe, Filter, Download, Smartphone, Moon, ShieldCheck } from 'lucide-react'
import styles from './landing.module.css'

const FEATURES = [
  { Icon: Sparkles, title: 'Sugerencias al escribir', text: 'Categoría y método de pago sugeridos a partir de tu propio historial.' },
  { Icon: Tag, title: 'Etiquetas libres', text: 'Marca gastos como viaje o familia y encuéntralos al instante con el buscador.' },
  { Icon: Globe, title: 'Compras en el exterior', text: 'Suma el ISD y el IVA de servicios digitales sin hacer la cuenta a mano.' },
  { Icon: Filter, title: 'Filtros y agrupación', text: 'Revisa tus gastos por día, semana o mes, con búsqueda y filtros.' },
  { Icon: Download, title: 'Exporta tus datos', text: 'Descarga tus gastos en CSV o JSON cuando los necesites.' },
  { Icon: Smartphone, title: 'App instalable', text: 'Instálala en Android, iOS o escritorio y úsala como una app más.' },
  { Icon: Moon, title: 'Modo claro y oscuro', text: 'Cambia de tema en un toque, cómodo a cualquier hora.' },
  { Icon: ShieldCheck, title: 'Tus datos son tuyos', text: 'Cada cuenta ve solo lo suyo, y puedes borrar tu cuenta y tus datos cuando quieras.' },
]

export function MoreFeatures() {
  return (
    <section id="more-features" className={`${styles.container} ${styles.more}`} aria-labelledby="more-title">
      <div className={styles.sectionIntro} data-reveal><h2 id="more-title">Y mucho más,<br />sin complicarte.</h2><p>Los detalles que hacen que llevar tus cuentas<br />sea rápido y se sienta bien.</p></div>
      <ul className={styles.moreGrid}>
        {FEATURES.map(({ Icon, title, text }) => (
          <li key={title} className={styles.moreItem}>
            <span className={styles.moreIcon} aria-hidden="true"><Icon size={22} /></span>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
