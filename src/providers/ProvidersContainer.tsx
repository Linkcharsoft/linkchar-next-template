'use client'
import * as Sentry from '@sentry/nextjs'
import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { PrimeReactProvider } from 'primereact/api'
import Tailwind from 'primereact/passthrough/tailwind'
import { useEffect, useRef } from 'react'
import { LISTENER_COOKIE_NAME } from '@/constants/auth'
import { CLARITY_ID } from '@/constants/env'
import useUserStore from '@/stores/userStore'
import ModalsProvider from './ModalsProvider'
import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
}

// PrimeReact ships en; other languages: import primelocale/{lang}.json + addLocale here, pass it to Calendar/Filters.

const ProvidersContainer = ({ children }: Props) => {
  const removeToken = useUserStore((s) => s.removeToken)
  const removeUser = useUserStore((s) => s.removeUser)
  const authListener = useRef<string | null>(null)
  const router = useRouter()

  // Polling: session cookie is httpOnly, so storage/BroadcastChannel can't observe it.
  useEffect(() => {
    const getCookie = (name: string): string | null => {
      const nameLenPlus = (name.length + 1)
      return document.cookie
        .split(';')
        .map(c => c.trim())
        .filter(cookie => cookie.slice(0, Math.max(0, nameLenPlus)) === `${name}=`)
        .map(cookie => decodeURIComponent(cookie.slice(Math.max(0, nameLenPlus))))[0] || null
    }

    authListener.current = getCookie(LISTENER_COOKIE_NAME) || null

    let isSyncing = false

    // router.refresh() leaves the page blank in WebKit when the proxy redirects it (Next 16.5), so ask first.
    const syncRoute = async (listener: string | null) => {
      isSyncing = true
      try {
        const { href } = globalThis.location
        const { type } = await fetch(href, { method: 'HEAD', redirect: 'manual', cache: 'no-store' })
        // Navigated meanwhile (e.g. the logout button): the answer is for another page, so the next tick asks again.
        if (href !== globalThis.location.href) return
        authListener.current = listener

        if (type === 'opaqueredirect') globalThis.location.reload()
        else router.refresh()
      } catch {
        // Offline: the listener stays outdated, so the next tick tries again.
      } finally {
        isSyncing = false
      }
    }

    const intervalId = setInterval(() => {
      const currentListener = getCookie(LISTENER_COOKIE_NAME) || null

      if (isSyncing || currentListener === authListener.current) {
        return
      }

      // Session ended: clear the store (static routes don't mount AuthHydrator).
      if (!currentListener) {
        removeToken()
        removeUser()
        Sentry.setUser(null)
      }

      syncRoute(currentListener)
    }, 2000)

    return () => clearInterval(intervalId)
  }, [removeToken, removeUser, router])

  // Clarity setup
  useEffect(() => {
    // if (!CLARITY_ID || APP_ENV !== 'production') return
    if (!CLARITY_ID) return
    import('@microsoft/clarity').then(({ default: Clarity }) => {
      Clarity.init(CLARITY_ID)
    })
  }, [])


  return (
    <PrimeReactProvider value={{ pt: Tailwind }}>
      <MotionConfig reducedMotion='user'>
        <LazyMotion features={domAnimation} strict>
          { children }
        </LazyMotion>
      </MotionConfig>

      <ModalsProvider/>
    </PrimeReactProvider>
  )
}

export default ProvidersContainer
