'use client'
import './LoginPage.sass'
import { useFormik } from 'formik'
import { useRouter } from 'next/navigation'
import { InputText } from 'primereact/inputtext'
import { Password } from 'primereact/password'
import { useState } from 'react'
import { useIsClient } from 'usehooks-ts'
import * as Yup from 'yup'
import { resendEmailConfirmation } from '@/api/auth'
import CustomButton from '@/components/CustomButton/CustomButton'
import InputContainer from '@/components/inputs/InputContainer/InputContainer'
import InputError from '@/components/inputs/InputError/InputError'
import { AUTH_INPUT_ERRORS } from '@/constants/auth'
import usePressKey from '@/hooks/usePressKey'
import useModalStore from '@/stores/modalStore'
import { captureError } from '@/utils/captureError'


type LoginFormikType = {
  email: string
  password: string
}

const REJECTED_CREDENTIALS_STATUSES = new Set([400, 401])


const LoginPage = () => {
  const openModal = useModalStore((s) => s.openModal)
  const closeModal = useModalStore((s) => s.closeModal)
  const setNotification = useModalStore((s) => s.setNotification)
  const isClient = useIsClient()
  const router = useRouter()
  const [generalError, setGeneralError] = useState<string>()


  const loginFormik = useFormik<LoginFormikType>({
    initialValues: {
      email: '',
      password: ''
    },
    validationSchema: Yup.object({
      email: Yup.string().email(AUTH_INPUT_ERRORS['invalid-email']).required(AUTH_INPUT_ERRORS.required),
      password: Yup.string().required(AUTH_INPUT_ERRORS.required)
    }),
    validateOnChange: false,
    onSubmit: async (values, { setErrors }) => {
      setGeneralError(undefined)
      openModal('loadingModal', {
        title: 'Logging in',
        content: 'Please wait...'
      })

      try {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            email: values.email,
            password: values.password
          })
        })

        if(response.ok) {
          setNotification({
            severity: 'success',
            summary: 'Login successful'
          })

          // Redirect is driven by the auth polling; keep the loading modal open until it lands.
          return
        }

        if (!REJECTED_CREDENTIALS_STATUSES.has(response.status)) {
          setGeneralError(AUTH_INPUT_ERRORS[response.status === 429 ? 'too-many-attempts' : 'general'])
          closeModal('loadingModal')
          return
        }

        const errors = await response.json()

        if(errors.non_field_errors?.[0]?.includes('mail is not verified')) {
          setNotification({
            severity: 'error',
            summary: 'Email not verified',
            detail: 'Redirecting to email validation page...',
            life: 5000
          })
          setErrors({ email: AUTH_INPUT_ERRORS['verify-email'] })

          resendEmailConfirmation({ email: values.email })

          setTimeout(() => {
            router.push(`/signup/email-validation/${encodeURIComponent(values.email)}`)
          }, 1000)
        } else {
          setErrors({
            email: AUTH_INPUT_ERRORS['invalid-email-or-password'],
            password: AUTH_INPUT_ERRORS['invalid-email-or-password']
          })
        }

        closeModal('loadingModal')
      } catch (error) {
        setGeneralError(AUTH_INPUT_ERRORS.general)
        captureError('login-submit', error)
        closeModal('loadingModal')
      }
    }
  })


  usePressKey('Enter', () => {
    loginFormik.handleSubmit()
  })


  if (!isClient) return null

  return (
    <main id="main" className="AuthLayout">
      <form
        className="AuthLayout__Section"
        onSubmit={e => {
          e.preventDefault()
          loginFormik.handleSubmit()
        }}
      >
        <h1 className="AuthLayout__Title">
          Log in
        </h1>

        <div className="flex flex-col gap-6">
          <InputContainer
            label='Email'
            htmlFor='email'
            error={loginFormik.errors.email}
          >
            <InputText
              name="email"
              id="email"
              inputMode="email"
              placeholder="Type your email"
              value={loginFormik.values.email}
              onChange={loginFormik.handleChange}
              invalid={Boolean(loginFormik.errors.email)}
              autoComplete="email"
              // keyfilter='email'
              disabled={loginFormik.isSubmitting}
              aria-disabled={loginFormik.isSubmitting}
            />
          </InputContainer>

          <InputContainer
            label='Password'
            htmlFor='password'
            error={loginFormik.errors.password}
          >
            <Password
              name="password"
              id="password"
              placeholder="Type your password"
              onChange={loginFormik.handleChange}
              value={loginFormik.values.password}
              invalid={Boolean(loginFormik.errors.password)}
              autoComplete="current-password"
              toggleMask
              feedback={false}
              pt={{
                input: {
                  className: 'w-full'
                }
              }}
              disabled={loginFormik.isSubmitting}
              aria-disabled={loginFormik.isSubmitting}
            />
          </InputContainer>

          <InputError message={generalError} />
        </div>

        <div className="flex w-full flex-col gap-4">
          <CustomButton
            variant='transparent'
            href='/password-recovery'
            className='w-full'
            disabled={loginFormik.isSubmitting}
            aria-disabled={loginFormik.isSubmitting}
          >
            <span className='text-surface-800'>
              Forgot password? <span className="text-bold-16">Recover it</span>
            </span>
          </CustomButton>

          <CustomButton
            className="w-full"
            type="submit"
            disabled={loginFormik.isSubmitting}
            aria-disabled={loginFormik.isSubmitting}
          >
            Log in
          </CustomButton>

          <CustomButton
            variant='transparent'
            href='/signup'
            className='w-full'
            disabled={loginFormik.isSubmitting}
            aria-disabled={loginFormik.isSubmitting}
          >
            Don&apos;t have an account? <span className="text-bold-16">Sign up</span>
          </CustomButton>
        </div>
      </form>
    </main>
  )
}

export default LoginPage
