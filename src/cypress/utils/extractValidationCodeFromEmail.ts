import { AUTH_EMAIL_SUBJECTS } from '@/constants/auth'
import type { Email } from 'mailslurp-client'

type AuthEmailType = keyof typeof AUTH_EMAIL_SUBJECTS

const AUTH_EMAIL_LINK_PATHS: Record<AuthEmailType, string> = {
  'verify-email': '/registro/validar-email/',
  'password-recovery': '/recuperar-contrasena/confirmar/',
  'change-password': '/cambiar-contrasena/confirmar/'
}

const extractValidationCodeFromEmail = (email: Email, type: AuthEmailType = 'verify-email'): string => {
  expect(email.subject).to.include(AUTH_EMAIL_SUBJECTS[type])

  const parser = new DOMParser()
  const doc = parser.parseFromString(email.body as string, 'text/html')

  const linkPath = AUTH_EMAIL_LINK_PATHS[type]
  const link = [...doc.querySelectorAll('a')]
    .map(anchor => anchor.getAttribute('href'))
    .find(href => href?.includes(linkPath))
  if (!link) throw new Error('No link found')

  const code = link.split(linkPath)[1].split('/', 1)[0]
  if (!code) throw new Error('No validation code found')

  return code
}

export default extractValidationCodeFromEmail
