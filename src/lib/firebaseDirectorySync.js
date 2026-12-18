const ENDPOINT = "https://ivnlscjnhxgsgzwbayxo.supabase.co/functions/v1/sync-firebase-directory";

export async function syncFirebaseDirectory(appName, path, portalUser = null) {
  try {
    const firebase = window.firebase;
    if (!firebase) return { success: false, reason: "Firebase SDK unavailable" };
    const app = firebase.app(appName);
    const user = portalUser || firebase.auth(app).currentUser;
    if (!user) return { success: false, reason: "Portal sign-in required" };
    const token = await user.getIdToken();
    const snapshot = await firebase.database(app).ref(path).once("value");
    const value = snapshot.val() || {};
    const records = Object.entries(value)
      .filter(([, record]) => record && typeof record === "object")
      .map(([id, record]) => ({ id, ...record }));
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ directory: path, records }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) {
      throw new Error(result.error || "Directory index update failed");
    }
    console.info("[RateMate] Firebase directory synced", path, result.result);
    return result;
  } catch (error) {
    console.error("[RateMate] Firebase directory sync failed", path, error);
    return { success: false, error: String(error?.message || error) };
  }
}
