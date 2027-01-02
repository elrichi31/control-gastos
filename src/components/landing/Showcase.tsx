import { AppShot } from './AppShot'
import styles from './landing.module.css'

/** La app de verdad, justo después del hero: computadora y celular. */
export function Showcase() {
  return (
    <section className={`${styles.container} ${styles.showcase}`} aria-labelledby="showcase-title">
      <div className={styles.showcaseIntro} data-reveal>
        <h2 id="showcase-title">Así se ve por dentro.</h2>
        <p>Cuánto te queda, cuánto puedes gastar hoy y en qué se fue el mes. En tu computadora y en tu celular.</p>
      </div>
      <div className={styles.showcaseStage} data-reveal>
        <div className={styles.showcaseDesktop}><AppShot name="resumen" width={2000} height={1250} alt="Resumen de BethaSpend en la computadora: disponible para gastar, gasto del mes, calendario, categorías y gastos recientes" /></div>
        <div className={styles.showcasePhone}><AppShot name="resumen-movil" width={780} height={1688} alt="El mismo resumen en el celular, con el botón para anotar un gasto al centro" /></div>
      </div>
      <p className={styles.sampleNote}>Capturas de la app · datos de ejemplo</p>
    </section>
  )
}
