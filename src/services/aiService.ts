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
    throw new Error(error.message || 'AI Assistant Edge Function unavailable.');
  }
  const payload = data as { text?: string; error?: string } | null;
  if (payload?.error) throw new Error(payload.error);
  return payload?.text ?? '';
}
