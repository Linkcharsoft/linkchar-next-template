'use client'
import './ChangePasswordConfirmationPage.sass'
import { useFormik } from 'formik'
import { Password } from 'primereact/password'
import { useEffect, useRef, useState } from 'react'
import { useIsClient } from 'usehooks-ts'
import * as Yup from 'yup'
import { checkPasswordToken, passwordConfirm } from '@/api/auth'
import CustomButton from '@/components/CustomButton/CustomButton'
import InputContainer from '@/components/inputs/InputContainer/InputContainer'
import PasswordValidation from '@/components/PasswordValidator/PasswordValidator'
import { AUTH_INPUT_ERRORS } from '@/constants/auth'
import useModalStore from '@/stores/modalStore'
import useUserStore from '@/stores/userStore'
import { captureError } from '@/utils/captureError'
import validatePassword from '@/utils/validatePassword'


type Props = {
  token: string
}

type ChangePasswordConfirmationFormikType = {
  password: string
}
type TokenStatusType = 'loading' | 'valid' | 'invalid'


const ChangePasswordConfirmationPage = ({ token }: Props) => {
  const openModal = useModalStore((s) => s.openModal)
  const closeModal = useModalStore((s) => s.closeModal)
  const setNotification = useModalStore((s) => s.setNotification)
  const user = useUserStore((s) => s.user)
  const isClient = useIsClient()
  const [tokenStatus, setTokenStatus] = useState<TokenStatusType>('loading')
  const verifyTokenRef = useRef(false)
  const userMissingTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const redirectTimeoutRef = useRef<NodeJS.Timeout | null>(null)


  // Guard set AFTER user hydrates, otherwise a late hydration traps the page on 'loading'.
  useEffect(() => {
    if (!user) {
      // Don't degrade an already-validated screen on a transient user=null.
      if (tokenStatus !== 'loading') return

      userMissingTimeoutRef.current = setTimeout(() => {
        setTokenStatus('invalid')
        setNotification({
          severity: 'error',
          summary: 'Could not load your account, please log in again',
          life: 5000
        })
      }, 3000)
      return () => {
        if (!userMissingTimeoutRef.current) {
          return
        }

        clearTimeout(userMissingTimeoutRef.current)
        userMissingTimeoutRef.current = null
      }
    }

    if (verifyTokenRef.current) return
    verifyTokenRef.current = true

    openModal('loadingModal', {
      title: 'Verifying link',
      content: 'Please wait...'
    })

    const checkUrlToken = async () => {
      try {
        const { ok } = await checkPasswordToken({
          email: user.email,
          token
        })

        setTokenStatus(ok ? 'valid' : 'invalid')
      } catch (error) {
        setTokenStatus('invalid')
        setNotification({
          severity: 'error',
          summary: 'Error verifying link, please try again later',
          life: 5000
        })
        captureError('check-password-token', error)
      } finally {
        closeModal('loadingModal')
      }
    }

    checkUrlToken()
  }, [user, tokenStatus, token, openModal, closeModal, setNotification])


  useEffect(() => {
    return () => {
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current)
      }
    }
  }, [])


  const changeConfirmationFormik = useFormik<ChangePasswordConfirmationFormikType>({
    initialValues: {
      password: ''
    },
    validateOnChange: false,
    validationSchema: Yup.object({
      password: Yup.string().required(AUTH_INPUT_ERRORS.required)
    }),
    validate: values => {
      const errors: Partial<typeof values> = {}

      if (values.password) {
        const passwordValidations = validatePassword(values.password)

        for (const type of passwordValidations.types) {
          if (!passwordValidations.validations[type].value) {
            errors.password = passwordValidations.validations[type].label
            break
          }
        }
      }

      return errors
    },
    onSubmit: async ({ password }) => {
      openModal('loadingModal', {
        title: 'Changing password',
        content: 'Please wait...'
      })

      try {
        const { ok } = await passwordConfirm({
          token,
          email: user?.email as string,
          password
        })

        if (ok) {
          setNotification({
            severity: 'success',
            summary: 'Password changed successfully!',
            detail: 'Redirecting to login page...'
          })

          // Log out right before leaving: earlier, the auth polling would redirect here first with this used link as `next`.
          redirectTimeoutRef.current = setTimeout(async () => {
            // Assumes the backend revokes other refresh tokens on password change.
            try {
              await fetch('/api/auth/logout', { method: 'POST', cache: 'no-store' })
            } catch (logoutError) {
              captureError('logout-after-password-change', logoutError)
            }

            // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load can't lose to the polling
            globalThis.location.assign('/login')
          }, 2000)
        } else {
          setNotification({
            severity: 'error',
            summary: 'Error changing password, please try again later',
            life: 5000
          })
        }
      } catch (error) {
        setNotification({
          severity: 'error',
          summary: 'Error changing password, please try again later',
          life: 5000
        })
        captureError('password-confirm', error)
      } finally {
        closeModal('loadingModal')
      }
    }
  })


  if (!isClient || tokenStatus === 'loading') return null

  return (
    <main id="main" className="AuthLayout">
      <form
        className="AuthLayout__Section"
        onSubmit={e => {
          e.preventDefault()
          if(tokenStatus === 'valid') {
            changeConfirmationFormik.handleSubmit()
          }
        }}
      >
        <h1 className="AuthLayout__Title">
          Change password
        </h1>

        {(tokenStatus === 'invalid') && (
          <>
            <i className="pi pi-exclamation-triangle text-regular-48 text-center text-orange-600" aria-hidden="true"/>

            <p className="text-regular-16 text-center text-surface-800">
              The link you&apos;ve used is no longer available
            </p>

            <CustomButton
              className="w-full"
              href='/change-password'
              replace
            >
              Please try again
            </CustomButton>
          </>
        )}

        {(tokenStatus === 'valid') && (
          <>
            <div className="flex flex-col gap-4">
              <InputContainer
                label='New password'
                htmlFor='password'
                error={changeConfirmationFormik.errors.password}
              >
                <Password
                  name="password"
                  id="password"
                  onChange={changeConfirmationFormik.handleChange}
                  value={changeConfirmationFormik.values.password}
                  invalid={Boolean(changeConfirmationFormik.errors.password)}
                  placeholder="Type your new password"
                  autoComplete="new-password"
                  toggleMask
                  feedback={false}
                  pt={{
                    input: {
                      className: 'w-full'
                    }
                  }}
                  disabled={changeConfirmationFormik.isSubmitting}
                  aria-disabled={changeConfirmationFormik.isSubmitting}
                />
              </InputContainer>

              <PasswordValidation password={changeConfirmationFormik.values.password}/>
            </div>

            <CustomButton
              className="w-full"
              type='submit'
              disabled={changeConfirmationFormik.isSubmitting}
              aria-disabled={changeConfirmationFormik.isSubmitting}
            >
              Change password
            </CustomButton>
          </>
        )}
      </form>
    </main>
  )
}

export default ChangePasswordConfirmationPage
