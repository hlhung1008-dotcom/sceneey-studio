// Serves images uploaded from the admin page (stored in D1), cached at the edge.
import { wrap } from "../../../lib/cf/common.js";
export const onRequestGet = wrap(async ({ request, env, params, waitUntil }) => {
  const id = String(params.id || "");
  if (!/^[a-z0-9]{6,40}$/.test(id)) return new Response("Not found", { status: 404 });
  const cache = caches.default;
  // versioned cache key: bumped when stored images were rewritten (metadata cleanup), so old edge copies are never served
  const key = new Request(new URL(request.url).origin + "/api/media/" + id + "?v=2");
  const hit = await cache.match(key);
  if (hit) return hit;
  const row = await env.DB.prepare("SELECT type, data FROM media WHERE id = ?").bind(id).first();
  if (!row) return new Response("Not found", { status: 404 });
  const res = new Response(new Uint8Array(row.data), { headers: { "content-type": row.type, "cache-control": "public, max-age=31536000, immutable" } });
  waitUntil(cache.put(key, res.clone()));
  return res;
});
