import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarPlus,
  Check,
  ChefHat,
  Copy,
  Edit2,
  FileDown,
  ImagePlus,
  Languages,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { fetchEvents } from '../../services/api';
import { addEventService, fetchCatalogItems } from '../../services/catalogService';
import {
  attachMenuToEvent,
  createMenuWithDishes,
  createRecipeWithIngredients,
  fetchInventoryCategories,
  fetchInventoryItems,
  fetchMenus,
  fetchRecipes,
  importRecipesFromJson,
  updateMenuWithDishes,
  updateRecipeWithIngredients,
  upsertInventoryItem,
  type RawJsonRecipeImport,
} from '../../services/cateringInventoryService';
import type { InventoryUnit, Menu, Recipe } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate, getErrorMessage } from '../../lib/formatters';
import {
  aggregateScaledRecipeIngredients,
  normalizeKitchenQuantityUnit,
  scaleAndNormalizeIngredient,
} from '../../lib/calculations';
import {
  formatDisplayUnit,
  getPreferredKitchenLanguage,
  setPreferredKitchenLanguage,
  type SupportedKitchenLanguage,
} from '../../lib/cateringTranslations';
import {
  resolveDishImage,
  resolveMenuImage,
  resolveRecipePlatePrice,
} from '../../lib/visualAssets';
import { saveDishImage } from '../../lib/dishImageUpload';
import { generateDishImageWithAi } from '../../services/aiService';
import { getProperIngredientName } from '../../lib/ingredientNames';
import {
  COURSE_CATEGORIES,
  generateRecipeDraft,
  matchGeneratedIngredientsToInventory,
  normalizeCourseCategory,
  recommendInventoryIngredientsForDish,
  stripIngredientUnitSuffix,
  suggestMenuWithAi,
  type GeneratedRecipeIngredient,
  type InventoryIngredientRecommendation,
} from '../../lib/recipeGenerator';
import { IngredientSearchPicker } from './IngredientSearchPicker';
import { downloadIngredientsPdf } from '../../lib/pdfGenerator';
import { Card, CardContent } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { TranslateKitchenModal } from './TranslateKitchenModal';

