import { getSupabaseClient } from '../lib/supabase';
import type { RecommendationPayload } from '../lib/recommendations';

export async function syncRecipesToCatalog(): Promise<number> {
  const sb = getSupabaseClient();
  const { data, error } = await sb.rpc('sync_recipes_to_catalog');
  if (error) throw error;
  return Number(data ?? 0);
}

export async function fetchMenuRecommendations(params: {
  selectedItems: string[];
  eventType?: string | null;
}): Promise<RecommendationPayload> {
  const sb = getSupabaseClient();
  const { data, error } = await sb.rpc('get_menu_recommendations', {
    p_selected_items: params.selectedItems,
    p_event_type: params.eventType || null,
  });
  if (error) throw error;
  return (data ?? {
    total_bookings_analyzed: 0,
    trending_items: [],
    co_selections: [],
    event_type_pairings: [],
  }) as RecommendationPayload;
}

export async function invokeAiAssistant(body: {
  action:
    | 'translate_recipe'
    | 'draft_presentation_copy'
    | 'generate_recipe'
    | 'suggest_menu'
    | 'draft_payment_reminder'
    | 'ask_copilot';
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
}): Promise<string> {
  const sb = getSupabaseClient();
  const { data, error } = await sb.functions.invoke('ai-assistant', { body });
  if (error) {
    let detailedMessage = error.message || 'AI Assistant Edge Function unavailable.';
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.clone === 'function') {
      try {
        const errJson = (await ctx.clone().json()) as { error?: string; message?: string };
        if (errJson?.error) detailedMessage = errJson.error;
        else if (errJson?.message) detailedMessage = errJson.message;
      } catch {
        try {
          const errText = await ctx.clone().text();
          if (errText) detailedMessage = errText.slice(0, 240);
        } catch {
          // Keep original error message
        }
      }
    }
    throw new Error(detailedMessage);
  }
  const payload = data as { text?: string; error?: string } | null;
  if (payload?.error) throw new Error(payload.error);
  const rawText = payload?.text ?? '';
  if (
    body.action === 'draft_payment_reminder' ||
    body.action === 'draft_presentation_copy' ||
    body.action === 'translate_recipe'
  ) {
    return rawText
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/__(.*?)__/g, '$1')
      .replace(/^\s*[-*_]{3,}\s*$/gm, '')
      .replace(/^\s*\*\s+/gm, '• ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  return rawText;
}

export async function generateDishImageWithAi(dishName: string): Promise<string> {
  const sb = getSupabaseClient();
  const { data, error } = await sb.functions.invoke('ai-assistant', {
    body: {
      action: 'generate_dish_image',
      recipeName: dishName.trim(),
    },
  });
  if (error) {
    let detailedMessage = error.message || 'Image generation unavailable.';
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.clone === 'function') {
      try {
        const errJson = (await ctx.clone().json()) as { error?: string; message?: string };
        if (errJson?.error) detailedMessage = errJson.error;
        else if (errJson?.message) detailedMessage = errJson.message;
      } catch {
        // Keep original message
      }
    }
    throw new Error(detailedMessage);
  }
  const payload = data as { imageDataUrl?: string; error?: string } | null;
  if (payload?.error) throw new Error(payload.error);
  if (!payload?.imageDataUrl) throw new Error('No image returned from AI.');
  return payload.imageDataUrl;
}
