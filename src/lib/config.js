/**
 * Centralized public runtime configuration for APML Portal.
 * Values here are public client identifiers / endpoints — never secrets.
 */
export const AI_API_URL =
  import.meta.env.VITE_AI_API_URL ||
  'https://apml-ai-rate-assistant-api.kundar-work.workers.dev'

export const DRIVE_WORKER_URL =
  import.meta.env.VITE_DRIVE_WORKER_URL ||
  'https://apml-drive-api.kundar-work.workers.dev'
