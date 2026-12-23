import type { Route } from 'next'

export const AUTHENTICATED_HOME_PATH: Route = '/dashboard'

export const SESSION_COOKIE_NAME = 'linkchar-session'
export const LISTENER_COOKIE_NAME = 'linkchar-listener'

export const AUTH_BACKEND_EMAIL_ADDRESS = 'base@linkchar.com'

export const AUTH_ERRORS = {
  'proxy': 'Proxy error',
  'session-not-found': 'No session found',
  'session-invalid': 'Invalid session',
  'session-general': 'Failed to get session',
  'user-not-found': 'User not found',
  'refresh-token': 'Error refreshing token',
  'refresh-unavailable': 'Could not refresh the session right now',
  'no-refresh-token': 'No access token returned from refresh',
  'login': 'Login failed',
  'logout': 'Logout failed'
}

export const AUTH_INPUT_ERRORS = {
  general: 'Something went wrong, please try again',
  required: 'Required',
  'invalid-email': 'Enter a valid email address',
  'invalid-email-or-password': 'Invalid email or password',
  'too-many-attempts': 'Too many attempts, please wait a moment and try again',
  'verify-email': 'Email not verified',
  'password-length': 'Minimum of 8 characters',
  'password-numeric': 'Cannot be entirely numeric',
  // 'password-alphanumeric': 'Must contain at least one number',
  'password-uppercase': 'Must contain at least one uppercase letter',
  'password-symbol': 'Must contain at least one symbol'
}

export const AUTH_EMAIL_SUBJECTS = {
  'verify-email': 'Confirma tu e-mail en Django Base',
  'password-recovery': 'Mail reseteo de contraseña',
  'change-password': 'Mail cambio de contraseña'
}