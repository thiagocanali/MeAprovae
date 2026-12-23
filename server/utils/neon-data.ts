import { PostgrestClient } from '@supabase/postgrest-js'
import { createError, setHeader, type H3Event } from 'h3'
import { getNeonJwt, getNeonSession, type NeonAuthUser } from './neon-auth'

function getDataApiUrl(event: H3Event): string {
  const config = useRuntimeConfig(event)
  const value = config.neonDataApiUrl || process.env.NEON_DATA_API_URL
  if (typeof value !== 'string' || !value) {
    throw createError({ statusCode: 503, statusMessage: 'Banco de dados indisponível: configure NEON_DATA_API_URL.' })
  }
  try {
    const url = new URL(value)
    const localHost = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]'
    if (url.protocol !== 'https:' && !localHost) throw new Error('TLS obrigatório')
    return url.toString().replace(/\/$/, '')
  } catch {
    throw createError({ statusCode: 500, statusMessage: 'NEON_DATA_API_URL inválida.' })
  }
}

export function createNeonDataClient(event: H3Event): PostgrestClient {
  setHeader(event, 'Cache-Control', 'private, no-store')
  return new PostgrestClient(getDataApiUrl(event), {
    fetch: async (input, init) => {
      const token = await getNeonJwt(event)
      if (!token) {
        throw createError({ statusCode: 401, statusMessage: 'Sua sessão expirou. Entre novamente para continuar.' })
      }
      const headers = new Headers(init?.headers)
      headers.set('Authorization', 'Bearer ' + token)
      return fetch(input, { ...init, headers, cache: 'no-store' })
    },
  })
}

export async function getAuthenticatedUser(event: H3Event): Promise<NeonAuthUser | null> {
  const session = await getNeonSession(event)
  return session?.user ?? null
}
