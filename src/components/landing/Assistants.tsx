import Link from 'next/link'
import { ArrowRight, Check, Plug } from 'lucide-react'
import { ClaudeMark, GrokBotMark, OpenAIMark } from '@/components/brand/AiBrandIcons'
import styles from './landing.module.css'

const CAPABILITIES = [
  'Consulta tus gastos y el resumen del mes',
  'Registra un gasto con una frase',
  'Edita o elimina con tu confirmación',
  'Pausa o salta cobros recurrentes',
]

export function Assistants() {
  return (
    <section id="mcp" className={`${styles.container} ${styles.assistants}`} aria-labelledby="mcp-title">
      <div className={styles.assistantsCopy} data-reveal>
        <span className={styles.assistantsTag}><Plug size={15} aria-hidden="true" />Integración con IA · MCP</span>
        <h2 id="mcp-title">Pregúntale a tu asistente<br />por tus gastos.</h2>
        <p>Conecta ChatGPT, Claude o Grok Bot a tu cuenta de BethaSpend. Consulta, registra y organiza tus gastos hablando con naturalidad. Tú das el permiso y puedes revocarlo cuando quieras.</p>
        <ul className={styles.assistantsList}>{CAPABILITIES.map(item => <li key={item}><Check size={17} aria-hidden="true" />{item}</li>)}</ul>
        <div className={styles.assistantsBrands} aria-label="Asistentes compatibles"><span className={styles.brandChip}><OpenAIMark size={18} />ChatGPT</span><span className={styles.brandChip}><ClaudeMark size={18} />Claude</span><span className={styles.brandChip}><GrokBotMark size={18} />Grok Bot</span></div>
        <p className={styles.assistantsNote}>Conexión segura con OAuth. Nunca compartes tu contraseña con el asistente.</p>
        <Link href="/auth/register" className={styles.textLink}>Crear mi cuenta <ArrowRight size={18} aria-hidden="true" /></Link>
      </div>
      <div className={styles.chat} role="img" aria-label="Ejemplo ilustrativo de una conversación con un asistente conectado a BethaSpend">
        <div className={`${styles.bubble} ${styles.bubbleUser}`}>¿Cuánto llevo gastado en comida este mes?</div>
        <div className={`${styles.bubble} ${styles.bubbleAi}`}>Llevas <strong>$180</strong> de <strong>$300</strong> en Alimentación. Te quedan <strong>$120</strong> disponibles.</div>
        <div className={`${styles.bubble} ${styles.bubbleUser}`}>Anota $12 de almuerzo con tarjeta</div>
        <div className={`${styles.bubble} ${styles.bubbleAi}`}><span className={styles.bubbleDone}><Check size={15} aria-hidden="true" />Gasto registrado</span>Almuerzo · $12.00 · Alimentación</div>
        <span className={styles.sampleNote}>Conversación ilustrativa</span>
      </div>
    </section>
  )
}
