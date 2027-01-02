import { useCallback, useEffect, useState } from 'react'
import { getApmlAuth } from './firebase'
import { supabase } from './supabase'

function withTimeout(promise, ms, message) {
  let timer
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = window.setTimeout(() => reject(new Error(message)), ms)
    }),
  ]).finally(() => window.clearTimeout(timer))
}

export const PORTAL_ADMIN_EMAILS = new Set(['kundar701@gmail.com', 'kundar.work@gmail.com'])
export const PORTAL_DOMAIN = '@agarwalpackers.com'

export function isApmlAdminEmail(email) {
  return PORTAL_ADMIN_EMAILS.has(String(email || '').toLowerCase().trim())
}

export function isApmlAllowedPortalUser(user) {
  const email = String(user?.email || '').toLowerCase().trim()
  return Boolean(user && user.emailVerified === true && (PORTAL_ADMIN_EMAILS.has(email) || email.endsWith(PORTAL_DOMAIN)))
}

export function getApmlUserRole(email) {
  return isApmlAdminEmail(email) ? 'Admin' : 'Normal user'
}

async function establishFirebaseSession(session) {
  if (!session?.access_token) throw new Error('Your Supabase session is missing. Please sign in again.')
  const email = String(session.user?.email || '').toLowerCase().trim()
  const confirmed = Boolean(session.user?.email_confirmed_at || session.user?.confirmed_at)
  if (!confirmed || !(isApmlAdminEmail(email) || email.endsWith(PORTAL_DOMAIN))) {
    throw new Error('This Google account is not on the APML Portal access list.')
  }
  const workerUrl = String(import.meta.env.VITE_DRIVE_WORKER_URL || '').replace(/\/+$/, '')
  if (!workerUrl) throw new Error('The secure APML authentication bridge is not configured for this preview.')
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 15000)
  let response
  try {
    response = await fetch(workerUrl + '/auth/firebase-token', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
      signal: controller.signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('APML sign-in is taking too long. Please check your connection and try again.')
    }
    throw error
  } finally {
    window.clearTimeout(timeout)
  }
  const payload = await response.json().catch(() => ({}))
  if (!response.ok || !payload.firebaseToken) {
    throw new Error(payload.error || 'Could not establish the secure Firebase session. Please try again.')
  }
  const firebaseAuth = await getApmlAuth()
  await withTimeout(
    firebaseAuth.signInWithCustomToken(payload.firebaseToken),
    15000,
    'Firebase is taking too long to finish signing you in. Please try again.'
  )
  const firebaseUser = firebaseAuth.currentUser
  if (!firebaseUser) throw new Error('Firebase did not establish the secure portal session.')
  return {
    ...firebaseUser,
    email,
    emailVerified: true,
    displayName: session.user?.user_metadata?.full_name || session.user?.user_metadata?.name || email.split('@')[0],
    photoURL: session.user?.user_metadata?.avatar_url || session.user?.user_metadata?.picture || '',
    uid: firebaseUser.uid,
  }
}

export function useApmlPortalAuth() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let generation = 0
    let lastToken = null
    const processSession = async (session) => {
      const nextToken = session?.access_token || ''
      if (nextToken === lastToken) return
      lastToken = nextToken
      const run = ++generation
      if (!nextToken) {
        try {
          const firebaseAuth = await getApmlAuth()
          if (firebaseAuth.currentUser) await firebaseAuth.signOut()
        } catch (signOutError) {
          console.warn('Firebase session cleanup skipped:', signOutError)
        }
        if (active && run === generation) {
          setUser(null)
          setError('')
          setLoading(false)
        }
        return
      }
      if (active) { setLoading(true); setError('') }
      try {
        const portalUser = await establishFirebaseSession(session)
        if (active && run === generation) {
          setUser(portalUser)
          setError('')
          setLoading(false)
        }
      } catch (authError) {
        const message = authError?.message || 'Sign-in could not be completed. Please try again.'
        // Mark the local session as cleared before Supabase emits SIGNED_OUT,
        // so that event does not race with and erase the useful error message.
        lastToken = ''
        try { await supabase.auth.signOut() } catch {}
        try {
          const firebaseAuth = await getApmlAuth()
          if (firebaseAuth.currentUser) await firebaseAuth.signOut()
        } catch {}
        if (active && run === generation) {
          setUser(null)
          setError(message)
          setLoading(false)
        }
      }
    }

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      Promise.resolve().then(() => processSession(session))
    })
    withTimeout(
      supabase.auth.getSession(),
      12000,
      'Session check is taking too long. Please refresh the page or sign in again.'
    ).then(({ data, error: sessionError }) => {
      if (sessionError) throw sessionError
      return processSession(data?.session || null)
    }).catch((sessionError) => {
      if (active) {
        setError(sessionError?.message || 'Unable to restore your sign-in session.')
        setLoading(false)
      }
    })

    return () => {
      active = false
      generation++
      listener?.subscription?.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async () => {
    setError('')
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: { prompt: 'select_account' },
      },
    })
    if (signInError) throw signInError
  }, [])

  const signOut = useCallback(async () => {
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) throw signOutError
    try {
      const firebaseAuth = await getApmlAuth()
      if (firebaseAuth.currentUser) await firebaseAuth.signOut()
    } finally {
      setUser(null)
    }
  }, [])

  const email = String(user?.email || '').toLowerCase().trim()
  return { user, email, loading, error, signIn, signOut }
}

export function useApmlAdminAuth() {
  const portal = useApmlPortalAuth()
  const admin = Boolean(portal.user && isApmlAdminEmail(portal.email))
  return { admin, userEmail: portal.email, loading: portal.loading, signIn: portal.signIn, signOut: portal.signOut }
}
