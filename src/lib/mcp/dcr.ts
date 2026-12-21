import { isIP } from 'node:net'
import { randomBytes } from 'node:crypto'
import { OAuthError, SCOPES, hashSecret } from './security'

export const DCR_PREFIX = 'dcr_'
const GRANTS = ['authorization_code', 'refresh_token']
const BLOCKED_SUFFIXES = ['.local', '.localhost', '.internal', '.localdomain', '.lan', '.home.arpa', '.intranet', '.corp']

// Public HTTPS callbacks on real domain names only: no IP literals (private or not), no single-label hosts.
export function validateRedirectUri(value: unknown) {
  const bad = (why: string) => new OAuthError('invalid_redirect_uri', `redirect_uri inválido: ${why}`)
  if (typeof value !== 'string' || !value || value.length > 2048) throw bad('formato')
  let url: URL
  try { url = new URL(value) } catch { throw bad('no es una URL') }
  if (url.protocol !== 'https:') throw bad('solo https')
  if (url.hash || value.includes('#')) throw bad('sin fragmentos')
  if (url.username || url.password) throw bad('sin credenciales')
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  if (isIP(host.replace(/^\[|\]$/g, '')) || host.startsWith('[')) throw bad('sin direcciones IP')
  if (!host.includes('.') || host === 'localhost' || BLOCKED_SUFFIXES.some(s => host.endsWith(s))) throw bad('host no público')
  return url.toString()
}

function stringList(value: unknown, allowed: readonly string[], fallback: string[], field: string) {
  if (value === undefined) return fallback
  if (!Array.isArray(value) || value.length === 0 || value.length > 10 || value.some(v => typeof v !== 'string' || !allowed.includes(v))) throw new OAuthError('invalid_client_metadata', `${field} inválido`)
  return [...new Set(value as string[])]
}

export function parseRegistration(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new OAuthError('invalid_client_metadata', 'Se requiere un objeto JSON')
  const b = body as Record<string, unknown>
  const method = b.token_endpoint_auth_method ?? 'none'
  if (method !== 'none') throw new OAuthError('invalid_client_metadata', 'Solo se admite token_endpoint_auth_method "none"')
  const uris = b.redirect_uris
  if (!Array.isArray(uris) || uris.length === 0 || uris.length > 10) throw new OAuthError('invalid_redirect_uri', 'redirect_uris requerido (1 a 10)')
  const redirectUris = [...new Set(uris.map(validateRedirectUri))]
  const grantTypes = stringList(b.grant_types, GRANTS, GRANTS, 'grant_types')
  if (!grantTypes.includes('authorization_code')) throw new OAuthError('invalid_client_metadata', 'grant_types debe incluir authorization_code')
  stringList(b.response_types, ['code'], ['code'], 'response_types')
  let scopes: string[] = [...SCOPES]
  if (b.scope !== undefined) {
    scopes = typeof b.scope === 'string' ? [...new Set(b.scope.split(' ').filter(Boolean))] : []
    if (scopes.length === 0 || scopes.some(s => !SCOPES.includes(s as typeof SCOPES[number]))) throw new OAuthError('invalid_client_metadata', 'scope inválido')
  }
  let name = 'Cliente MCP'
  if (b.client_name !== undefined) {
    if (typeof b.client_name !== 'string') throw new OAuthError('invalid_client_metadata', 'client_name inválido')
    name = b.client_name.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || name
  }
  return { name, redirectUris, grantTypes, scopes }
}

export async function readJson(request: Request, limit = 8192) {
  if (!(request.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) throw new OAuthError('invalid_client_metadata', 'Se requiere application/json', 415)
  const reader = request.body?.getReader()
  if (!reader) throw new OAuthError('invalid_client_metadata', 'Falta el cuerpo JSON')
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) { await reader.cancel(); throw new OAuthError('invalid_client_metadata', 'Solicitud demasiado grande', 413) }
    chunks.push(value)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown } catch { throw new OAuthError('invalid_client_metadata', 'JSON inválido') }
}

export const newClientId = () => DCR_PREFIX + randomBytes(24).toString('base64url')
export const ipHash = (ip: string) => hashSecret('mcp-dcr:' + ip)
