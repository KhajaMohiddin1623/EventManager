import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface AiRequestBody {
  action: 'translate_recipe' | 'draft_presentation_copy' | 'generate_recipe';
  targetLanguage?: string;
  recipeName?: string;
  guestCount?: number;
  prepNotes?: string | null;
  ingredients?: Array<{ name: string; quantity: number; unit: string }>;
  eventContext?: {
    businessName: string;
    bookingRef: string;
    customerName: string;
    eventType: string;
    eventDate: string;
    venueName: string;
    guestCount: number;
    services: Array<{ name: string; category: string }>;
    menus: string[];
  };
}

async function callGemini(prompt: string, apiKey: string): Promise<string> {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json',
      'Api-Revision': '2026-05-20',
    },
    body: JSON.stringify({
      model: 'gemini-3.6-flash',
      input: prompt,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const outputs = Array.isArray(data?.outputs) ? data.outputs : [];
  const textParts = outputs
    .filter((o: { type?: string; text?: string }) => o.type === 'text' && typeof o.text === 'string')
    .map((o: { text: string }) => o.text);
  return textParts.join('\n').trim() || JSON.stringify(data);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiKey) {
      return new Response(
        JSON.stringify({
          error: 'GEMINI_API_KEY is not configured in Supabase Edge Function secrets.',
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = (await req.json()) as AiRequestBody;

    if (body.action === 'translate_recipe') {
      const lang = body.targetLanguage || 'Telugu';
      const lines = (body.ingredients ?? [])
        .map((i) => `- ${i.name}: ${i.quantity} ${i.unit}`)
        .join('\n');

      const prompt = `You are a professional South Indian / Hyderabadi catering assistant for MOIN EVENTS.
Translate the following catering recipe / kitchen ingredient sheet accurately into ${lang} so a cook who cannot read English can understand every ingredient and quantity clearly.
Keep numbers exact. For Telugu/Indian ingredient transliterations (e.g., Allam = అల్లం, Vellulli = వెల్లుల్లి, Geedipappu = జీడిపప్పు, Chicken Bralier = బ్రాయిలర్ చికెన్), translate to natural everyday kitchen ${lang} script.

Dish / Sheet: ${body.recipeName ?? 'Kitchen Ingredient Sheet'}
${body.guestCount ? `Guest Count: ${body.guestCount}` : ''}
${body.prepNotes ? `Preparation Notes: ${body.prepNotes}` : ''}

Ingredients:
${lines}

Format the response cleanly for WhatsApp & printing in ${lang} with clear bullet points and quantities.`;

      const text = await callGemini(prompt, geminiKey);
      return new Response(JSON.stringify({ text }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 'draft_presentation_copy' && body.eventContext) {
      const ctx = body.eventContext;
      const prompt = `You are drafting a warm, premium customer-facing quotation and WhatsApp message for "${ctx.businessName}".
CRITICAL BRAND RULE: Only mention "${ctx.businessName}". NEVER mention external vendor names, partner companies, or internal costs.

Booking Ref: ${ctx.bookingRef}
Customer Name: ${ctx.customerName}
Event Type: ${ctx.eventType}
Date: ${ctx.eventDate}
Venue: ${ctx.venueName}
Guest Count: ${ctx.guestCount}
Selected Services: ${ctx.services.map((s) => `${s.name} (${s.category})`).join(', ') || 'Custom Package'}
Selected Menus: ${ctx.menus.join(', ') || 'Custom Catering'}

Provide:
1. A short, polished **Customer Cover Note** (2–3 sentences) suitable for the printed quotation.
2. A concise, ready-to-send **WhatsApp Summary** for the customer.`;

      const text = await callGemini(prompt, geminiKey);
      return new Response(JSON.stringify({ text }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 'generate_recipe') {
      const dish = body.recipeName || 'Banquet Dish';
      const servings = body.guestCount || 10;
      const availableList = (body.ingredients ?? [])
        .map((i) => `${i.name} (${i.unit})`)
        .join(', ');

      const prompt = `You are a master Hyderabadi & Indian banquet catering chef.
Recommend a realistic, accurate scalable ingredient list for "${dish}" for exactly ${servings} servings.
STRICT INVENTORY RULE: Whenever a needed ingredient exists in the kitchen inventory list below, use its EXACT name verbatim (character-for-character) so our system matches it automatically. Do NOT invent synonyms for items already in this list. Only include an item outside this list if it is an essential core ingredient truly missing from inventory.
Available kitchen inventory:
${availableList || 'standard Indian kitchen ingredients'}

Return ONLY valid JSON (no markdown fences) in this exact shape:
{
  "category": "Main Course" | "Starter" | "Dessert" | "Breads" | "Accompaniment",
  "suggested_price": 150,
  "prep_notes": "Brief 1-2 sentence cooking summary.",
  "ingredients": [
    { "name": "Exact Inventory Name", "quantity": 1, "unit": "kg" | "g" | "l" | "ml" | "pcs" | "pkt" | "box" | "tin" | "set" }
  ]
}`;

      const text = await callGemini(prompt, geminiKey);
      return new Response(JSON.stringify({ text }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Unsupported action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'AI request failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
