import { initializeApp } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import * as logger from "firebase-functions/logger";
import { defineSecret } from "firebase-functions/params";
import { onValueWritten } from "firebase-functions/v2/database";

const SUPABASE_URL = "https://ivnlscjnhxgsgzwbayxo.supabase.co";
const FIREBASE_DATABASE_URL =
  "https://portalapml-default-rtdb.asia-southeast1.firebasedatabase.app";

const supabaseServiceRoleKey = defineSecret("SUPABASE_SERVICE_ROLE_KEY");
const firebaseApp = initializeApp({ databaseURL: FIREBASE_DATABASE_URL });
const database = getDatabase(firebaseApp);

async function syncDirectorySnapshot(event, directory) {
  // Always read the latest snapshot. Delayed deliveries cannot replay old payloads.
  const snapshot = await database.ref(directory).get();
  const raw = snapshot.val() || {};
  const records = Object.entries(raw)
    .filter(([, record]) =>
      record !== null && typeof record === "object" && !Array.isArray(record)
    )
    .map(([id, record]) => ({ id, ...record }));

  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/rpc/ai_sync_portal_directory_event`,
    {
      method: "POST",
      headers: {
        apikey: supabaseServiceRoleKey.value(),
        Authorization: `Bearer ${supabaseServiceRoleKey.value()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_directory: directory,
        p_records: records,
        p_event_time: event.time,
        p_event_id: event.id,
      }),
    }
  );

  const responseText = await response.text();
  if (!response.ok) {
    throw new Error(`Supabase sync failed (${response.status}): ${responseText.slice(0, 1000)}`);
  }

  let result;
  try {
    result = responseText ? JSON.parse(responseText) : {};
  } catch {
    throw new Error("Supabase sync returned invalid JSON");
  }
  if (result?.success === false) {
    throw new Error(result.error || "Supabase rejected the directory sync");
  }

  logger.info("Firebase directory snapshot indexed", {
    directory, eventId: event.id, recordCount: records.length, result,
  });
}

const triggerOptions = {
  instance: "portalapml-default-rtdb",
  region: "asia-southeast1",
  retry: true,
  secrets: [supabaseServiceRoleKey],
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 5,
};

export const syncHubBranchDirectory = onValueWritten(
  { ...triggerOptions, ref: "/directory" },
  (event) => syncDirectorySnapshot(event, "directory")
);

export const syncFieldOfficerDirectory = onValueWritten(
  { ...triggerOptions, ref: "/field_officers" },
  (event) => syncDirectorySnapshot(event, "field_officers")
);
