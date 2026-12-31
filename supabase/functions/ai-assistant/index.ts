import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface AiRequestBody {
  action:
    | 'translate_recipe'
    | 'draft_presentation_copy'
    | 'generate_recipe'
    | 'suggest_menu'
    | 'draft_payment_reminder'
    | 'ask_copilot'
    | 'generate_dish_image';
  targetLanguage?: string;
  recipeName?: string;
  menuName?: string;
  guestCount?: number;
  prepNotes?: string | null;
  availableRecipes?: Array<{ id: string; name: string; category: string; price: number }>;
  ingredients?: Array<{ name: string; quantity: number; unit: string }>;
  reminderContext?: {
    businessName: string;
    customerName: string;
    bookingRef: string;
    eventTitle: string;
    eventDate: string;
    balanceDue: string;
    dueDate?: string | null;
  };
  copilotQuestion?: string;
  copilotContext?: {
    businessName: string;
    userRole: string;
    upcomingEventsCount: number;
    pendingBalanceTotal: string;
    recipesCount: number;
    menusCount: number;
    lowStockCount: number;
    lowStockNames: string[];
    sampleRecipes: string[];
  };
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
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-3.5-flash-lite';
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json',
      'Api-Revision': '2026-05-20',
    },
    body: JSON.stringify({
      model,
      input: prompt,
      generation_config: {
        thinking_level: 'minimal',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    output_text?: string;
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; text?: string }>;
    }>;
    outputs?: Array<{ type?: string; text?: string }>;
  };

  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }

  // Current Interactions API (Api-Revision: 2026-05-20) returns timeline steps
  const steps = Array.isArray(data?.steps) ? data.steps : [];
  const stepTexts: string[] = [];
  for (const step of steps) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const part of step.content) {
        if (part.type === 'text' && typeof part.text === 'string') {
          stepTexts.push(part.text);
        }
      }
    }
  }
  if (stepTexts.length > 0) {
    return stepTexts.join('\n').trim();
  }

  // Fallback if an older outputs array is returned
  const outputs = Array.isArray(data?.outputs) ? data.outputs : [];
  const textParts = outputs
    .filter((o) => o.type === 'text' && typeof o.text === 'string')
    .map((o) => o.text as string);
  if (textParts.length > 0) {
    return textParts.join('\n').trim();
  }

  return JSON.stringify(data);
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

      const prompt = `You are a professional Vijayawada (Coastal Andhra) catering assistant for MOIN EVENTS.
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
1. A short, polished Customer Cover Note (2–3 sentences) suitable for the printed quotation.
2. A concise, ready-to-send WhatsApp Summary for the customer.
Do NOT use Markdown symbols (no ###, no **, no ---); use clean plain text and simple line breaks.`;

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

      const prompt = `You are a master Vijayawada (Coastal Andhra) banquet catering chef.
Analyze the dish name "${dish}" for exactly ${servings} servings.
STYLE RULE: Our native cuisine is Vijayawada (Andhra), NOT Hyderabadi. Use natural names like "Dum Biryani" (Chicken/Mutton/Fry Piece Dum Biryani), "Khatta", "Raita", "Gongura", "Gongura Pachadi", "Bread Halwa" — NEVER add "Hyderabadi" unless the user explicitly typed it.
1. Fix any spelling mistakes and capitalization in "corrected_name" (e.g., "chiken bryani" -> "Chicken Dum Biryani", "raitha" -> "Raita", "gongora" -> "Gongura", "duble ka metha" -> "Double Ka Meetha").
2. Pick the SINGLE best "category" strictly from: "Main Course", "Starter", "Rice & Biryani", "Dessert", "Breads", "Accompaniment", "Soup", "Salad & Raita", "Beverage", "Breakfast", "Live Counter".
3. STRICT INVENTORY RULE: Whenever a needed ingredient exists in the kitchen inventory list below, use its EXACT name verbatim (character-for-character) WITHOUT the unit suffix in parentheses (e.g., use "Red Chilli Powder", NOT "Red Chilli Powder (kg)"). Only include an item outside this list if it is an essential core ingredient truly missing from inventory.
Available kitchen inventory:
${availableList || 'standard Andhra Indian kitchen ingredients'}

Return ONLY valid JSON (no markdown fences) in this exact shape:
{
  "corrected_name": "Properly Spelled Dish Name",
  "category": "Main Course",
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

    if (body.action === 'suggest_menu') {
      const name = body.menuName || 'Banquet Menu';
      const recipes = body.availableRecipes ?? [];
      const recipeList = recipes
        .map((r) => `- id: "${r.id}", name: "${r.name}", category: "${r.category}", price: ${r.price}`)
        .join('\n');

      const prompt = `You are a Vijayawada (Coastal Andhra) wedding & catering menu designer.
Our classic biryani pairing is Dum Biryani served with Khatta, Raita, and Gongura (NOT "Hyderabadi Dum Biryani" or "Mirchi Ka Salan" unless asked).
Given menu title "${name}" (fix spelling if needed), select the best combination of dishes STRICTLY from the available saved recipes below and craft a clean premium menu package.
Available recipes:
${recipeList || 'None yet'}

