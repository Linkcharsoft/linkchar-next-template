import { AUTHENTICATED_HOME_PATH } from '@/constants/auth'
import checkInputError from '@/cypress/utils/checkInputError'
import checkPasswordErrors from '@/cypress/utils/checkPasswordErrors'
import extractValidationCodeFromEmail from '@/cypress/utils/extractValidationCodeFromEmail'

const baseURL = Cypress.config().baseUrl

describe('Change Password: Navigation 🔗', () => {
  before(() => {
    cy.login()
  })

  it('Redirects', () => {
    cy.visit('/change-password/confirmation')
    cy.url().should('equal', `${baseURL}${AUTHENTICATED_HOME_PATH}`)
    cy.visit('/change-password/confirmation/')
    cy.url().should('equal', `${baseURL}${AUTHENTICATED_HOME_PATH}`)
  })

  it('Go Back', () => {
    cy.visit('/change-password')

    cy.contains('button', 'Go back').click()

    cy.url().should('equal', `${baseURL}${AUTHENTICATED_HOME_PATH}`)
  })

  after(() => {
    cy.logout()
  })
})

describe('Change Password: Success ✅', () => {
  before(() => {
    const emailAddress = Cypress.expose('EMAIL_ADDRESS')
    cy.wrap(emailAddress).should('exist')

    cy.login(emailAddress)

    cy.visit('/change-password')
  })

  it('Send email', () => {
    cy.intercept('POST', '/api/auth/password/recovery/').as('send-email')

    cy.get('button[type="submit"]').as('send-button')
    cy.get('@send-button').should('not.be.disabled')

    cy.get('@send-button').click()
    cy.wait('@send-email').then(({ response, request }) => {
      const emailAddress = Cypress.expose('EMAIL_ADDRESS')
      cy.wrap(emailAddress).should('exist')

      expect(response?.statusCode).to.eq(200)
      expect(request.body).to.deep.equal({
        request_type: 'change',
        email: emailAddress
      })
    })

    cy.get('@send-button').should('be.disabled')

    cy.get('@send-button', { timeout: 35_000 }).should('not.be.disabled')

    const inboxId = Cypress.expose('INBOX_ID')
    cy.getLastestEmail(inboxId).then((email) => {
      const code = extractValidationCodeFromEmail(email, 'change-password')

      cy.wrap(code).should('exist')
      Cypress.expose('CHANGE_PASSWORD_CODE', code)
    })
  })

  it('Incorrect code ❌', () => {
    cy.intercept('POST', '/api/auth/password/recovery/check-token/').as('validate-token')

    const code = Cypress.expose('CHANGE_PASSWORD_CODE')
    cy.wrap(code).should('exist')
    cy.visit(`/change-password/confirmation/${code.slice(0, - 1)}`)

    cy.wait('@validate-token').its('response.statusCode').should('eq', 400)
    cy.get('.pi-exclamation-triangle').should('exist')
  })

  it('Correct code ✅', () => {
    cy.intercept('POST', '/api/auth/password/recovery/check-token/').as('validate-token')

    const code = Cypress.expose('CHANGE_PASSWORD_CODE')
    cy.wrap(code).should('exist')
    cy.visit(`/cambiar-contrasena/confirmar/${code}/${Cypress.expose('EMAIL_ADDRESS')}/`)
    cy.url().should('equal', `${baseURL}/change-password/confirmation/${code}`)

    cy.wait('@validate-token').its('response.statusCode').should('eq', 200)
    cy.get('.pi-exclamation-triangle').should('not.exist')
    cy.get('input[name="password"]').should('be.visible')
  })
})

describe('Change Password: New password 🔑', () => {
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

describe('Change Password: Log in with the new password 🔓', () => {
  it('Test password', () => {
    cy.logout()

    const emailAddress = Cypress.expose('EMAIL_ADDRESS')
    cy.wrap(emailAddress).should('exist')

    cy.login(emailAddress)
  })
})