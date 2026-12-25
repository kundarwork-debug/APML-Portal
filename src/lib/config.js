/**
 * Centralized public runtime configuration for APML Portal.
 * Values here are public client identifiers / endpoints — never secrets.
 */
export const AI_API_URL =
  import.meta.env.VITE_AI_API_URL ||
  'https://apml-ai-rate-assistant-api.kundar-work.workers.dev'

const useStagingFirebase = import.meta.env.VITE_FIREBASE_ENVIRONMENT === 'staging'

export const DRIVE_WORKER_URL =
  import.meta.env.VITE_APML_API_BASE ||
  import.meta.env.VITE_DRIVE_WORKER_URL ||
  (useStagingFirebase ? '' : 'https://apml-drive-api.kundar-work.workers.dev')

if (typeof window !== 'undefined' && DRIVE_WORKER_URL && !window.APML_API_BASE) {
  window.APML_API_BASE = DRIVE_WORKER_URL
}
