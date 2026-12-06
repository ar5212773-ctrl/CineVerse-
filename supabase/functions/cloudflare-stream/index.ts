import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE_ORIGINS = new Set([
  "https://ar5212773-ctrl.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": SITE_ORIGINS.has(origin) ? origin : "https://ar5212773-ctrl.github.io",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function getConfig() {
  const url = Deno.env.get("SUPABASE_URL");
  const secretMap = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  const serviceKey = secretMap.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const accountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
  const apiToken = Deno.env.get("CLOUDFLARE_API_TOKEN");
  const customerSubdomain = Deno.env.get("CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN");
  if (!url || !serviceKey) throw new Error("Supabase server credentials are unavailable.");
  if (!accountId || !apiToken || !customerSubdomain) {
    throw new Error("Cloudflare Stream is not configured yet. Add CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN in Supabase Edge Function secrets.");
  }
  return {
    supabase: createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }),
    accountId, apiToken, customerSubdomain,
  };
}

async function getUser(req: Request, supabase: ReturnType<typeof createClient>) {
  const header = req.headers.get("Authorization") || "";
  const jwt = header.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!jwt) return null;
  const { data, error } = await supabase.auth.getUser(jwt);
  if (error || !data.user) return null;
  return data.user;
}

function isOwner(user: any) {
  return !!user
    && String(user.email || "").toLowerCase() === "ar5212773@gmail.com"
    && user.app_metadata?.role === "admin"
    && user.app_metadata?.cineverse_owner === true;
}

function b64(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function cfUrl(accountId: string, path: string) {
  return `https://api.cloudflare.com/client/v4/accounts/${accountId}/stream${path}`;
}

async function cloudflareRequest(url: string, token: string, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const message = payload.errors?.map((e: any) => e.message).filter(Boolean).join("; ")
      || `Cloudflare API returned HTTP ${response.status}`;
    throw new Error(message);
  }
  return payload;
}

