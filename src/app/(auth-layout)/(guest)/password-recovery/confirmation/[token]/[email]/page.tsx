import { redirect } from 'next/navigation'
import PasswordRecoveryConfirmationPage from '@/screens/auth/PasswordRecoveryConfirmationPage/PasswordRecoveryConfirmationPage'
import { getServerSession } from '@/utils/auth'
import isValidEmail from '@/utils/isValidEmail'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Password Recovery - Confirmation'
}

interface Props {
  params: Promise<{
    token: string
    email: string
  }>
}

const Page = async ({ params }: Props) => {
  const { token, email } = await params

  const decodedEmail = decodeURIComponent(email)
  if(!token || !email || !isValidEmail(decodedEmail)) redirect('/login')

  const session = await getServerSession()

  return (
    <PasswordRecoveryConfirmationPage
      token={decodeURIComponent(token)}
      email={decodedEmail}
      hasSession={Boolean(session)}
    />
  )
}

export default Page