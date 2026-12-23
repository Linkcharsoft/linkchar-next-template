'use client'
import './PasswordRecoveryConfirmationPage.sass'
import { useFormik } from 'formik'
import { useRouter } from 'next/navigation'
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
import { captureError } from '@/utils/captureError'
import validatePassword from '@/utils/validatePassword'


type Props = {
  token: string,
  email: string,
  hasSession: boolean
}

type RecoveryPasswordConfirmationFormikType = {
  password: string
}
type TokenStatusType = 'loading' | 'valid' | 'invalid'


const PasswordRecoveryConfirmationPage = ({ token, email, hasSession }: Props) => {
  const openModal = useModalStore((s) => s.openModal)
  const closeModal = useModalStore((s) => s.closeModal)
  const setNotification = useModalStore((s) => s.setNotification)
  const isClient = useIsClient()
  const router = useRouter()
  const [tokenStatus, setTokenStatus] = useState<TokenStatusType>('loading')
  const verifyTokenRef = useRef(false)
  const redirectTimeoutRef = useRef<NodeJS.Timeout | null>(null)


  // Verify token logic
  useEffect(() => {
    if (verifyTokenRef.current) return
    verifyTokenRef.current = true

    openModal('loadingModal', {
      title: 'Verifying link',
      content: 'Please wait...'
    })

    const checkUrlToken = async () => {
      try {
        const { ok } = await checkPasswordToken({
          email,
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
  }, [token, email, openModal, closeModal, setNotification])


  useEffect(() => {
    return () => {
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current)
      }
    }
  }, [])


  const recoveryConfirmationFormik = useFormik<RecoveryPasswordConfirmationFormikType>({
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
          email,
          password
        })

        if (ok) {
          // The link may belong to another account, so whoever was logged in here has to log in again.
          if (hasSession) {
            try {
              await fetch('/api/auth/logout', { method: 'POST', cache: 'no-store' })
            } catch (logoutError) {
              captureError('logout-after-password-recovery', logoutError)
            }
          }

          setNotification({
            severity: 'success',
            summary: 'Password changed successfully!',
            detail: 'Redirecting to login page...'
          })

          redirectTimeoutRef.current = setTimeout(() => router.replace('/login'), 1000)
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
            recoveryConfirmationFormik.handleSubmit()
          }
        }}
      >
        <h1 className="AuthLayout__Title">
          Password recovery
        </h1>

        {(tokenStatus === 'invalid') && (
          <>
            <i className="pi pi-exclamation-triangle text-regular-48 text-center text-orange-600" aria-hidden="true"/>

            <div className="flex flex-col gap-4">
              <p className="text-regular-16 text-center text-surface-800">
                The link you&apos;ve used is no longer available
              </p>
            </div>

            <CustomButton
              className="w-full"
              href='/password-recovery'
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
                error={recoveryConfirmationFormik.errors.password}
              >
                <Password
                  name="password"
                  id="password"
                  placeholder="Type your new password"
                  value={recoveryConfirmationFormik.values.password}
                  onChange={recoveryConfirmationFormik.handleChange}
                  invalid={Boolean(recoveryConfirmationFormik.errors.password)}
                  autoComplete="new-password"
                  toggleMask
                  feedback={false}
                  pt={{
                    input: {
                      className: 'w-full'
                    }
                  }}
                  disabled={recoveryConfirmationFormik.isSubmitting}
                  aria-disabled={recoveryConfirmationFormik.isSubmitting}
                />
              </InputContainer>

              <PasswordValidation password={recoveryConfirmationFormik.values.password}/>
            </div>

            <CustomButton
              className="w-full"
              type='submit'
              disabled={recoveryConfirmationFormik.isSubmitting}
              aria-disabled={recoveryConfirmationFormik.isSubmitting}
            >
              Change password
            </CustomButton>
          </>
        )}
      </form>
    </main>
  )
}

export default PasswordRecoveryConfirmationPage
