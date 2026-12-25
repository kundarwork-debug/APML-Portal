#!/usr/bin/env node
/**
 * Safe, read-only-on-production migration script for APML Portal RTDB.
 *
 * Guarantees:
 * - Production database is strictly read-only (GET requests only).
 * - Never prints personal data, emails, phone numbers, URLs, or record values.
 *   Only prints top-level node names and integer key counts.
 * - Checks existing staging data before writing.
 * - Default mode is --dry-run (writes nothing).
 * - --merge adds missing keys into staging without overwriting existing staging keys.
 * - --force-overwrite replaces staging top-level nodes (explicit opt-in required).
 *
 * Optional env auth (when databases are locked behind rules):
 * - PROD_AUTH_TOKEN / STAGING_AUTH_TOKEN (Firebase OAuth2 access token or DB secret)
 * - FIREBASE_TOKEN (CLI token fallback)
 */

const PROD_DB = (process.env.PROD_FIREBASE_DB_URL || 'https://portalapml-default-rtdb.asia-southeast1.firebasedatabase.app').replace(/\/+$/, '')
const STAGING_DB = (process.env.STAGING_FIREBASE_DB_URL || 'https://portalapml-staging-2667f-default-rtdb.asia-southeast1.firebasedatabase.app').replace(/\/+$/, '')

if (PROD_DB === STAGING_DB) {
  console.error('Refusing to run: PROD and STAGING database URLs are identical.')
  process.exit(1)
}
if (!STAGING_DB.includes('staging')) {
  console.error('Safety check failed: target URL does not contain "staging".')
  process.exit(1)
}

const args = new Set(process.argv.slice(2))
const MODE = args.has('--force-overwrite') ? 'force-overwrite' : args.has('--merge') ? 'merge' : 'dry-run'

const PROD_TOKEN = process.env.PROD_AUTH_TOKEN || process.env.FIREBASE_TOKEN || ''
const STAGING_TOKEN = process.env.STAGING_AUTH_TOKEN || process.env.FIREBASE_TOKEN || ''

function buildUrl(base, path, token, query = '') {
  const params = []
  if (query) params.push(query)
  if (token) params.push(`access_token=${encodeURIComponent(token)}`)
  const qs = params.length ? `?${params.join('&')}` : ''
  return `${base}/${path}.json${qs}`
}

async function getJson(base, path, token, query = '') {
  const res = await fetch(buildUrl(base, path, token, query), { method: 'GET' })
  if (!res.ok) throw new Error(`GET ${path} failed with HTTP ${res.status}`)
  return res.json()
}

async function patchJson(base, path, payload, token) {
  const res = await fetch(buildUrl(base, path, token), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`PATCH ${path} failed with HTTP ${res.status}`)
  return res.json()
}

async function putJson(base, path, payload, token) {
  const res = await fetch(buildUrl(base, path, token), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`PUT ${path} failed with HTTP ${res.status}`)
  return res.json()
}

function isPlainObject(v) {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v))
}

function keyCount(v) {
  if (isPlainObject(v)) return Object.keys(v).length
  if (Array.isArray(v)) return v.length
  return v == null ? 0 : 1
}

async function main() {
  console.log(`APML RTDB Migration mode: ${MODE}`)
  console.log('Source: production (READ-ONLY)')
  console.log('Target: staging (portalapml-staging-2667f)')

  const prodTop = await getJson(PROD_DB, '', PROD_TOKEN, 'shallow=true')
  const stagingTop = await getJson(STAGING_DB, '', STAGING_TOKEN, 'shallow=true')
  const prodNodes = isPlainObject(prodTop) ? Object.keys(prodTop).sort() : []
  const stagingNodes = new Set(isPlainObject(stagingTop) ? Object.keys(stagingTop) : [])

  if (!prodNodes.length) {
    console.error('No top-level nodes returned from production.')
    process.exit(1)
  }

  const report = []
  for (const node of prodNodes) {
    const prodData = await getJson(PROD_DB, encodeURIComponent(node), PROD_TOKEN)
    const stagingData = stagingNodes.has(node)
      ? await getJson(STAGING_DB, encodeURIComponent(node), STAGING_TOKEN)
      : null

    const prodCount = keyCount(prodData)
    const stagCount = keyCount(stagingData)
    let missingCount = 0
    let overlapCount = 0
    let missingEntries = null

    if (isPlainObject(prodData)) {
      const stagObj = isPlainObject(stagingData) ? stagingData : {}
      const missing = {}
      for (const [k, v] of Object.entries(prodData)) {
        if (Object.prototype.hasOwnProperty.call(stagObj, k)) overlapCount++
        else {
          missing[k] = v
          missingCount++
        }
      }
      missingEntries = missing
    } else if (stagingData == null && prodData != null) {
      missingCount = prodCount
    }

    let action = 'skip'
    if (MODE === 'force-overwrite') {
      action = 'overwrite'
      await putJson(STAGING_DB, encodeURIComponent(node), prodData, STAGING_TOKEN)
    } else if (MODE === 'merge') {
      if (isPlainObject(prodData) && missingCount > 0) {
        if (stagingData == null) {
          await putJson(STAGING_DB, encodeURIComponent(node), missingEntries, STAGING_TOKEN)
        } else {
          await patchJson(STAGING_DB, encodeURIComponent(node), missingEntries, STAGING_TOKEN)
        }
        action = `merged(+${missingCount})`
      } else if (!isPlainObject(prodData) && stagingData == null && prodData != null) {
        await putJson(STAGING_DB, encodeURIComponent(node), prodData, STAGING_TOKEN)
        action = 'copied'
      } else {
        action = 'up-to-date'
      }
    } else {
      action = missingCount > 0 ? `would-add(+${missingCount})` : 'no-change'
    }

    let verifiedCount = stagCount
    if (MODE !== 'dry-run') {
      const verifyShallow = await getJson(STAGING_DB, encodeURIComponent(node), STAGING_TOKEN, 'shallow=true')
      verifiedCount = keyCount(verifyShallow)
    }

    report.push({ node, prodCount, stagBefore: stagCount, overlapCount, missingCount, action, verifiedAfter: verifiedCount })
  }

  console.table(report)

  if (MODE === 'dry-run') {
    console.log('\nDry run complete. No data was modified in staging or production.')
    console.log('Re-run with --merge to copy only missing keys into staging safely.')
  } else {
    console.log('\nMigration complete. Production database was only read (never written).')
  }
}

main().catch((err) => {
  console.error('Migration failed:', err.message || err)
  process.exit(1)
})
