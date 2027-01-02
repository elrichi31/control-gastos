import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { AppShot } from './AppShot'
import styles from './landing.module.css'

export function Features() {
  return (
    <section id="features" className={`${styles.container} ${styles.features}`} aria-labelledby="features-title">
      <div className={styles.sectionIntro} data-reveal><h2 id="features-title">Una forma más clara<br />de llevar tus cuentas.</h2><p>Del gasto de hoy al presupuesto del mes.<br />Cada pieza conectada, sin complicarte.</p></div>
      <div className={styles.bento}>
        <article className={`${styles.sceneCard} ${styles.budgetCard}`} data-scene="budget">
          <div className={styles.scene}><AppShot name="presupuesto" width={712} height={1384} className={styles.sceneShot} alt="Presupuesto de un mes: $459.50 disponibles de $900, 49% consumido y unos $51 por día" /></div>
          <div className={styles.sceneCopy}><h3>Un límite claro.<br />Más espacio para decidir.</h3><p>Pon un monto para el mes y mira cuánto te queda por día. Si quieres más detalle, repártelo por categorías.</p><Link href="/auth/register">Organizar mi presupuesto <ArrowRight size={17} aria-hidden="true" /></Link></div>
        </article>
        <article className={`${styles.sceneCard} ${styles.recurringCard}`} data-scene="recurring">
          <div className={styles.scene}><AppShot name="recurrentes" width={712} height={638} className={styles.sceneShot} alt="Lista de gastos recurrentes: Netflix, internet de casa y arriendo, con su monto y su próxima fecha" /></div>
          <div className={styles.sceneCopy}><h3>Lo que se repite,<br />no se te escapa.</h3><p>Suscripciones, servicios y pagos mensuales. Configúralos una vez y automatiza su registro.</p><Link href="/auth/register">Organizar mis recurrentes <ArrowRight size={17} aria-hidden="true" /></Link></div>
        </article>
        <article className={`${styles.sceneCard} ${styles.categoryCard}`} data-scene="categories">
          <div className={styles.scene}><AppShot name="categorias" width={712} height={632} className={styles.sceneShot} alt="Gasto por categoría: alimentación $141.10, compras $79.80, servicios $59.40 y salud $57.20" /></div>
          <div className={styles.sceneCopy}><h3>Tu dinero,<br />con nombre y lugar.</h3><p>Organiza tus gastos con categorías y etiquetas que tengan sentido para ti.</p></div>
        </article>
        <article className={`${styles.sceneCard} ${styles.statsCard}`} data-scene="statistics">
          <div className={styles.scene}><AppShot name="evolucion" width={792} height={952} className={styles.sceneShot} alt="Gráfico del gasto por día de enero comparado con diciembre" /></div>
          <div className={styles.sceneCopy}><h3>No solo números.<br />Un panorama completo.</h3><p>Estadísticas visuales para conocer tus hábitos y comparar tus gastos mes a mes.</p></div>
        </article>
      </div>
      <p className={styles.sampleNote}>Capturas de la app · datos ilustrativos</p>
    </section>
  )
}