Return ONLY valid JSON (no markdown fences) in this exact shape:
{
  "corrected_name": "Refined Properly Spelled Menu Name",
  "description": "Elegant 1-2 sentence luxury catering description.",
  "suggested_per_person_price": 450,
  "recipe_ids": ["id1", "id2"]
}`;

      const text = await callGemini(prompt, geminiKey);
      return new Response(JSON.stringify({ text }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 'draft_payment_reminder' && body.reminderContext) {
      const r = body.reminderContext;
      const lang = body.targetLanguage || 'English';
      const prompt = `Write a polite, respectful, warm WhatsApp payment reminder message in ${lang} from "${r.businessName}" to customer "${r.customerName}".
Details:
- Booking Ref: ${r.bookingRef}
- Event: ${r.eventTitle} on ${r.eventDate}
- Pending Balance: ${r.balanceDue}
${r.dueDate ? `- Due Date: ${r.dueDate}` : ''}
Keep it concise (4–6 lines max), courteous, no guilt-tripping, ready to send directly on WhatsApp. Do NOT use Markdown symbols (no ###, no **, no ---). Return ONLY the plain message text.`;

      const text = await callGemini(prompt, geminiKey);
      return new Response(JSON.stringify({ text }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 'ask_copilot') {
      const ctx = body.copilotContext;
      const q = body.copilotQuestion || '';
      const prompt = `You are Intezaam, an expert event management, Vijayawada (Coastal Andhra) catering, menu pricing, kitchen scaling, and WhatsApp communication assistant built directly into "${ctx?.businessName || 'MOIN EVENTS'}".
CULINARY STYLE RULE: Our business is based in Vijayawada (Andhra Pradesh), NOT Hyderabad. Call biryani "Dum Biryani" (not "Hyderabadi Dum Biryani"), and naturally pair Dum Biryani with the classic Vijayawada combo of Khatta, Raita, and Gongura (instead of Mirchi Ka Salan).
User Role: ${ctx?.userRole || 'owner'}
Live Workspace Snapshot:
- Upcoming Events: ${ctx?.upcomingEventsCount ?? 0}
- Pending Customer Balance Total: ${ctx?.pendingBalanceTotal ?? '₹0'}
- Saved Recipes: ${ctx?.recipesCount ?? 0} (${(ctx?.sampleRecipes ?? []).slice(0, 15).join(', ')})
- Saved Menus: ${ctx?.menusCount ?? 0}
- Low-Stock Inventory Alerts: ${ctx?.lowStockCount ?? 0}${(ctx?.lowStockNames ?? []).length ? ` (${ctx?.lowStockNames.slice(0, 10).join(', ')})` : ''}

Respond concisely, practically, and warmly in plain text (NO Markdown symbols like ###, **, or ---; use clean section titles and "• " bullets). Do NOT offer actions you cannot execute directly. Respect the requested language (English, Telugu, Hindi, or Urdu) if the user writes in or asks for one. Never mention internal API keys or external vendors.

User Question: ${q}`;

      const text = await callGemini(prompt, geminiKey);
      return new Response(JSON.stringify({ text }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 'generate_dish_image') {
      const dish = (body.recipeName || 'South Indian Banquet Dish').trim();
      const imageModel = Deno.env.get('GEMINI_IMAGE_MODEL') || 'gemini-nano-banana-2.1';
      const imagePrompt = `Appetizing photorealistic studio food photograph of "${dish}" in authentic Vijayawada / Coastal Andhra banquet catering style, served on traditional hammered brass or matte ceramic tableware over warm dark walnut wood, natural warm lighting, shallow depth of field, delicate steam if hot, zero text, zero labels, zero watermarks.`;

      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: {
          'x-goog-api-key': apiKey,
          'Content-Type': 'application/json',
          'Api-Revision': '2026-05-20',
        },
        body: JSON.stringify({
          model: imageModel,
          input: imagePrompt,
          response_format: {
            type: 'image',
            mime_type: 'image/jpeg',
            aspect_ratio: '4:3',
            image_size: '1K',
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini Image API error (${res.status}): ${errText}`);
      }

      const data = (await res.json()) as {
        output_image?: { data?: string; mime_type?: string };
        steps?: Array<{
          type?: string;
          content?: Array<{ type?: string; data?: string; mime_type?: string }>;
        }>;
      };

      let base64Data = data.output_image?.data ?? '';
      let mime = data.output_image?.mime_type || 'image/jpeg';

      if (!base64Data && Array.isArray(data.steps)) {
        for (const step of data.steps) {
          if (step.type === 'model_output' && Array.isArray(step.content)) {
            const imgPart = step.content.find((p) => p.type === 'image' && p.data);
            if (imgPart?.data) {
              base64Data = imgPart.data;
              if (imgPart.mime_type) mime = imgPart.mime_type;
              break;
            }
          }
        }
      }

      if (!base64Data) {
        throw new Error('Gemini did not return an image for this dish.');
      }

      return new Response(
        JSON.stringify({ imageDataUrl: `data:${mime};base64,${base64Data}` }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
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
