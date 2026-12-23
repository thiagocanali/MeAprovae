import { createError, getQuery, readBody } from 'h3'
import { callNeonAuth } from '../../utils/neon-auth'
import { isValidPassword } from '../../../shared/domain/auth/validation'

interface UpdatePasswordBody {
  password?: unknown
  token?: unknown
}

export default defineEventHandler(async (event) => {
  const body = (await readBody<UpdatePasswordBody>(event)) ?? {}
  if (!isValidPassword(body.password)) throw createError({ statusCode: 400, statusMessage: 'A senha deve ter entre 8 e 72 caracteres.' })
  const queryToken = getQuery(event).token
  const token = typeof body.token === 'string' ? body.token : queryToken
  if (typeof token !== 'string' || !token) throw createError({ statusCode: 400, statusMessage: 'Solicite um novo link de recuperação.' })

  await callNeonAuth(event, 'reset-password', { newPassword: body.password, token })

  return { success: true }
})