async function findTarget(supabase: ReturnType<typeof createClient>, targetType: string, targetId: string) {
  if (targetType === "movie") {
    const { data, error } = await supabase.from("movies")
      .select("id,title,status,stream_uid,stream_status")
      .eq("id", targetId).maybeSingle();
    if (error) throw error;
    return data ? { table: "movies", kind: "movie", ...data } : null;
  }
  if (targetType === "episode") {
    const { data, error } = await supabase.from("episodes")
      .select("id,title,status,stream_uid,stream_status,season_id")
      .eq("id", targetId).maybeSingle();
    if (error) throw error;
    return data ? { table: "episodes", kind: "episode", ...data } : null;
  }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed." }, 405);

  try {
    const { supabase, accountId, apiToken, customerSubdomain } = getConfig();
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");

    if (action === "create-upload" || action === "sync-status") {
      const user = await getUser(req, supabase);
      if (!isOwner(user)) return json(req, { error: "Owner access required." }, 403);
      const targetType = String(body.targetType || "");
      const targetId = String(body.targetId || "");
      if (!/^[0-9a-f-]{36}$/i.test(targetId)) return json(req, { error: "Invalid movie or episode ID." }, 400);
      const target = await findTarget(supabase, targetType, targetId);
      if (!target) return json(req, { error: "Movie or episode not found." }, 404);

      if (action === "create-upload") {
        const fileSize = Number(body.fileSize);
        const fileName = String(body.fileName || "CineVerse video").slice(0, 240);
        const maxDurationSeconds = Number(body.maxDurationSeconds || 14400);
        if (!Number.isSafeInteger(fileSize) || fileSize < 1 || fileSize >= 30 * 1024 ** 3) {
          return json(req, { error: "Choose a video file smaller than 30 GB." }, 400);
        }
        if (!Number.isSafeInteger(maxDurationSeconds) || maxDurationSeconds < 30 || maxDurationSeconds > 14400) {
          return json(req, { error: "Maximum video duration must be between 30 seconds and 4 hours." }, 400);
        }
        const metadata = [
          `name ${b64(fileName)}`,
          `maxDurationSeconds ${b64(String(maxDurationSeconds))}`,
          "requiresignedurls",
          `allowedorigins ${b64("https://ar5212773-ctrl.github.io")}`,
        ].join(",");
        const response = await fetch(cfUrl(accountId, "?direct_user=true"), {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiToken}`,
            "Tus-Resumable": "1.0.0",
            "Upload-Length": String(fileSize),
            "Upload-Metadata": metadata,
            "Upload-Creator": user.id,
          },
        });
        if (!response.ok) {
          const details = await response.text();
          throw new Error(`Cloudflare could not create the upload session (HTTP ${response.status}): ${details.slice(0, 500)}`);
        }
        const uploadUrl = response.headers.get("Location");
        const streamUid = response.headers.get("stream-media-id");
        if (!uploadUrl || !streamUid) throw new Error("Cloudflare did not return the upload URL and Stream video ID.");
        const { error: updateError } = await supabase.from(target.table).update({
          stream_uid: streamUid, stream_status: "uploading", stream_ready_at: null, playback_type: "cloudflare",
          ...(target.table === "movies" ? { stream_url: null } : { video_url: null }),
        }).eq("id", targetId);
        if (updateError) throw updateError;
        return json(req, { uploadUrl, streamUid, protocol: "tus", maxChunkSize: 50 * 1024 * 1024 });
      }

      if (!target.stream_uid) return json(req, { error: "No Cloudflare Stream video is linked to this title yet." }, 409);
      const result = await cloudflareRequest(cfUrl(accountId, `/${encodeURIComponent(target.stream_uid)}`), apiToken);
      const video = result.result || {};
      const streamStatus = video.readyToStream ? "ready" : (video.status?.state === "error" ? "error" : "processing");
      const { error: updateError } = await supabase.from(target.table).update({
        stream_status: streamStatus,
        stream_ready_at: streamStatus === "ready" ? new Date().toISOString() : null,
      }).eq("id", targetId);
      if (updateError) throw updateError;
      return json(req, { streamUid: target.stream_uid, streamStatus, readyToStream: !!video.readyToStream, duration: video.duration || null, errorReason: video.status?.errorReasonText || null });
    }

    if (action === "playback") {
      const targetType = String(body.targetType || "");
      const targetId = String(body.targetId || "");
      if (!/^[0-9a-f-]{36}$/i.test(targetId)) return json(req, { error: "Invalid movie or episode ID." }, 400);
      const target = await findTarget(supabase, targetType, targetId);
      if (!target) return json(req, { error: "Title not found." }, 404);
      let isPublished = target.status === "published";
      if (target.kind === "episode") {
        const { data: season, error } = await supabase.from("seasons")
          .select("id,status,series_id,movies!inner(status)")
          .eq("id", target.season_id).maybeSingle();
        if (error) throw error;
        isPublished = isPublished && season?.status === "published" && season?.movies?.status === "published";
      }
      if (!isPublished) return json(req, { error: "This title is not published." }, 404);
      if (target.stream_status !== "ready" || !target.stream_uid) {
        return json(req, { error: "Video is still processing or has not been uploaded yet." }, 409);
      }
      const tokenResult = await cloudflareRequest(
        cfUrl(accountId, `/${encodeURIComponent(target.stream_uid)}/token`), apiToken, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 6 * 60 * 60 }),
        },
      );
      const signedToken = tokenResult.result?.token;
      if (!signedToken) throw new Error("Cloudflare did not return a playback token.");
      const manifestUrl = `https://customer-${customerSubdomain}.cloudflarestream.com/${signedToken}/manifest/video.m3u8`;
      return json(req, { playbackUrl: manifestUrl, expiresIn: 21600, playbackType: "hls" });
    }

    return json(req, { error: "Unknown action." }, 400);
  } catch (error) {
    console.error("cloudflare-stream:", error);
    return json(req, { error: error instanceof Error ? error.message : "Unexpected Cloudflare Stream integration error." }, 500);
  }
});
