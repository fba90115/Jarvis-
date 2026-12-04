// Estimates the food in a photo. Only accounts listed in public.photo_access
// may use it, each up to DAILY_CAP photos a day. The photo is passed to the
// model and is not stored.
import Anthropic from "npm:@anthropic-ai/sdk@1.17.0";
import { zodOutputFormat } from "npm:@anthropic-ai/sdk@1.17.0/helpers/zod";
import { z } from "npm:zod@4.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const DAILY_CAP = 30;
const MAX_IMAGE_B64 = 1_500_000; // the app sends a resized JPEG well under this
const MODEL = "claude-opus-5-5";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const Estimate = z.object({
  items: z.array(z.object({
    name: z.string(),
    match: z.string().nullable(),
    servings: z.number(),
    portion: z.string(),
    kcal: z.number(),
    p: z.number(),
    c: z.number(),
    f: z.number(),
  })),
  note: z.string(),
});

const SYSTEM = `You estimate the nutrition of food shown in a photo for a food diary used in Singapore.

List each distinct food or drink you can see as one item. For each item give:
- name: a short plain name.
- match: if the item is one of the dishes in the reference list the user supplies, copy that dish's name exactly as listed; otherwise null. Only match when the dish really is the same thing, not merely similar.
- servings: when match is set, how many of that dish's listed serving are in the photo (0.5 for half a plate, 2 for two pieces). When match is null, use 1.
- portion: what you are counting, in everyday words with a rough weight or volume, for example "1 plate, about 350 g".
- kcal, p, c, f: your estimate of calories and grams of protein, carbohydrate and fat for the amount in the photo. Give these even when match is set.

Estimate the amount from visible cues such as plate size, cutlery and hands. Hidden oil, sugar and sauces can't be seen, so assume typical preparation. If something is too unclear to identify, leave it out and say so in note. Use note (one or two short sentences) for what you were unsure about. If the photo shows no food or drink, return an empty items list and say so in note.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method" });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who } = await admin.auth.getUser(token);
  const user = who?.user;
  if (!user?.email) return reply(401, { error: "signin" });

  const { data: access } = await admin.from("photo_access").select("email").eq("email", user.email.toLowerCase()).maybeSingle();
  const allowed = !!access;

  let body: { check?: boolean; image?: string; dishes?: string[] };
  try { body = await req.json(); } catch { return reply(400, { error: "bad_request" }); }
  if (body.check) return reply(200, { allowed });
  if (!allowed) return reply(403, { error: "not_enabled" });

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return reply(503, { error: "not_configured" });

  const image = typeof body.image === "string" ? body.image : "";
  if (!image || image.length > MAX_IMAGE_B64 || !/^[A-Za-z0-9+/]+=*$/.test(image)) return reply(400, { error: "bad_image" });
  const dishes = Array.isArray(body.dishes)
    ? body.dishes.filter((d) => typeof d === "string").slice(0, 300).map((d) => d.slice(0, 120))
    : [];

  const day = new Date().toISOString().slice(0, 10);
  const { data: used } = await admin.from("photo_usage").select("n").eq("user_id", user.id).eq("day", day).maybeSingle();
  const n = used?.n ?? 0;
  if (n >= DAILY_CAP) return reply(429, { error: "daily_cap", cap: DAILY_CAP });
  await admin.from("photo_usage").upsert({ user_id: user.id, day, n: n + 1 });

  const client = new Anthropic({ apiKey });
  try {
    const res = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: "medium", format: zodOutputFormat(Estimate) },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
          { type: "text", text: `Reference list of dishes, one per line as "name | serving":\n${dishes.join("\n")}\n\nEstimate the food in this photo.` },
        ],
      }],
    });
    if (res.stop_reason === "refusal" || !res.parsed_output) return reply(422, { error: "no_estimate" });
    const u = res.usage;
    return reply(200, {
      ...res.parsed_output,
      usage: { model: res.model, input: u.input_tokens, output: u.output_tokens },
      left: DAILY_CAP - n - 1,
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) return reply(503, { error: "bad_key" });
    if (err instanceof Anthropic.RateLimitError) return reply(503, { error: "busy" });
    if (err instanceof Anthropic.APIError) {
      console.error("anthropic", err.status, err.message);
      return reply(502, { error: "model_error" });
    }
    console.error(err);
    return reply(500, { error: "server" });
  }
});
