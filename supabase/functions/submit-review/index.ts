import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function jsonResponse(body: Record<string, string>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders,
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "Request body must be valid JSON." }, 400);
  }

  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return jsonResponse({ error: "Request body must be a JSON object." }, 400);
  }

  const body = payload as Record<string, unknown>;
  const email = body.user_email;
  const brand = body.brand_name;
  const review = body.review_text;

  if (
    typeof email !== "string" ||
    typeof brand !== "string" ||
    typeof review !== "string"
  ) {
    return jsonResponse({ error: "Email, brand, and review are required." }, 400);
  }

  const normalizedEmail = email.trim();
  const normalizedBrand = brand.trim();
  const normalizedReview = review.trim();

  if (
    normalizedEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    normalizedBrand.length === 0 ||
    normalizedBrand.length > 100 ||
    normalizedReview.length < 25 ||
    normalizedReview.length > 5000
  ) {
    return jsonResponse({ error: "Email, brand, or review is invalid." }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error("submit-review is missing Supabase environment configuration.");
    return jsonResponse({ error: "Review submission is unavailable." }, 500);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await supabase.from("public_reviews").insert({
    brand_name: normalizedBrand,
    user_email: normalizedEmail,
    review_text: normalizedReview,
    status: "pending",
  });

  if (error) {
    console.error("submit-review insert failed:", error.message);
    return jsonResponse({ error: "Unable to submit review." }, 500);
  }

  return jsonResponse({ success: "Review submitted for moderation." }, 201);
});