export function CateringPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { settings, hasPermission } = useAuth();
  const { pushToast } = useToast();
  const [translateRecipe, setTranslateRecipe] = useState<Recipe | null>(null);
  const [preferredLang, setPreferredLang] = useState<SupportedKitchenLanguage>(() =>
    getPreferredKitchenLanguage()
  );

  const canManageCatalog = hasPermission('can_manage_catalog');
  const canEditBookings = hasPermission('can_edit_bookings');
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [tab, setTab] = useState<'menus' | 'recipes'>('menus');
  const [previewGuests, setPreviewGuests] = useState(250);

  // Assign Menu or Dish to Event Modal
  const [assignTarget, setAssignTarget] = useState<
    | { kind: 'menu'; menu: Menu }
    | { kind: 'recipe'; recipe: Recipe }
    | null
  >(null);
  const [assignEventId, setAssignEventId] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Recipe Modal
  const [recipeModalOpen, setRecipeModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [recipeName, setRecipeName] = useState('');
  const [recipeCategory, setRecipeCategory] = useState('Main Course');
  const [customCategoryMode, setCustomCategoryMode] = useState(false);
  const [baseServings, setBaseServings] = useState(100);
  const [yieldFactor, setYieldFactor] = useState(1);
  const [recipeImageUrl, setRecipeImageUrl] = useState('');
  const [recipePlatePrice, setRecipePlatePrice] = useState(0);
  const [prepNotes, setPrepNotes] = useState('');
  const [recipeIngs, setRecipeIngs] = useState<
    Array<{ inventory_item_id: string; quantity_per_base: number; unit: InventoryUnit }>
  >([]);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [generatingDishImage, setGeneratingDishImage] = useState(false);
  const [uploadingDishImage, setUploadingDishImage] = useState(false);
  const dishFileInputRef = useRef<HTMLInputElement | null>(null);
  const [savingRecipe, setSavingRecipe] = useState(false);
  const [aiUnmatched, setAiUnmatched] = useState<GeneratedRecipeIngredient[]>([]);
  const [addingMissingKey, setAddingMissingKey] = useState<string | null>(null);
  const [newExtraName, setNewExtraName] = useState('');
  const [newExtraUnit, setNewExtraUnit] = useState<InventoryUnit>('kg');
  const [newExtraQty, setNewExtraQty] = useState(1);

  // JSON Import Modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importBaseServings, setImportBaseServings] = useState(300);
  const [importing, setImporting] = useState(false);

  // Menu Modal
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<Menu | null>(null);
  const [menuName, setMenuName] = useState('');
  const [menuDesc, setMenuDesc] = useState('');
  const [menuImageUrl, setMenuImageUrl] = useState('');
  const [perPersonPrice, setPerPersonPrice] = useState(450);
  const [fixedMenuPrice, setFixedMenuPrice] = useState(0);
  const [selectedRecipeIds, setSelectedRecipeIds] = useState<string[]>([]);
  const [generatingMenuAi, setGeneratingMenuAi] = useState(false);

  const { data: menus = [] } = useQuery({ queryKey: ['menus'], queryFn: fetchMenus });
  const { data: recipes = [] } = useQuery({ queryKey: ['recipes'], queryFn: fetchRecipes });
  const { data: catalogItems = [] } = useQuery({
    queryKey: ['catalog_items'],
    queryFn: fetchCatalogItems,
  });
  const { data: inventoryItems = [] } = useQuery({
    queryKey: ['inventory_items'],
    queryFn: fetchInventoryItems,
  });
  const { data: inventoryCategories = [] } = useQuery({
    queryKey: ['inventory_categories'],
    queryFn: fetchInventoryCategories,
  });
  const { data: events = [] } = useQuery({
    queryKey: ['events', 'assignable'],
    queryFn: () => fetchEvents(),
    enabled: canEditBookings,
  });
  const assignableEvents = events.filter((ev) => ev.booking_status !== 'cancelled');

  const openRecipeModal = (recipe?: Recipe) => {
    setEditingRecipe(recipe ?? null);
    setRecipeName(recipe?.name ?? '');
    const normalizedCat = normalizeCourseCategory(recipe?.category ?? 'Main Course');
    const isStandard = (COURSE_CATEGORIES as readonly string[]).includes(normalizedCat);
    setRecipeCategory(normalizedCat);
    setCustomCategoryMode(!isStandard);
    setBaseServings(recipe?.base_servings ?? 300);
    setYieldFactor(recipe?.yield_factor ?? 1);
    setRecipeImageUrl(recipe?.image_url ?? '');
    setRecipePlatePrice(
      recipe ? resolveRecipePlatePrice(recipe, catalogItems) : 150
    );
    setPrepNotes(recipe?.prep_notes ?? '');
    setAiUnmatched([]);
    if (recipe) {
      setRecipeIngs(
        (recipe.ingredients ?? []).map((i) => ({
          inventory_item_id: i.inventory_item_id,
          quantity_per_base: Number(i.quantity_per_base),
          unit: i.unit,
        }))
      );
    } else {
      setRecipeIngs([]);
    }
    setRecipeModalOpen(true);
  };

  const dishRecommendation = useMemo(
    () =>
      recommendInventoryIngredientsForDish({
        dishName: recipeName,
        baseServings: Math.max(1, baseServings || 10),
        inventoryItems,
        existingRecipes: editingRecipe
          ? recipes.filter((r) => r.id !== editingRecipe.id)
          : recipes,
        alreadyAddedIds: recipeIngs.map((i) => i.inventory_item_id),
      }),
    [recipeName, baseServings, inventoryItems, recipes, editingRecipe, recipeIngs]
  );

  const handleAddRecommendedIngredient = (rec: InventoryIngredientRecommendation) => {
    setRecipeIngs((prev) => {
      if (prev.some((row) => row.inventory_item_id === rec.item.id)) {
        return prev.filter((row) => row.inventory_item_id !== rec.item.id);
      }
      return [
        ...prev,
        {
          inventory_item_id: rec.item.id,
          quantity_per_base: rec.quantity,
          unit: rec.unit,
        },
      ];
    });
    if (!editingRecipe && recipeIngs.length === 0) {
      if (dishRecommendation.category) {
        setRecipeCategory(dishRecommendation.category);
        setCustomCategoryMode(false);
      }
      if (dishRecommendation.prepNotes && !prepNotes.trim()) {
        setPrepNotes(dishRecommendation.prepNotes);
      }
      if (dishRecommendation.suggestedPrice && recipePlatePrice === 150) {
        setRecipePlatePrice(dishRecommendation.suggestedPrice);
      }
    }
  };

  const handleAddAllRecommended = () => {
    const missing = dishRecommendation.recommendations.filter((r) => !r.alreadyAdded);
    if (missing.length === 0) return;
    setRecipeIngs((prev) => {
      const existing = new Set(prev.map((row) => row.inventory_item_id));
      const additions = missing
        .filter((r) => !existing.has(r.item.id))
        .map((r) => ({
          inventory_item_id: r.item.id,
          quantity_per_base: r.quantity,
          unit: r.unit,
        }));
      return [...prev, ...additions];
    });
    if (!editingRecipe) {
      if (dishRecommendation.category) {
        setRecipeCategory(dishRecommendation.category);
        setCustomCategoryMode(false);
      }
      if (dishRecommendation.prepNotes && !prepNotes.trim()) {
        setPrepNotes(dishRecommendation.prepNotes);
      }
      if (dishRecommendation.suggestedPrice && recipePlatePrice === 150) {
        setRecipePlatePrice(dishRecommendation.suggestedPrice);
      }
    }
    pushToast({
      kind: 'success',
      title: `Added ${missing.length} recommended ingredient(s)`,
      description: 'All matched directly from your existing inventory. Edit quantities as needed.',
    });
  };

  const handleSuggestMenuWithAi = async () => {
    if (!menuName.trim()) {
      pushToast({
        kind: 'info',
        title: 'Enter a menu title first',
        description: 'Type e.g. "Royal Wedding Feast" or "Pure Veg Lunch", then click AI Build Menu.',
      });
      return;
    }
    setGeneratingMenuAi(true);
    try {
      const suggestion = await suggestMenuWithAi({
        menuName: menuName.trim(),
        recipes,
        catalogItems,
      });
      setMenuName(suggestion.correctedName);
      if (suggestion.description) setMenuDesc(suggestion.description);
      if (suggestion.perPersonPrice > 0) setPerPersonPrice(suggestion.perPersonPrice);
      if (suggestion.recipeIds.length > 0) setSelectedRecipeIds(suggestion.recipeIds);
      pushToast({
        kind: 'success',
        title:
          suggestion.source === 'ai'
            ? `AI curated ${suggestion.recipeIds.length} dish(es)`
            : `Smart menu built (${suggestion.recipeIds.length} dishes)`,
        description: 'Spelling, description, price, and dishes updated — review and save.',
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not build menu',
        description: getErrorMessage(err),
      });
    } finally {
      setGeneratingMenuAi(false);
    }
  };

  const handleGenerateRecipeWithAi = async () => {
    if (!recipeName.trim()) {
      pushToast({
        kind: 'info',
        title: 'Enter a dish name first',
        description: 'Type e.g. "Kaddu Ki Kheer" or "Mutton Curry", then click Generate with AI.',
      });
      return;
    }
    setGeneratingAi(true);
    setAiUnmatched([]);
    try {
      const prevName = recipeName.trim();
      const draft = await generateRecipeDraft({
        dishName: prevName,
        baseServings: Math.max(1, baseServings || 10),
        category: recipeCategory,
        availableInventory: inventoryItems,
        existingRecipes: editingRecipe
          ? recipes.filter((r) => r.id !== editingRecipe.id)
          : recipes,
      });
      const { matched, unmatchedItems } = matchGeneratedIngredientsToInventory(
        draft.ingredients,
        inventoryItems
      );
      let spellingNote = '';
      if (draft.correctedName && draft.correctedName.toLowerCase() !== prevName.toLowerCase()) {
        setRecipeName(draft.correctedName);
        spellingNote = `Renamed "${prevName}" → "${draft.correctedName}". `;
      }
      if (matched.length > 0) setRecipeIngs(matched);
      const normCat = normalizeCourseCategory(draft.category);
      setRecipeCategory(normCat);
      setCustomCategoryMode(!(COURSE_CATEGORIES as readonly string[]).includes(normCat));
      if (draft.prepNotes) setPrepNotes(draft.prepNotes);
      if (recipePlatePrice === 0 || !editingRecipe) {
        setRecipePlatePrice(draft.suggestedPrice);
      }
      setAiUnmatched(unmatchedItems);
      pushToast({
        kind: 'success',
        title:
          draft.source === 'ai'
            ? `AI matched ${matched.length} ingredient(s) from your stock`
            : `Smart match found ${matched.length} ingredient(s) in your stock`,
        description:
          spellingNote +
          (unmatchedItems.length > 0
            ? `${unmatchedItems.length} new item(s) ready below to add permanently to your inventory.`
            : 'Course, spelling, and quantities updated — review before saving.'),
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not generate recipe',
        description: getErrorMessage(err),
      });
    } finally {
      setGeneratingAi(false);
    }
  };

  const pickInventoryCategoryId = (name: string): string => {
    const n = name.toLowerCase();
    const findCat = (kws: string[]) =>
      inventoryCategories.find((c) => kws.some((kw) => c.name.toLowerCase().includes(kw)))?.id;

    if (/(paneer|milk|cream|butter|cheese|curd|yogurt|ghee|khoya|mawa)/.test(n)) {
      const hit = findCat(['dairy', 'milk']);
      if (hit) return hit;
    }
    if (/(chicken|mutton|fish|prawn|egg|meat|lamb|beef)/.test(n)) {
      const hit = findCat(['meat', 'poultry', 'non-veg', 'protein', 'fish']);
      if (hit) return hit;
    }
    if (/(capsicum|onion|tomato|potato|chilli|ginger|garlic|coriander|mint|leaf|leaves|carrot|beans|pea|gourd|brinjal|veg|mushroom|lemon|spinach|palak|cabbage|cauliflower|gobi)/.test(n)) {
      const hit = findCat(['veg', 'produce', 'fresh', 'herb']);
      if (hit) return hit;
    }
    if (/(masala|powder|spice|salt|cardamom|clove|cinnamon|jeera|cumin|turmeric|pepper|seed|anise|methi)/.test(n)) {
      const hit = findCat(['spice', 'masala', 'kirana', 'dry', 'grocery']);
      if (hit) return hit;
    }
    return inventoryCategories[0]?.id ?? inventoryItems[0]?.category_id ?? '';
  };

  const handleAddMissingToInventory = async (missing: GeneratedRecipeIngredient) => {
    const cleanName = stripIngredientUnitSuffix(missing.name);
    if (!cleanName) return;
    setAddingMissingKey(cleanName);
    try {
      const existing = inventoryItems.find(
        (i) => getProperIngredientName(i.name).toLowerCase() === cleanName.toLowerCase()
      );
      let savedItem = existing;
      if (!savedItem) {
        const category_id = pickInventoryCategoryId(cleanName);
        if (!category_id) {
          throw new Error('Create at least one inventory category first.');
        }
        savedItem = await upsertInventoryItem({
          category_id,
          name: cleanName,
          default_unit: missing.unit,
          min_stock_threshold: 1,
          unit_cost: 0,
          initial_stock: 0,
          notes: 'Added from Recipe AI suggestion',
        });
        await queryClient.refetchQueries({ queryKey: ['inventory_items'] });
      }

      setRecipeIngs((prev) =>
        prev.some((row) => row.inventory_item_id === savedItem!.id)
          ? prev
          : [
              ...prev,
              {
                inventory_item_id: savedItem!.id,
                quantity_per_base: missing.quantity,
                unit: missing.unit,
              },
            ]
      );
      setAiUnmatched((prev) => prev.filter((item) => item.name !== missing.name));
      pushToast({
        kind: 'success',
        title: existing
          ? `Added "${cleanName}" to recipe`
          : `Saved "${cleanName}" to your inventory`,
        description: existing
          ? 'Already existed in your inventory list.'
          : 'Now permanently available in your inventory for all future dishes.',
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: `Could not add "${cleanName}"`,
        description: getErrorMessage(err),
      });
    } finally {
      setAddingMissingKey(null);
    }
  };

  const handleAddAllMissingToInventory = async () => {
    if (aiUnmatched.length === 0) return;
    setAddingMissingKey('__all__');
    try {
      const addedRows: Array<{
        inventory_item_id: string;
        quantity_per_base: number;
        unit: InventoryUnit;
      }> = [];
      let createdCount = 0;

      for (const missing of aiUnmatched) {
        const cleanName = stripIngredientUnitSuffix(missing.name);
        if (!cleanName) continue;
        const existing = inventoryItems.find(
          (i) => getProperIngredientName(i.name).toLowerCase() === cleanName.toLowerCase()
        );
        let savedItem = existing;
        if (!savedItem) {
          const category_id = pickInventoryCategoryId(cleanName);
          if (!category_id) {
            throw new Error('Create at least one inventory category first.');
          }
          savedItem = await upsertInventoryItem({
            category_id,
            name: cleanName,
            default_unit: missing.unit,
            min_stock_threshold: 1,
            unit_cost: 0,
            initial_stock: 0,
            notes: 'Added from Recipe AI suggestion',
          });
          createdCount += 1;
        }
        addedRows.push({
          inventory_item_id: savedItem.id,
          quantity_per_base: missing.quantity,
          unit: missing.unit,
        });
      }

      await queryClient.refetchQueries({ queryKey: ['inventory_items'] });
      setRecipeIngs((prev) => {
        const seen = new Set(prev.map((r) => r.inventory_item_id));
        return [...prev, ...addedRows.filter((r) => !seen.has(r.inventory_item_id))];
      });
      setAiUnmatched([]);
      pushToast({
        kind: 'success',
        title: `Saved ${createdCount} new item(s) to your inventory`,
        description: 'All added to this recipe and saved permanently for future dishes.',
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not add all items',
        description: getErrorMessage(err),
      });
    } finally {
      setAddingMissingKey(null);
    }
  };

  const handleUploadDishImage = async (file: File) => {
    setUploadingDishImage(true);
    try {
      const { url, storage } = await saveDishImage(file, recipeName || 'dish');
      setRecipeImageUrl(url);
      pushToast({
        kind: 'success',
        title: 'Dish photo uploaded',
        description:
          storage === 'bucket'
            ? 'Saved to your dish-images gallery.'
            : 'Compressed & attached cleanly to this recipe.',
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Photo upload failed',
        description: getErrorMessage(err),
      });
    } finally {
      setUploadingDishImage(false);
      if (dishFileInputRef.current) dishFileInputRef.current.value = '';
    }
  };

  const handleGenerateDishImage = async () => {
    if (!recipeName.trim()) {
      pushToast({
        kind: 'info',
        title: 'Enter a dish name first',
        description: 'Type the dish name so AI knows what photo to generate.',
      });
      return;
    }
    setGeneratingDishImage(true);
    try {
      const rawDataUrl = await generateDishImageWithAi(recipeName.trim());
      const { url } = await saveDishImage(rawDataUrl, recipeName.trim());
      setRecipeImageUrl(url);
      pushToast({
        kind: 'success',
        title: `AI photo ready for "${recipeName.trim()}"`,
        description: 'Preview updated above — click Save Recipe to keep it.',
      });
    } catch (err) {
      const fallback = resolveDishImage(recipeName.trim());
      setRecipeImageUrl(fallback);
      pushToast({
        kind: 'info',
        title: 'Applied matched studio photo',
        description: `AI image generation unavailable (${getErrorMessage(err)}). Matched a real food photo instead.`,
      });
    } finally {
      setGeneratingDishImage(false);
    }
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIngs = recipeIngs.filter(
      (i) => i.inventory_item_id && Number(i.quantity_per_base) > 0
    );
    const finalImageUrl =
      recipeImageUrl.trim() || resolveDishImage(recipeName.trim());
    setSavingRecipe(true);
    try {
      if (editingRecipe) {
        await updateRecipeWithIngredients({
          id: editingRecipe.id,
          name: recipeName,
          category: recipeCategory,
          base_servings: Math.max(1, baseServings || 10),
          yield_factor: yieldFactor > 0 ? yieldFactor : 1,
          prep_notes: prepNotes,
          image_url: finalImageUrl,
          per_plate_price: Math.max(0, recipePlatePrice || 0),
          ingredients: cleanIngs,
        });
      } else {
        await createRecipeWithIngredients({
          name: recipeName,
          category: recipeCategory,
          base_servings: Math.max(1, baseServings || 10),
          yield_factor: yieldFactor > 0 ? yieldFactor : 1,
          prep_notes: prepNotes,
          image_url: finalImageUrl,
          per_plate_price: Math.max(0, recipePlatePrice || 0),
          ingredients: cleanIngs,
        });
      }
      await queryClient.invalidateQueries({ queryKey: ['recipes'] });
      setRecipeModalOpen(false);
      setEditingRecipe(null);
      setRecipeName('');
      setRecipeIngs([]);
      setAiUnmatched([]);
      pushToast({ kind: 'success', title: editingRecipe ? 'Recipe updated' : 'Recipe saved' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Failed to save recipe',
        description: getErrorMessage(err),
      });
    } finally {
      setSavingRecipe(false);
    }
  };

  const handleImportJson = async (e: React.FormEvent) => {
    e.preventDefault();
    setImporting(true);
    try {
      const parsed = JSON.parse(importJsonText) as RawJsonRecipeImport;
      if (!parsed?.recipes || !Array.isArray(parsed.recipes)) {
        throw new Error('JSON must have a top-level "recipes" array.');
      }
      const res = await importRecipesFromJson(parsed, importBaseServings);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['recipes'] }),
        queryClient.invalidateQueries({ queryKey: ['inventory_items'] }),
      ]);
      setImportModalOpen(false);
      setImportJsonText('');
      pushToast({
        kind: 'success',
        title: `Imported ${res.importedRecipes} recipe(s)`,
        description: `Created ${res.createdItems} new inventory ingredient(s).`,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'JSON import failed',
        description: err instanceof Error ? err.message : 'Invalid JSON',
      });
    } finally {
      setImporting(false);
    }
  };

  const computeMenuUnitPrice = (menu: Menu): number => {
    if (Number(menu.per_person_selling_price) > 0) return Number(menu.per_person_selling_price);
    const dishesSum = (menu.dishes ?? []).reduce((sum, d) => {
      const rec = d.recipe ?? recipes.find((r) => r.id === d.recipe_id);
      if (!rec) return sum;
      return sum + resolveRecipePlatePrice(rec, catalogItems) * Number(d.portion_multiplier || 1);
    }, 0);
    return Math.round(dishesSum * 100) / 100;
  };

  const openMenuModal = (menu?: Menu) => {
    setEditingMenu(menu ?? null);
    setMenuName(menu?.name ?? '');
    setMenuDesc(menu?.description ?? '');
    setMenuImageUrl(menu?.image_url ?? '');
    setPerPersonPrice(menu ? computeMenuUnitPrice(menu) : 0);
    setFixedMenuPrice(menu?.fixed_menu_price ?? 0);
    setSelectedRecipeIds((menu?.dishes ?? []).map((d) => d.recipe_id));
    setMenuModalOpen(true);
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingMenu) {
        await updateMenuWithDishes({
          id: editingMenu.id,
          name: menuName,
          description: menuDesc,
          image_url: menuImageUrl,
          per_person_selling_price: perPersonPrice,
          fixed_menu_price: fixedMenuPrice,
          recipeIds: selectedRecipeIds,
        });
      } else {
        await createMenuWithDishes({
          name: menuName,
          description: menuDesc,
          image_url: menuImageUrl,
          per_person_selling_price: perPersonPrice,
          fixed_menu_price: fixedMenuPrice,
          recipeIds: selectedRecipeIds,
        });
      }
      await queryClient.invalidateQueries({ queryKey: ['menus'] });
      setMenuModalOpen(false);
      setEditingMenu(null);
      setMenuName('');
      setMenuDesc('');
      setMenuImageUrl('');
      setSelectedRecipeIds([]);
      pushToast({ kind: 'success', title: editingMenu ? 'Menu updated' : 'Catering menu created' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Failed to save menu',
        description: getErrorMessage(err),
      });
    }
  };

  const handleDuplicateMenu = async (menu: Menu) => {
    try {
      await createMenuWithDishes({
        name: `${menu.name} (Copy)`,
        description: menu.description ?? undefined,
        image_url: menu.image_url,
        per_person_selling_price: menu.per_person_selling_price,
        fixed_menu_price: menu.fixed_menu_price,
        is_custom: true,
        recipeIds: (menu.dishes ?? []).map((d) => d.recipe_id),
      });
      await queryClient.invalidateQueries({ queryKey: ['menus'] });
      pushToast({ kind: 'success', title: 'Menu duplicated' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not duplicate menu',
        description: getErrorMessage(err),
      });
    }
  };

  const buildMenuIngredients = (menu: Menu, guestCount: number) => {
    const dishes = (menu.dishes ?? [])
      .map((dish) => {
        const recipe = dish.recipe ?? recipes.find((item) => item.id === dish.recipe_id);
        return recipe ? { recipe, portionMultiplier: dish.portion_multiplier } : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
    return aggregateScaledRecipeIngredients(dishes, guestCount);
  };

  const handleDownloadMenuPdf = (menu: Menu) => {
    const ingredients = buildMenuIngredients(menu, previewGuests);
    if (ingredients.length === 0) {
      pushToast({
        kind: 'info',
        title: 'No ingredients linked to this menu yet',
        description: 'Edit the menu and include dishes with recipe ingredients first.',
      });
      return;
    }
    const file = downloadIngredientsPdf({
      title: `${menu.name} — Ingredients`,
      subtitle: `MOIN EVENTS — Menu Kitchen Sheet (${menu.dishes?.length ?? 0} dishes)`,
      guestCount: previewGuests,
      language: preferredLang,
      ingredients,
    });
    pushToast({ kind: 'success', title: `${preferredLang} PDF downloaded`, description: file });
  };

  const openAssignModal = (
    target: { kind: 'menu'; menu: Menu } | { kind: 'recipe'; recipe: Recipe }
  ) => {
    setAssignTarget(target);
    const defaultEv =
      assignableEvents.find((ev) => ev.booking_status !== 'completed') ?? assignableEvents[0];
    setAssignEventId(defaultEv?.id ?? '');
  };

  const handleAssignToEvent = async (openEventSheet: boolean) => {
    if (!assignTarget || !assignEventId) return;
    const targetEvent = assignableEvents.find((ev) => ev.id === assignEventId);
    if (!targetEvent) return;

    setAssigning(true);
    try {
      if (assignTarget.kind === 'menu') {
        const { menu } = assignTarget;
        await attachMenuToEvent({
          event_id: assignEventId,
          menu_id: menu.id,
          menu_name: menu.name,
          per_person_price: menu.per_person_selling_price,
        });
        await queryClient.invalidateQueries({ queryKey: ['event_menus', assignEventId] });
        pushToast({
          kind: 'success',
          title: `Menu "${menu.name}" added to ${targetEvent.booking_ref}`,
          description: 'Kitchen ingredients scaled to this event guest count.',
        });
      } else {
        const { recipe } = assignTarget;
        const dishPrice = resolveRecipePlatePrice(recipe, catalogItems);
        await addEventService({
          event_id: assignEventId,
          category_name: 'Menus',
          item_name: recipe.name,
          customer_description: `${recipe.category} — Prepared fresh by MOIN EVENTS`,
          pricing_method: 'per_person',
          unit_label: 'plate',
          quantity: targetEvent.guest_count,
          use_guest_count: true,
          unit_selling_price: dishPrice,
          unit_internal_cost: 0,
          fulfillment_type: 'in_house',
          fulfillment_status: 'confirmed',
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['event_services', assignEventId] }),
          queryClient.invalidateQueries({ queryKey: ['event', assignEventId] }),
        ]);
        pushToast({
          kind: 'success',
          title: `Dish "${recipe.name}" added to ${targetEvent.booking_ref}`,
          description: 'Included automatically in this event Kitchen Ingredient Sheet.',
        });
      }
      const evId = assignEventId;
      setAssignTarget(null);
      if (openEventSheet) {
        navigate(`/events/${evId}?tab=catering`);
      }
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not add to event',
        description: getErrorMessage(err),
      });
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-xs">
          <button
            type="button"
            onClick={() => setTab('menus')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold cursor-pointer ${
              tab === 'menus'
                ? 'bg-[#1c1917] text-[#faf8f4] dark:bg-champagne-400 dark:text-[#111110] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <UtensilsCrossed className="h-3.5 w-3.5" /> Menus
          </button>
          <button
            type="button"
            onClick={() => setTab('recipes')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold cursor-pointer ${
              tab === 'recipes'
                ? 'bg-[#1c1917] text-[#faf8f4] dark:bg-champagne-400 dark:text-[#111110] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ChefHat className="h-3.5 w-3.5" /> Recipes
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[var(--text-muted)]">PDF:</span>
            <select
              aria-label="Preferred PDF Language"
              value={preferredLang}
              onChange={(e) => {
                const next = e.target.value as SupportedKitchenLanguage;
                setPreferredLang(next);
                setPreferredKitchenLanguage(next);
              }}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
            >
              <option value="Telugu">Telugu (తెలుగు)</option>
              <option value="Hindi">Hindi (हिन्दी)</option>
              <option value="Urdu">Urdu (اردو)</option>
              <option value="English">English</option>
            </select>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[var(--text-muted)]">Guests:</span>
            <input
              type="number"
              min={1}
              aria-label="Guest count"
              value={previewGuests === 0 ? '' : previewGuests}
              onChange={(e) =>
                setPreviewGuests(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))
              }
              onBlur={() => {
                if (previewGuests < 1) setPreviewGuests(1);
              }}
              className="w-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-center font-mono-num font-semibold"
            />
          </div>
          {canManageCatalog && tab === 'recipes' && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                icon={<Upload className="h-3.5 w-3.5" />}
                onClick={() => setImportModalOpen(true)}
              >
                Import JSON
              </Button>
              <Button
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => openRecipeModal()}
              >
                New Recipe
              </Button>
            </div>
          )}
          {canManageCatalog && tab === 'menus' && (
            <Button
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => openMenuModal()}
            >
              New Menu
            </Button>
          )}
        </div>
      </div>

      {tab === 'menus' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {menus.length === 0 ? (
            <Card className="col-span-full">
              <CardContent className="py-10 text-center text-sm text-[var(--text-muted)]">
                No catering menus created yet. Create Recipes first, then combine them into Menus.
              </CardContent>
            </Card>
          ) : (
            menus.map((menu) => {
              const displayUnitPrice = computeMenuUnitPrice(menu);
              const isEstimated = Number(menu.per_person_selling_price) <= 0 && displayUnitPrice > 0;
              const estRev = displayUnitPrice * previewGuests + Number(menu.fixed_menu_price ?? 0);
              return (
                <Card key={menu.id} className="overflow-hidden">
                  <div className="relative h-36 w-full overflow-hidden bg-stone-900">
                    <img
                      src={resolveMenuImage(menu)}
                      alt={menu.name}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
                      <div>
                        <h3 className="font-editorial text-lg font-bold">{menu.name}</h3>
                        <p className="text-[11px] text-amber-200">
                          {menu.description ?? `${menu.dishes?.length ?? 0} dishes included`}
                        </p>
                      </div>
                      {canManageCatalog && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openMenuModal(menu)}
                            className="rounded-lg bg-black/50 px-2 py-1 text-[11px] text-white hover:bg-black/75 cursor-pointer"
                          >
                            <Edit2 className="inline h-3 w-3 mr-1" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDuplicateMenu(menu)}
                            className="rounded-lg bg-black/50 px-2 py-1 text-[11px] text-white hover:bg-black/75 cursor-pointer"
                          >
                            <Copy className="inline h-3 w-3 mr-1" />
                            Copy
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(menu.dishes ?? []).map((d) => (
                        <Badge key={d.id} tone="amber">
                          {d.recipe?.name ?? 'Dish'}
                        </Badge>
                      ))}
                    </div>
                    <div className="rounded-xl bg-[var(--bg-subtle)]/70 p-3 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span>Per-Person Selling Price</span>
                        <span className="font-mono-num font-semibold">
                          {formatCurrency(displayUnitPrice, symbol, code)}
                          {isEstimated && (
                            <span className="ml-1 text-[10px] font-normal text-champagne-700 dark:text-champagne-300">
                              (est.)
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Selling Total ({previewGuests} guests)</span>
                        <span className="font-mono-num font-bold">
                          {formatCurrency(estRev, symbol, code)}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        icon={<FileDown className="h-3.5 w-3.5" />}
                        onClick={() => handleDownloadMenuPdf(menu)}
                      >
                        {preferredLang} PDF
                      </Button>
                      {canEditBookings && (
                        <Button
                          size="sm"
                          icon={<CalendarPlus className="h-3.5 w-3.5" />}
                          onClick={() => openAssignModal({ kind: 'menu', menu })}
                        >
                          Add to Event
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      {tab === 'recipes' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {recipes.length === 0 ? (
            <Card className="col-span-full">
              <CardContent className="py-10 text-center text-sm text-[var(--text-muted)]">
                No recipes yet. Add inventory ingredients first, then build scalable recipes.
              </CardContent>
            </Card>
          ) : (
            recipes.map((recipe) => {
              const dishPrice = resolveRecipePlatePrice(recipe, catalogItems);
              return (
                <Card key={recipe.id} className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={resolveDishImage(recipe.name, recipe.image_url)}
                        alt={recipe.name}
                        className="h-14 w-14 rounded-xl object-cover shrink-0 ring-1 ring-black/10"
                      />
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-bold truncate">
                          {recipe.name}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)]">
                          {recipe.category} · Base {recipe.base_servings} servings ·{' '}
                          <span className="font-mono-num font-semibold text-champagne-700 dark:text-champagne-300">
                            {formatCurrency(dishPrice, symbol, code)}/plate
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {canEditBookings && (
                        <Button
                          variant="outline"
                          size="sm"
                          icon={<CalendarPlus className="h-3.5 w-3.5" />}
                          onClick={() => openAssignModal({ kind: 'recipe', recipe })}
                        >
                          Add to Event
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<FileDown className="h-3.5 w-3.5" />}
                        onClick={() => {
                          const file = downloadIngredientsPdf({
                            title: recipe.name,
                            subtitle: `MOIN EVENTS — ${recipe.category} Recipe Ingredients`,
                            guestCount: previewGuests,
                            language: preferredLang,
                            ingredients: (recipe.ingredients ?? []).map((ing) => {
                              const scaled = scaleAndNormalizeIngredient({
                                quantityPerBase: Number(ing.quantity_per_base),
                                baseServings: recipe.base_servings,
                                guestCount: previewGuests,
                                yieldFactor: recipe.yield_factor,
                                unit: ing.unit,
                              });
                              return {
                                name: ing.inventory_item?.name ?? 'Ingredient',
                                quantity: scaled.quantity,
                                unit: scaled.unit,
                              };
                            }),
                          });
                          pushToast({
                            kind: 'success',
                            title: `${preferredLang} PDF downloaded`,
                            description: file,
                          });
                        }}
                      >
                        PDF ({preferredLang})
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Languages className="h-3.5 w-3.5" />}
                        onClick={() => setTranslateRecipe(recipe)}
                      >
                        Translate / Send
                      </Button>
                      {canManageCatalog && (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<Edit2 className="h-3.5 w-3.5" />}
                          onClick={() => openRecipeModal(recipe)}
                        >
                          Edit
                        </Button>
                      )}
                    </div>
                  </div>
                  <CardContent className="space-y-2 text-xs">
                    {(recipe.ingredients ?? []).map((ing) => {
                      const baseNorm = normalizeKitchenQuantityUnit(
                        Number(ing.quantity_per_base),
                        ing.unit
                      );
                      const scaled = scaleAndNormalizeIngredient({
                        quantityPerBase: Number(ing.quantity_per_base),
                        baseServings: recipe.base_servings,
                        guestCount: previewGuests,
                        yieldFactor: recipe.yield_factor,
                        unit: ing.unit,
                      });
                      return (
                        <div
                          key={ing.id}
                          className="flex flex-wrap items-center justify-between gap-1 border-b border-[var(--border-subtle)]/60 pb-1.5"
                        >
                          <span className="font-medium">
                            {ing.inventory_item?.name
                              ? getProperIngredientName(ing.inventory_item.name)
                              : 'Ingredient'}
                          </span>
                          <span className="font-mono-num text-[var(--text-secondary)]">
                            Base: {baseNorm.quantity} {formatDisplayUnit(baseNorm.unit)} &rarr;{' '}
                            <strong>
                              {scaled.quantity} {formatDisplayUnit(scaled.unit)}
                            </strong>{' '}
                            ({previewGuests} guests)
                          </span>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Create / Edit Recipe Modal */}
      <Modal
        open={recipeModalOpen}
        onClose={() => {
          setRecipeModalOpen(false);
          setEditingRecipe(null);
        }}
        title={editingRecipe ? `Edit Recipe: ${editingRecipe.name}` : 'Create Scalable Recipe'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSaveRecipe(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Input
                label="Dish / Recipe Name"
                required
                placeholder="e.g., Mutton Dum Biryani"
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
              />
              {dishRecommendation.suggestedSpelling && (
                <button
                  type="button"
                  onClick={() => setRecipeName(dishRecommendation.suggestedSpelling!)}
                  className="inline-flex items-center gap-1 rounded-full border border-champagne-400/70 bg-champagne-50 dark:bg-champagne-950/50 px-2.5 py-0.5 text-[11px] font-medium text-champagne-800 dark:text-champagne-200 hover:bg-champagne-100 cursor-pointer"
                >
                  <Sparkles className="h-3 w-3 text-champagne-600 dark:text-champagne-400" />
                  Did you mean: <strong>{dishRecommendation.suggestedSpelling}</strong>? (Tap to fix)
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <Select
                label="Course / Type of Dish"
                required
                value={customCategoryMode ? '__custom__' : recipeCategory}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__custom__') {
                    setCustomCategoryMode(true);
                    setRecipeCategory('');
                  } else {
                    setCustomCategoryMode(false);
                    setRecipeCategory(val);
                  }
                }}
              >
                {COURSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__custom__">Custom Type...</option>
              </Select>
              {customCategoryMode && (
                <Input
                  placeholder="Enter custom dish type..."
                  required
                  value={recipeCategory}
                  onChange={(e) => setRecipeCategory(e.target.value)}
                />
              )}
              {dishRecommendation.category &&
                dishRecommendation.category !== recipeCategory && (
                  <button
                    type="button"
                    onClick={() => {
                      setRecipeCategory(dishRecommendation.category!);
                      setCustomCategoryMode(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-400/60 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    Suggested type: <strong>{dishRecommendation.category}</strong> (Apply)
                  </button>
                )}
            </div>
            <Input
              label={`Per-Plate Selling Price (${symbol})`}
              type="number"
              min={0}
              value={recipePlatePrice}
              onChange={(e) => setRecipePlatePrice(Number(e.target.value))}
            />
          </div>

          {/* Dish Photo: Live Preview + AI Generate + Upload + Optional URL */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/45 p-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-champagne-400/35 bg-stone-900">
                <img
                  src={resolveDishImage(recipeName || 'dish', recipeImageUrl || null)}
                  alt={recipeName || 'Dish preview'}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.src = '/images/dishes/chicken-biryani.jpg';
                  }}
                />
                {recipeImageUrl && (
                  <button
                    type="button"
                    onClick={() => setRecipeImageUrl('')}
                    className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-rose-600 cursor-pointer"
                    aria-label="Clear custom photo"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={dishFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleUploadDishImage(file);
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    loading={generatingDishImage}
                    icon={<Sparkles className="h-3.5 w-3.5" />}
                    onClick={() => void handleGenerateDishImage()}
                  >
                    AI Generate Photo
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={uploadingDishImage}
                    icon={<ImagePlus className="h-3.5 w-3.5" />}
                    onClick={() => dishFileInputRef.current?.click()}
                  >
                    Upload Photo
                  </Button>
                </div>
                <input
                  type="text"
                  placeholder="Or paste photo URL (auto-assigned from dish name if left blank)"
                  value={recipeImageUrl}
                  onChange={(e) => setRecipeImageUrl(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-champagne-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Live Inventory-Backed AI Ingredient Recommendations */}
          {recipeName.trim().length >= 2 && dishRecommendation.recommendations.length > 0 && (
            <div className="rounded-xl border border-champagne-300/70 dark:border-champagne-800/70 bg-champagne-50/70 dark:bg-champagne-950/30 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-champagne-900 dark:text-champagne-200">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-champagne-600 dark:text-champagne-400" />
                    Recommended from your inventory ({dishRecommendation.recommendations.length})
                  </p>
                  {dishRecommendation.profileLabel && (
                    <p className="text-[10px] text-champagne-700/90 dark:text-champagne-300/80">
                      Matched: {dishRecommendation.profileLabel} · Scaled for {Math.max(1, baseServings || 10)} servings
                    </p>
                  )}
                </div>
                {dishRecommendation.recommendations.some((r) => !r.alreadyAdded) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={handleAddAllRecommended}
                  >
                    + Add All ({dishRecommendation.recommendations.filter((r) => !r.alreadyAdded).length})
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {dishRecommendation.recommendations.map((rec) => (
                  <button
                    key={rec.item.id}
                    type="button"
                    onClick={() => handleAddRecommendedIngredient(rec)}
                    title={
                      rec.detail
                        ? `${rec.reason}: ${rec.detail}`
                        : rec.reason
                    }
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                      rec.alreadyAdded
                        ? 'border-emerald-500/60 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                        : 'border-champagne-300 bg-white text-[var(--text-primary)] hover:border-champagne-600 hover:bg-champagne-100/80 dark:border-champagne-800 dark:bg-[#191612] dark:hover:bg-champagne-900/40'
                    }`}
                  >
                    {rec.alreadyAdded ? (
                      <Check className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Plus className="h-3 w-3 shrink-0 text-champagne-600 dark:text-champagne-400" />
                    )}
                    <span>{rec.properName}</span>
                    <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                      {rec.quantity} {rec.unit}
                    </span>
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-[var(--text-muted)]">
                Only showing items present in your inventory list. Tap any chip to add/remove, or click <strong>Generate with AI</strong> for a full Gemini chef draft.
              </p>
            </div>
          )}

          {recipeName.trim().length >= 3 && dishRecommendation.recommendations.length === 0 && (
            <div className="rounded-xl border border-dashed border-champagne-300/70 dark:border-champagne-800/70 bg-champagne-50/40 dark:bg-champagne-950/20 px-3 py-2 text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center justify-between gap-2">
              <span>
                No instant template matched &ldquo;{recipeName.trim()}&rdquo; — click{' '}
                <strong>Generate with AI</strong> to match ingredients from your inventory with Gemini.
              </span>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold">
                Ingredients
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={generatingAi}
                  icon={<Sparkles className="h-3.5 w-3.5" />}
                  onClick={() => void handleGenerateRecipeWithAi()}
                >
                  Generate with AI
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (!inventoryItems[0]) return;
                    setRecipeIngs((prev) => [
                      ...prev,
                      {
                        inventory_item_id: inventoryItems[0].id,
                        quantity_per_base: 1,
                        unit: inventoryItems[0].default_unit,
                      },
                    ]);
                  }}
                >
                  + Ingredient
                </Button>
              </div>
            </div>

            {recipeIngs.length === 0 && (
              <p className="rounded-lg border border-dashed border-[var(--border-subtle)] px-3 py-4 text-center text-xs text-[var(--text-muted)]">
                Type a dish name above for instant recommendations from your inventory, tap <strong>Generate with AI</strong>, or click <strong>+ Ingredient</strong>.
              </p>
            )}

            {recipeIngs.map((ing, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6 min-w-0">
                  <IngredientSearchPicker
                    items={inventoryItems}
                    value={ing.inventory_item_id}
                    onSelect={(chosen) => {
                      setRecipeIngs((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                inventory_item_id: chosen.id,
                                unit: chosen.default_unit ?? row.unit,
                              }
                            : row
                        )
                      );
                    }}
                    onCreateNewItem={async (rawName) => {
                      const cleanName = stripIngredientUnitSuffix(rawName);
                      if (!cleanName) return;
                      const category_id = pickInventoryCategoryId(cleanName);
                      if (!category_id) {
                        pushToast({
                          kind: 'error',
                          title: 'Create an inventory category first',
                        });
                        return;
                      }
                      const saved = await upsertInventoryItem({
                        category_id,
                        name: cleanName,
                        default_unit: ing.unit || 'kg',
                        min_stock_threshold: 1,
                        unit_cost: 0,
                        initial_stock: 0,
                        notes: 'Added from Recipe Ingredient Picker',
                      });
                      await queryClient.refetchQueries({ queryKey: ['inventory_items'] });
                      setRecipeIngs((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? { ...row, inventory_item_id: saved.id, unit: saved.default_unit }
                            : row
                        )
                      );
                      pushToast({
                        kind: 'success',
                        title: `Saved "${cleanName}" to your inventory`,
                        description: 'Now available permanently for all future recipes.',
                      });
                    }}
                  />
                </div>
                <input
                  type="number"
                  step="any"
                  min={0.001}
                  placeholder="0"
                  className="col-span-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-mono-num focus:border-champagne-500 focus:outline-none focus:ring-2 focus:ring-champagne-400/20"
                  value={ing.quantity_per_base === 0 ? '' : ing.quantity_per_base}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setRecipeIngs((prev) =>
                      prev.map((row, i) =>
                        i === idx
                          ? { ...row, quantity_per_base: raw === '' ? 0 : Number(raw) }
                          : row
                      )
                    );
                  }}
                />
                <select
                  className="col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-2 text-xs"
                  value={ing.unit}
                  onChange={(e) =>
                    setRecipeIngs((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, unit: e.target.value as InventoryUnit } : row
                      )
                    )
                  }
                >
                  {(['kg', 'g', 'l', 'ml', 'pcs', 'pkt', 'box', 'tin', 'set'] as const).map(
                    (u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    )
                  )}
                </select>
                <button
                  type="button"
                  onClick={() => setRecipeIngs((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600 cursor-pointer"
                  aria-label="Remove ingredient"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}

            {/* Always-available Quick Add Extra New Item Permanently to Inventory */}
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)]/45 p-2.5">
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Add New Item (Saves to Your Inventory List for Future Dishes)
              </p>
              <div className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="e.g., Paneer, Capsicum, Saffron..."
                  value={newExtraName}
                  onChange={(e) => setNewExtraName(e.target.value)}
                  className="col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs focus:border-champagne-500 focus:outline-none"
                />
                <input
                  type="number"
                  step="any"
                  min={0.01}
                  placeholder="Qty"
                  value={newExtraQty === 0 ? '' : newExtraQty}
                  onChange={(e) =>
                    setNewExtraQty(e.target.value === '' ? 0 : Number(e.target.value))
                  }
                  className="col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-xs font-mono-num focus:border-champagne-500 focus:outline-none"
                />
                <select
                  value={newExtraUnit}
                  onChange={(e) => setNewExtraUnit(e.target.value as InventoryUnit)}
                  className="col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-1.5 text-xs"
                >
                  {(['kg', 'g', 'l', 'ml', 'pcs', 'pkt', 'box', 'tin', 'set'] as const).map(
                    (u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    )
                  )}
                </select>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="col-span-3"
                  loading={addingMissingKey === '__custom__'}
                  disabled={!newExtraName.trim() || addingMissingKey !== null}
                  icon={<Plus className="h-3.5 w-3.5" />}
                  onClick={async () => {
                    const clean = stripIngredientUnitSuffix(newExtraName);
                    if (!clean) return;
                    setAddingMissingKey('__custom__');
                    try {
                      await handleAddMissingToInventory({
                        name: clean,
                        quantity: newExtraQty > 0 ? newExtraQty : 1,
                        unit: newExtraUnit,
                      });
                      setNewExtraName('');
                      setNewExtraQty(1);
                    } finally {
                      setAddingMissingKey(null);
                    }
                  }}
                >
                  Add
                </Button>
              </div>
            </div>

            {aiUnmatched.length > 0 && (
              <div className="rounded-xl border border-champagne-300/80 dark:border-champagne-800/70 bg-champagne-50/75 dark:bg-champagne-950/30 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-champagne-900 dark:text-champagne-200">
                      Not in your inventory yet ({aiUnmatched.length})
                    </p>
                    <p className="text-[10px] text-champagne-700/90 dark:text-champagne-300/80">
                      Tap any item to save it permanently to your inventory list &amp; add it to this recipe.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    loading={addingMissingKey === '__all__'}
                    disabled={addingMissingKey !== null}
                    onClick={() => void handleAddAllMissingToInventory()}
                  >
                    + Add All to Inventory
                  </Button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {aiUnmatched.map((item) => {
                    const isBusy = addingMissingKey === item.name || addingMissingKey === '__all__';
                    return (
                      <button
                        key={item.name}
                        type="button"
                        disabled={addingMissingKey !== null}
                        onClick={() => void handleAddMissingToInventory(item)}
                        className="inline-flex items-center gap-1 rounded-full border border-champagne-400/70 bg-white dark:bg-[#191612] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-champagne-600 hover:bg-champagne-100/80 dark:hover:bg-champagne-900/40 disabled:opacity-50 transition-all cursor-pointer"
                      >
                        <Plus className="h-3 w-3 shrink-0 text-champagne-600 dark:text-champagne-400" />
                        <span>{item.name}</span>
                        <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                          {item.quantity} {item.unit}
                        </span>
                        {isBusy && <span className="text-[10px] text-champagne-600">...</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <Textarea
            label="Preparation Notes"
            value={prepNotes}
            onChange={(e) => setPrepNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRecipeModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingRecipe}>
              Save Recipe
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create / Edit Menu Modal */}
      <Modal
        open={menuModalOpen}
        onClose={() => {
          setMenuModalOpen(false);
          setEditingMenu(null);
        }}
        title={editingMenu ? `Edit Menu: ${editingMenu.name}` : 'Create Catering Menu'}
      >
        <form onSubmit={(e) => void handleSaveMenu(e)} className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-2">
            <div className="flex-1 min-w-0">
              <Input
                label="Menu Name"
                required
                placeholder="e.g., Grand Wedding Feast"
                value={menuName}
                onChange={(e) => setMenuName(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={generatingMenuAi}
              icon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => void handleSuggestMenuWithAi()}
            >
              AI Build Menu
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Per-Person Selling Price"
              type="number"
              min={0}
              value={perPersonPrice}
              onChange={(e) => setPerPersonPrice(Number(e.target.value))}
            />
            <Input
              label="Fixed Base Charge (Optional)"
              type="number"
              min={0}
              value={fixedMenuPrice}
              onChange={(e) => setFixedMenuPrice(Number(e.target.value))}
            />
          </div>
          <Input
            label="Menu Cover Image URL (Optional)"
            placeholder="/images/stages/banquet-buffet.jpg"
            value={menuImageUrl}
            onChange={(e) => setMenuImageUrl(e.target.value)}
          />
          <Textarea
            label="Description"
            value={menuDesc}
            onChange={(e) => setMenuDesc(e.target.value)}
          />
          <div className="space-y-1.5">
            <label className="block text-xs font-medium">Select Dishes / Recipes</label>
            <div className="max-h-40 overflow-y-auto space-y-1 rounded-lg border border-slate-200 dark:border-stone-800 p-2">
              {recipes.map((r) => (
                <label key={r.id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedRecipeIds.includes(r.id)}
                    onChange={(e) =>
                      setSelectedRecipeIds((prev) =>
                        e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id)
                      )
                    }
                  />
                  <span>
                    {r.name} ({r.category})
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setMenuModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Menu</Button>
          </div>
        </form>
      </Modal>

      {/* Import Recipe JSON Modal */}
      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Import Recipes from JSON"
        subtitle='Supports { "recipes": [{ "R_id", "Recipe", "items": [{ "Item_Id", "Item_Name", "Qnty", "Units" }] }] }'
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => void handleImportJson(e)} className="space-y-4">
          <Input
            label="Default Base Servings per Recipe Batch"
            type="number"
            min={1}
            required
            value={importBaseServings}
            onChange={(e) => setImportBaseServings(Number(e.target.value))}
          />
          <Textarea
            label="Paste Recipes JSON"
            required
            className="min-h-[220px] font-mono text-xs"
            placeholder='{ "recipes": [ ... ] }'
            value={importJsonText}
            onChange={(e) => setImportJsonText(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setImportModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={importing}>
              Import Recipes &amp; Ingredients
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Menu or Dish to Event Modal */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={
          assignTarget?.kind === 'menu'
            ? `Add Menu "${assignTarget.menu.name}" to Event`
            : `Add Dish "${assignTarget?.recipe.name ?? ''}" to Event`
        }
        subtitle="Select a specific event booking to attach this directly and calculate guest-scaled kitchen ingredients."
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          {assignableEvents.length === 0 ? (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs space-y-2">
              <p className="font-medium text-amber-900 dark:text-amber-200">
                No active event bookings found yet.
              </p>
              <Button size="sm" onClick={() => navigate('/events')}>
                Go to Events to Create Booking
              </Button>
            </div>
          ) : (
            <>
              <Select
                label="Choose Event Booking"
                value={assignEventId}
                onChange={(e) => setAssignEventId(e.target.value)}
              >
                <option value="">-- Select an event --</option>
                {assignableEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.booking_ref} · {ev.title} ({formatDate(ev.event_date)} · {ev.guest_count} guests)
                  </option>
                ))}
              </Select>
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={() => setAssignTarget(null)}>
                  Cancel
                </Button>
                <Button
                  variant="outline"
                  loading={assigning}
                  disabled={!assignEventId}
                  onClick={() => void handleAssignToEvent(false)}
                >
                  Add &amp; Stay Here
                </Button>
                <Button
                  loading={assigning}
                  disabled={!assignEventId}
                  onClick={() => void handleAssignToEvent(true)}
                >
                  Add &amp; Open Ingredient Sheet
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>

      <TranslateKitchenModal
        open={Boolean(translateRecipe)}
        onClose={() => setTranslateRecipe(null)}
        title={translateRecipe?.name ?? 'Recipe'}
        guestCount={previewGuests}
        prepNotes={translateRecipe?.prep_notes}
        defaultLanguage={preferredLang}
        ingredients={(translateRecipe?.ingredients ?? []).map((ing) => {
          const scaled = translateRecipe
            ? scaleAndNormalizeIngredient({
                quantityPerBase: Number(ing.quantity_per_base),
                baseServings: translateRecipe.base_servings,
                guestCount: previewGuests,
                yieldFactor: translateRecipe.yield_factor,
                unit: ing.unit,
              })
            : normalizeKitchenQuantityUnit(Number(ing.quantity_per_base), ing.unit);
          return {
            name: ing.inventory_item?.name ?? 'Ingredient',
            quantity: scaled.quantity,
            unit: scaled.unit,
          };
        })}
      />
    </div>
  );
}
