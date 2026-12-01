import { createHash } from "node:crypto";
import type { Bootstrap } from "@/lib/domain";

/** Hash the entire authorised representation, including its user, permissions and memberships. */
export function workspaceValidator(body: string) {
  return 'W/"' + createHash("sha256").update(body).digest("base64url") + '"';
}

export function workspaceResponse(data: Bootstrap, previous: string | null) {
  const body = JSON.stringify(data);
  const etag = workspaceValidator(body);
  const headers = {
    ETag: etag,
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
  };
  if (
    previous
      ?.split(",")
      .some((entry) => entry.trim() === etag || entry.trim() === "*")
  )
    return new Response(null, { status: 304, headers });
  return new Response(body, {
    headers: { ...headers, "Content-Type": "application/json" },
  });
}
