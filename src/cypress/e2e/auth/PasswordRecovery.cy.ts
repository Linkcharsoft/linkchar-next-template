import { SESSION_COOKIE_NAME , AUTH_INPUT_ERRORS } from '@/constants/auth'
import checkInputError from '@/cypress/utils/checkInputError'
import checkPasswordErrors from '@/cypress/utils/checkPasswordErrors'
import extractValidationCodeFromEmail from '@/cypress/utils/extractValidationCodeFromEmail'

const baseURL = Cypress.config().baseUrl

describe('Password Recovery: Errors ❌', () => {
  before(() => {
    cy.visit('/password-recovery')

    cy.getCookie(SESSION_COOKIE_NAME).should('not.exist')
  })

  beforeEach(() => {
    cy.get('input[name="email"]').as('email-input').clear()
    cy.get('button[type="submit"]').as('submit-button')
  })

  it('Required', () => {
    cy.get('@submit-button').click()

    checkInputError({
      alias: '@email-input',
      message: AUTH_INPUT_ERRORS.required
    })
  })

  it('Invalid email', () => {
    cy.get('@email-input').type('test')

    cy.get('@submit-button').click()

    checkInputError({
      alias: '@email-input',
      message: AUTH_INPUT_ERRORS['invalid-email']
    })
  })
})

describe('Password Recovery: Navigation 🔗', () => {
  before(() => {
    cy.visit('/password-recovery')

    cy.getCookie(SESSION_COOKIE_NAME).should('not.exist')
  })

  beforeEach(() => {
    cy.get('input[name="email"]').as('email-input').clear()
    cy.get('button[type="submit"]').as('submit-button')
  })

  it('Redirects', () => {
    cy.visit('/password-recovery/confirmation')
    cy.url().should('equal', `${baseURL}/login`)
    cy.visit('/password-recovery/confirmation/')
    cy.url().should('equal', `${baseURL}/login`)

    const randomCode = Math.random().toString(36).slice(2, 24)
    cy.visit(`/password-recovery/confirmation/${randomCode}`)
    cy.url().should('equal', `${baseURL}/login`)
    cy.visit(`/password-recovery/confirmation/${randomCode}/`)
    cy.url().should('equal', `${baseURL}/login`)

    const email = Cypress.expose('AUTH_DEFAULT_USER')
    cy.visit(`/password-recovery/confirmation/${randomCode}/${email.replace('@', '')}`)
    cy.url().should('equal', `${baseURL}/login`)
    cy.visit(`/password-recovery/confirmation/${randomCode}/${email}`)
    cy.url().should('equal', `${baseURL}/password-recovery/confirmation/${randomCode}/${email}`)

    cy.visit('/password-recovery')
  })

  it('Login', () => {
    cy.get('a[href="/login"]').click()

    cy.url().should('equal', `${baseURL}/login`)

    cy.visit('/password-recovery')
  })
})

describe('Password Recovery: Success ✅', () => {
  before(() => {
    cy.visit('/password-recovery')

    cy.getCookie(SESSION_COOKIE_NAME).should('not.exist')
  })

  it('Send email', () => {
    cy.intercept('POST', '/api/auth/password/recovery/').as('send-email')

    const emailAddress = Cypress.expose('EMAIL_ADDRESS')
    cy.wrap(emailAddress).should('exist')
    cy.get('input[name="email"]').type(emailAddress)

    cy.get('button[type="submit"]').as('send-button')
    cy.get('@send-button').should('not.be.disabled')

    cy.get('@send-button').click()
    cy.wait('@send-email').then(({ response, request }) => {

      expect(response?.statusCode).to.eq(200)
      expect(request.body).to.deep.equal({
        request_type: 'reset',
        email: emailAddress
      })
    })

    cy.get('@send-button').should('be.disabled')

    cy.get('@send-button', { timeout: 35_000 }).should('not.be.disabled')

    const inboxId = Cypress.expose('INBOX_ID')
    cy.getLastestEmail(inboxId).then((email) => {
      const code = extractValidationCodeFromEmail(email, 'password-recovery')

      cy.wrap(code).should('exist')
      Cypress.expose('PASSWORD_RECOVERY_CODE', code)
    })
  })

  it('Incorrect code ❌', () => {
    cy.intercept('POST', '/api/auth/password/recovery/check-token/').as('validate-token')

    const code = Cypress.expose('PASSWORD_RECOVERY_CODE')
    cy.wrap(code).should('exist')
    cy.visit(`/password-recovery/confirmation/${code.slice(0, - 1)}/${Cypress.expose('EMAIL_ADDRESS')}`)

    cy.wait('@validate-token').its('response.statusCode').should('eq', 400)
    cy.get('.pi-exclamation-triangle').should('exist')
  })

  it('Correct code ✅', () => {
    cy.intercept('POST', '/api/auth/password/recovery/check-token/').as('validate-token')

    const code = Cypress.expose('PASSWORD_RECOVERY_CODE')
    cy.wrap(code).should('exist')
    cy.visit(`/recuperar-contrasena/confirmar/${code}/${Cypress.expose('EMAIL_ADDRESS')}/`)
    cy.url().should('equal', `${baseURL}/password-recovery/confirmation/${code}/${Cypress.expose('EMAIL_ADDRESS')}`)

    cy.wait('@validate-token').its('response.statusCode').should('eq', 200)
    cy.get('.pi-exclamation-triangle').should('not.exist')
    cy.get('input[name="password"]').should('be.visible')
  })
})

describe('Password Recovery: New password 🔑', () => {
  beforeEach(() => {
    cy.get('input[name="password"]').as('password-input').clear()
    cy.get('button[type="submit"]').as('submit-button')
  })

  checkPasswordErrors({
    inputAlias: '@password-input',
    submitAlias: '@submit-button'
  })

  it('Good password', () => {
    cy.intercept('POST', '/api/auth/password/recovery/confirm/').as('change-password')

    cy.get('@password-input').type(Cypress.expose('AUTH_DEFAULT_PASSWORD'))
    cy.get('@submit-button').click()
    checkInputError({
      alias: '@password-input',
      error: false
    })

    cy.wait('@change-password').its('response.statusCode').should('eq', 200)
    cy.url().should('equal', `${baseURL}/login`)
  })
})

describe('Password Recovery: Log in with the new password 🔓', () => {
  it('Test password', () => {
    const emailAddress = Cypress.expose('EMAIL_ADDRESS')
    cy.wrap(emailAddress).should('exist')

    cy.login(emailAddress)
  })
})