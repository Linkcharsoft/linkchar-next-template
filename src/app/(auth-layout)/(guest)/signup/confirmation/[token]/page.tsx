import { redirect } from 'next/navigation'
import SignupConfirmationPage from '@/screens/auth/SignupConfirmationPage/SignupConfirmationPage'
import { getServerSession } from '@/utils/auth'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Sign up - Confirmation'
}

type Props = {
  params: Promise<{ token: string }>
}

const Page = async ({ params }: Props) => {
  const { token } = await params

  if(!token) redirect('/login')

  const session = await getServerSession()

  return (
    <SignupConfirmationPage token={decodeURIComponent(token)} hasSession={Boolean(session)} />
  )
}

export default Page