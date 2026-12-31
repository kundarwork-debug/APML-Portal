import { useCallback, useEffect, useState } from 'react'
import { getApmlAuth } from './firebase'
import { driveAlert } from './sweetalert'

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

function allowedUser(user) {
  return Boolean(user && user.emailVerified === true && isApmlAdminEmail(user.email))
}

let unauthorizedNoticeInProgress = false

async function rejectUnauthorizedUser(auth) {
  if (unauthorizedNoticeInProgress) return
  unauthorizedNoticeInProgress = true
  try {
    await auth.signOut()
  } catch (error) {
    console.error('Unable to clear unauthorized APML session:', error)
  }
  const message = 'This Google account is not approved for APML Portal administration. Access has been denied.'
  try {
    await driveAlert('Login Restricted', message, 'error')
  } catch {
    window.alert(`Login Restricted. ${message}`)
  } finally {
    unauthorizedNoticeInProgress = false
  }
}

export function useApmlAdminAuth() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [auth, setAuth] = useState(null)

  useEffect(() => {
    let active = true
    let unsubscribe = null

    getApmlAuth().then(async (instance) => {
      if (!active) return
      setAuth(instance)
      await instance.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL)
      unsubscribe = instance.onAuthStateChanged(async (nextUser) => {
        if (!active) return
        if (nextUser && !allowedUser(nextUser)) {
          setUser(null)
          await rejectUnauthorizedUser(instance)
          if (active) setLoading(false)
          return
        }
        setUser(nextUser || null)
        setLoading(false)
      })
    }).catch((error) => {
      console.error('Unable to initialise Firebase administrator authentication:', error)
      if (active) setLoading(false)
    })

    return () => {
      active = false
      if (unsubscribe) unsubscribe()
    }
  }, [])

  const signIn = useCallback(async () => {
    const instance = auth || await getApmlAuth()
    const provider = new window.firebase.auth.GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    if (typeof window.open !== 'function') {
      await instance.signInWithRedirect(provider)
      return
    }
    await instance.signInWithPopup(provider)
  }, [auth])

  const signOut = useCallback(async () => {
    const instance = auth || await getApmlAuth()
    await instance.signOut()
  }, [auth])

  const email = String(user?.email || '').toLowerCase().trim()
  return { admin: allowedUser(user), userEmail: email, loading, signIn, signOut }
}

export function useApmlPortalAuth() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let unsubscribe = null
    getApmlAuth().then(async (instance) => {
      if (!active) return
      await instance.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL)
      unsubscribe = instance.onAuthStateChanged(async (nextUser) => {
        if (!active) return
        if (nextUser?.isAnonymous) {
          setUser(null)
          setLoading(false)
          return
        }
        if (nextUser && !isApmlAllowedPortalUser(nextUser)) {
          setUser(null)
          setError('This Google account is not on the APML Portal access list. Use an approved APML account.')
          try { await instance.signOut() } catch (signOutError) { console.error('Unable to clear unauthorised APML session:', signOutError) }
          setLoading(false)
          return
        }
        setUser(nextUser || null)
        if (nextUser) setError('')
        setLoading(false)
      })
    }).catch((authError) => {
      console.error('Unable to initialise APML Portal authentication:', authError)
      if (active) {
        setError(String(authError?.message || '').includes('Firebase staging configuration is incomplete')
          ? authError.message
          : 'Sign-in service is temporarily unavailable. Please try again.')
        setLoading(false)
      }
    })
    return () => {
      active = false
      if (unsubscribe) unsubscribe()
    }
  }, [])

  const signIn = useCallback(async () => {
    setError('')
    const instance = await getApmlAuth()
    await instance.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL)
    const provider = new window.firebase.auth.GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    if (typeof window.open !== 'function') {
      await instance.signInWithRedirect(provider)
      return
    }
    await instance.signInWithPopup(provider)
  }, [])

  const signOut = useCallback(async () => {
    const instance = await getApmlAuth()
    await instance.signOut()
    setUser(null)
  }, [])

  const email = String(user?.email || '').toLowerCase().trim()
  return { user, email, loading, error, signIn, signOut }
}
