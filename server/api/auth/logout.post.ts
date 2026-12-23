import { callNeonAuth } from '../../utils/neon-auth'

export default defineEventHandler(async (event) => {
  await callNeonAuth(event, 'sign-out', {})

  return { success: true }
})
