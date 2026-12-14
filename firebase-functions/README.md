# APML Firebase Directory Auto-Sync

This Firebase Functions code keeps the APML ChatMate public knowledge index synchronized with these Realtime Database paths:

- `/directory` — Hub & Branch Directory
- `/field_officers` — Field Officer Directory

The root-level Realtime Database listeners catch writes anywhere below each path, including Firebase Console edits, portal writes, bulk imports, soft deletions and permanent deletions. Each invocation reads the latest full snapshot and submits it to the event-aware Supabase RPC. Supabase serializes updates per directory, ignores older event deliveries, and makes retries idempotent.

## Prerequisites

- Firebase project: `portalapml`
- Realtime Database instance: `portalapml-default-rtdb`
- Functions region: `asia-southeast1`
- Node.js 20
- Firebase CLI authenticated with deploy permissions
- Firebase project on the Blaze (pay-as-you-go) plan; Cloud Functions deployment may incur usage charges
- The Supabase migration `20261214120000_firebase_directory_event_sync.sql` applied to project `ivnlscjnhxgsgzwbayxo`

## Configure the server-side secret

From the repository root, run:

```bash
firebase functions:secrets:set SUPABASE_SERVICE_ROLE_KEY --project portalapml
```

Paste the Supabase **service_role** key only into the secure CLI prompt. Do not put it in source files, GitHub, browser code, or chat.

## Install and deploy

From the repository root:

```bash
cd firebase-functions
npm install
cd ..
firebase deploy --only functions:directory-sync --project portalapml
```

The deployment creates two background functions:

- `syncHubBranchDirectory`
- `syncFieldOfficerDirectory`

## Verification

After deployment, change a test record in each directory and verify the corresponding Supabase source metadata and chunks update. Also test a soft delete (`isDeleted: true`) and a permanent delete. The AI public search index must no longer return either deleted record.

Check Firebase Functions logs for successful messages and retry/error messages. Do not mark the task complete until both functions deploy and the create/update/delete tests pass.
