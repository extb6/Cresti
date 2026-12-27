import { headers } from "next/headers";
import { sendUserEmail } from "./email";

/** Best-effort security alert sent after a successful password (and 2FA) sign-in. */
export async function sendLoginAlert(userId: number, email: string): Promise<void> {
  try {
    const h = await headers();
    const ip = (h.get("x-forwarded-for") || h.get("x-real-ip") || "Unknown").split(",")[0].trim();
    const when =
      new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";
    await sendUserEmail(userId, {
      event: "login_alert",
      headline: "New sign-in to your Recoverly account.",
      details: [
        { label: "Account", value: email },
        { label: "Time", value: when },
        { label: "IP address", value: ip || "Unknown" },
      ],
    });
  } catch {
    /* best effort */
  }
}
