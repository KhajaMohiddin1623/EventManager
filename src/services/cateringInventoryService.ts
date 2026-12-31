import { getSupabaseClient } from '../lib/supabase';
import { getTodayDateStr } from '../lib/formatters';
import type {
  EventIngredientPlan,
  EventMenu,
  InventoryCategory,
  InventoryItem,
  InventoryUnit,
  Menu,
  PurchaseMethod,
  Recipe,
  StockMovement,
  StockMovementType,
} from '../types/database';

export async function fetchInventoryCategories(): Promise<InventoryCategory[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('inventory_categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as InventoryCategory[];
}

export async function fetchInventoryItems(): Promise<InventoryItem[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('inventory_items')
    .select('*, category:inventory_categories(id, name)')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as InventoryItem[];
}

export async function upsertInventoryItem(input: {
  id?: string;
  category_id: string;
  name: string;
  default_unit: InventoryUnit;
  purchase_method?: PurchaseMethod;
  purchase_unit_label?: string;
  pack_size?: number;
  pack_size_unit?: InventoryUnit;
  min_order_qty?: number;
  order_increment?: number;
  default_supplier_id?: string | null;
  min_stock_threshold: number;
  unit_cost: number;
  supplier_name?: string | null;
  storage_location?: string | null;
  notes?: string | null;
  initial_stock?: number;
}): Promise<InventoryItem> {
  const sb = getSupabaseClient();
  const basePayload = {
    category_id: input.category_id,
    name: input.name.trim(),
    default_unit: input.default_unit,
    min_stock_threshold: input.min_stock_threshold,
    unit_cost: input.unit_cost,
    supplier_name: input.supplier_name?.trim() || null,
    storage_location: input.storage_location?.trim() || null,
    notes: input.notes?.trim() || null,
  };
  const extendedPayload = {
    ...basePayload,
    purchase_method: input.purchase_method ?? 'fixed_pack',
    purchase_unit_label: input.purchase_unit_label?.trim() || input.default_unit,
    pack_size: input.pack_size && input.pack_size > 0 ? input.pack_size : 1,
    pack_size_unit: input.pack_size_unit ?? input.default_unit,
    min_order_qty: input.min_order_qty && input.min_order_qty > 0 ? input.min_order_qty : 1,
    order_increment:
      input.order_increment && input.order_increment > 0 ? input.order_increment : 1,
    default_supplier_id: input.default_supplier_id || null,
  };

  if (input.id) {
    const res = await sb
      .from('inventory_items')
      .update(extendedPayload)
      .eq('id', input.id)
      .select()
      .single();
    if (!res.error) return res.data as InventoryItem;

    const fb = await sb
      .from('inventory_items')
      .update(basePayload)
      .eq('id', input.id)
      .select()
      .single();
    if (fb.error) throw fb.error;
    return fb.data as InventoryItem;
  }

  let created: InventoryItem;
  const ins = await sb.from('inventory_items').insert(extendedPayload).select().single();
  if (!ins.error) {
    created = ins.data as InventoryItem;
  } else {
    const fb = await sb.from('inventory_items').insert(basePayload).select().single();
    if (fb.error) throw fb.error;
    created = fb.data as InventoryItem;
  }

  if (input.initial_stock && input.initial_stock > 0) {
    await recordStockMovement({
      itemId: created.id,
      movementType: 'opening',
      quantity: input.initial_stock,
      reason: 'Opening stock on item creation',
      unitCost: input.unit_cost,
    });
  }

  return created;
}

export async function recordStockMovement(params: {
  itemId: string;
  movementType: StockMovementType;
  quantity: number;
  reason: string;
  eventId?: string | null;
  unitCost?: number | null;
  movementDate?: string;
  allowNegativeOverride?: boolean;
  purchaseOrderId?: string | null;
  supplierId?: string | null;
  packQty?: number | null;
  packLabel?: string | null;
  orderedQty?: number | null;
  adjustmentDirection?: 'in' | 'out';
}): Promise<StockMovement> {
  const sb = getSupabaseClient();
  const baseArgs = {
    p_item_id: params.itemId,
    p_movement_type: params.movementType,
    p_quantity: params.quantity,
    p_reason: params.reason,
    p_event_id: params.eventId ?? null,
    p_unit_cost: params.unitCost ?? null,
    p_movement_date: params.movementDate ?? getTodayDateStr(),
    p_allow_negative_override: params.allowNegativeOverride ?? false,
  };
  const extendedArgs = {
    ...baseArgs,
    p_purchase_order_id: params.purchaseOrderId ?? null,
    p_supplier_id: params.supplierId ?? null,
    p_pack_qty: params.packQty ?? null,
    p_pack_label: params.packLabel ?? null,
    p_ordered_qty: params.orderedQty ?? null,
    p_adjustment_direction: params.adjustmentDirection ?? 'in',
  };

  const { data, error } = await sb.rpc('record_stock_movement', extendedArgs);
  if (!error) return data as StockMovement;

  // Backwards-compatible RPC call if migration 0011 isn't applied yet
  const fb = await sb.rpc('record_stock_movement', baseArgs);
  if (fb.error) throw fb.error;
  return fb.data as StockMovement;
}

export async function fetchStockMovements(limit = 150): Promise<StockMovement[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('stock_movements')
    .select(
      '*, item:inventory_items(id, name, default_unit), event:events(id, booking_ref, title), supplier:suppliers(id, name)'
    )
    .order('created_at', { ascending: false })
    .limit(limit);
  if (!error) return (data ?? []) as StockMovement[];

  const fb = await sb
    .from('stock_movements')
    .select(
      '*, item:inventory_items(id, name, default_unit), event:events(id, booking_ref, title)'
    )
    .order('created_at', { ascending: false })
    .limit(limit);
  if (fb.error) throw fb.error;
  return (fb.data ?? []) as StockMovement[];
}

export async function fetchRecipes(): Promise<Recipe[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('recipes')
    .select(
      '*, ingredients:recipe_ingredients(*, inventory_item:inventory_items(id, name, default_unit, unit_cost, current_stock, reserved_stock))'
    )
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Recipe[];
}

function isMissingPerPlatePriceColumn(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : '';
  return msg.toLowerCase().includes('per_plate_price');
}

export async function createRecipeWithIngredients(input: {
  name: string;
  category: string;
  base_servings: number;
  yield_factor: number;
  prep_notes?: string;
  image_url?: string | null;
  per_plate_price?: number;
  ingredients: Array<{
    inventory_item_id: string;
    quantity_per_base: number;
    unit: InventoryUnit;
  }>;
}): Promise<Recipe> {
  const sb = getSupabaseClient();
  const basePayload = {
    name: input.name.trim(),
    category: input.category.trim(),
    base_servings: input.base_servings,
    yield_factor: input.yield_factor,
    prep_notes: input.prep_notes?.trim() || null,
    image_url: input.image_url?.trim() || null,
  };

  let { data: recipe, error } = await sb
    .from('recipes')
    .insert({ ...basePayload, per_plate_price: input.per_plate_price ?? 0 })
    .select()
    .single();

  if (error && isMissingPerPlatePriceColumn(error)) {
    const fb = await sb.from('recipes').insert(basePayload).select().single();
    recipe = fb.data;
    error = fb.error;
  }
  if (error) throw error;

  if (input.ingredients.length > 0) {
    const rows = input.ingredients.map((ing) => ({
      recipe_id: (recipe as Recipe).id,
      inventory_item_id: ing.inventory_item_id,
      quantity_per_base: ing.quantity_per_base,
      unit: ing.unit,
    }));
    const { error: ingErr } = await sb.from('recipe_ingredients').insert(rows);
    if (ingErr) throw ingErr;
  }

  return recipe as Recipe;
}

export async function updateRecipeWithIngredients(input: {
  id: string;
  name: string;
  category: string;
  base_servings: number;
  yield_factor: number;
  prep_notes?: string;
  image_url?: string | null;
  per_plate_price?: number;
  ingredients: Array<{
    inventory_item_id: string;
    quantity_per_base: number;
    unit: InventoryUnit;
  }>;
}): Promise<Recipe> {
  const sb = getSupabaseClient();
  const basePayload = {
    name: input.name.trim(),
    category: input.category.trim(),
    base_servings: input.base_servings,
    yield_factor: input.yield_factor,
    prep_notes: input.prep_notes?.trim() || null,
    image_url: input.image_url?.trim() || null,
  };

  let { data: recipe, error } = await sb
    .from('recipes')
    .update({ ...basePayload, per_plate_price: input.per_plate_price ?? 0 })
    .eq('id', input.id)
    .select()
    .single();

  if (error && isMissingPerPlatePriceColumn(error)) {
    const fb = await sb
      .from('recipes')
      .update(basePayload)
      .eq('id', input.id)
      .select()
      .single();
    recipe = fb.data;
    error = fb.error;
  }
  if (error) throw error;

  const { error: delErr } = await sb.from('recipe_ingredients').delete().eq('recipe_id', input.id);
  if (delErr) throw delErr;

  if (input.ingredients.length > 0) {
    const rows = input.ingredients.map((ing) => ({
      recipe_id: input.id,
      inventory_item_id: ing.inventory_item_id,
      quantity_per_base: ing.quantity_per_base,
      unit: ing.unit,
    }));
    const { error: ingErr } = await sb.from('recipe_ingredients').insert(rows);
    if (ingErr) throw ingErr;
  }

  return recipe as Recipe;
}

export interface RawJsonRecipeImport {
  recipes: Array<{
    R_id?: string;
    Recipe: string;
    base_servings?: number;
    items: Array<{
      Item_Id?: string;
      Item_Name: string;
      Qnty: string | number;
      Units: string;
    }>;
  }>;
}

function normalizeImportUnit(rawUnit: string): InventoryUnit {
  const s = rawUnit.trim().toLowerCase();
  if (s === 'kg') return 'kg';
  if (s === 'g' || s === 'gm' || s === 'grams') return 'g';
  if (s === 'litre' || s === 'liter' || s === 'l') return 'l';
  if (s === 'ml') return 'ml';
  return 'pcs';
}

export async function importRecipesFromJson(
  payload: RawJsonRecipeImport,
  defaultBaseServings = 300
): Promise<{ importedRecipes: number; createdItems: number }> {
  const sb = getSupabaseClient();
  const [categories, existingItems, existingRecipes] = await Promise.all([
    fetchInventoryCategories(),
    fetchInventoryItems(),
    fetchRecipes(),
  ]);

  const fallbackCatId =
    categories.find((c) => c.name === 'Groceries')?.id ?? categories[0]?.id;
  if (!fallbackCatId) {
    throw new Error('No inventory categories found.');
  }

  const itemMap = new Map<string, InventoryItem>();
  for (const item of existingItems) {
    itemMap.set(item.name.toLowerCase(), item);
  }

  let createdItems = 0;
  let importedRecipes = 0;

  for (const rawRecipe of payload.recipes) {
    const recipeName = rawRecipe.Recipe.trim();
    if (!recipeName) continue;

    const ingRows: Array<{
      inventory_item_id: string;
      quantity_per_base: number;
      unit: InventoryUnit;
    }> = [];

    for (const rawItem of rawRecipe.items) {
      const cleanItemName = rawItem.Item_Name.replace(/_/g, ' ').trim();
      const unit = normalizeImportUnit(rawItem.Units);
      const qty = Number(rawItem.Qnty);
      if (!cleanItemName || !Number.isFinite(qty) || qty <= 0) continue;

      let invItem = itemMap.get(cleanItemName.toLowerCase());
      if (!invItem) {
        const { data: inserted, error: insErr } = await sb
          .from('inventory_items')
          .insert({
            category_id: fallbackCatId,
            name: cleanItemName,
            default_unit: unit,
            min_stock_threshold: 0,
            unit_cost: 0,
            notes: rawItem.Item_Id ? `Recipe catalog Item_Id: ${rawItem.Item_Id}` : null,
          })
          .select()
          .single();
        if (insErr) throw insErr;
        invItem = inserted as InventoryItem;
        itemMap.set(cleanItemName.toLowerCase(), invItem);
        createdItems += 1;
      }

      ingRows.push({
        inventory_item_id: invItem.id,
        quantity_per_base: qty,
        unit,
      });
    }

    const existingRecipe = existingRecipes.find(
      (r) => r.name.toLowerCase() === recipeName.toLowerCase()
    );
    const baseServings = rawRecipe.base_servings ?? defaultBaseServings;

    if (existingRecipe) {
      await updateRecipeWithIngredients({
        id: existingRecipe.id,
        name: recipeName,
        category: existingRecipe.category,
        base_servings: baseServings,
        yield_factor: existingRecipe.yield_factor,
        prep_notes: existingRecipe.prep_notes ?? undefined,
        ingredients: ingRows,
      });
    } else {
      await createRecipeWithIngredients({
        name: recipeName,
        category: 'Main Course',
        base_servings: baseServings,
        yield_factor: 1,
        prep_notes: rawRecipe.R_id ? `Imported batch recipe R_id: ${rawRecipe.R_id}` : undefined,
        ingredients: ingRows,
      });
    }
    importedRecipes += 1;
  }

  return { importedRecipes, createdItems };
}

export async function fetchMenus(): Promise<Menu[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('menus')
    .select(
      '*, dishes:menu_dishes(*, recipe:recipes(*, ingredients:recipe_ingredients(*, inventory_item:inventory_items(id, name, default_unit, unit_cost, current_stock, reserved_stock))))'
    )
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Menu[];
}

export async function createMenuWithDishes(input: {
  name: string;
  description?: string;
  image_url?: string | null;
  per_person_selling_price: number;
  fixed_menu_price: number;
  is_custom?: boolean;
  recipeIds: string[];
}): Promise<Menu> {
  const sb = getSupabaseClient();
  const { data: menu, error } = await sb
    .from('menus')
    .insert({
      name: input.name.trim(),
      description: input.description?.trim() || null,
      image_url: input.image_url?.trim() || null,
      per_person_selling_price: input.per_person_selling_price,
      fixed_menu_price: input.fixed_menu_price,
      is_custom: input.is_custom ?? false,
    })
    .select()
    .single();
  if (error) throw error;

  if (input.recipeIds.length > 0) {
    const rows = input.recipeIds.map((rid, idx) => ({
      menu_id: (menu as Menu).id,
      recipe_id: rid,
      portion_multiplier: 1,
      sort_order: idx,
    }));
    const { error: dishErr } = await sb.from('menu_dishes').insert(rows);
    if (dishErr) throw dishErr;
  }

  return menu as Menu;
}

export async function updateMenuWithDishes(input: {
  id: string;
  name: string;
  description?: string;
  image_url?: string | null;
  per_person_selling_price: number;
  fixed_menu_price: number;
  recipeIds: string[];
}): Promise<Menu> {
  const sb = getSupabaseClient();
  const { data: menu, error } = await sb
    .from('menus')
    .update({
      name: input.name.trim(),
      description: input.description?.trim() || null,
      image_url: input.image_url?.trim() || null,
      per_person_selling_price: input.per_person_selling_price,
      fixed_menu_price: input.fixed_menu_price,
    })
    .eq('id', input.id)
    .select()
    .single();
  if (error) throw error;

  const { error: delErr } = await sb.from('menu_dishes').delete().eq('menu_id', input.id);
  if (delErr) throw delErr;

  if (input.recipeIds.length > 0) {
    const rows = input.recipeIds.map((rid, idx) => ({
      menu_id: input.id,
      recipe_id: rid,
      portion_multiplier: 1,
      sort_order: idx,
    }));
    const { error: dishErr } = await sb.from('menu_dishes').insert(rows);
    if (dishErr) throw dishErr;
  }

  return menu as Menu;
}

export async function fetchEventMenus(eventId: string): Promise<EventMenu[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_menus')
    .select('*')
    .eq('event_id', eventId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as EventMenu[];
}

export async function attachMenuToEvent(input: {
  event_id: string;
  menu_id?: string | null;
  menu_name: string;
  per_person_price: number;
  cooking_only_charge?: number;
  consumables_cost?: number;
  notes?: string;
}): Promise<EventMenu> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_menus')
    .insert({
      event_id: input.event_id,
      menu_id: input.menu_id ?? null,
      menu_name: input.menu_name,
      per_person_price: input.per_person_price,
      cooking_only_charge: input.cooking_only_charge ?? 0,
      consumables_cost: input.consumables_cost ?? 0,
      notes: input.notes ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return data as EventMenu;
}

export async function removeEventMenu(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from('event_menus').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchEventIngredientPlans(eventId: string): Promise<EventIngredientPlan[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_ingredient_plans')
    .select('*, inventory_item:inventory_items(*)')
    .eq('event_id', eventId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as EventIngredientPlan[];
}

export async function upsertEventIngredientPlan(input: {
  event_id: string;
  inventory_item_id: string;
  theoretical_qty: number;
  planned_purchase_qty: number;
  planned_pack_qty?: number | null;
  planned_pack_label?: string | null;
  selected_pack_option_id?: string | null;
  actual_received_qty?: number | null;
  reserved_qty?: number;
  issued_qty?: number;
  actual_used_qty?: number;
  returned_qty?: number;
  wastage_qty?: number;
  unit: string;
  adjustment_reason?: string;
  updated_by?: string;
}): Promise<EventIngredientPlan> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_ingredient_plans')
    .upsert(input, { onConflict: 'event_id,inventory_item_id' })
    .select('*, inventory_item:inventory_items(*)')
    .single();
  if (!error) return data as EventIngredientPlan;

  const baseInput = {
    event_id: input.event_id,
    inventory_item_id: input.inventory_item_id,
    theoretical_qty: input.theoretical_qty,
    planned_purchase_qty: input.planned_purchase_qty,
    reserved_qty: input.reserved_qty,
    issued_qty: input.issued_qty,
    actual_used_qty: input.actual_used_qty,
    returned_qty: input.returned_qty,
    wastage_qty: input.wastage_qty,
    unit: input.unit,
    adjustment_reason: input.adjustment_reason,
    updated_by: input.updated_by,
  };
  const fb = await sb
    .from('event_ingredient_plans')
    .upsert(baseInput, { onConflict: 'event_id,inventory_item_id' })
    .select('*, inventory_item:inventory_items(*)')
    .single();
  if (fb.error) throw fb.error;
  return fb.data as EventIngredientPlan;
}
