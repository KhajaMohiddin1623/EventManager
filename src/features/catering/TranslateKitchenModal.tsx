import { useEffect, useState } from 'react';
import { Check, Copy, FileDown, Languages, Printer, Sparkles } from 'lucide-react';
import {
  formatKitchenSheetText,
  getPreferredKitchenLanguage,
  setPreferredKitchenLanguage,
  translateTermBuiltIn,
  type SupportedKitchenLanguage,
} from '../../lib/cateringTranslations';
import { downloadIngredientsPdf } from '../../lib/pdfGenerator';
import { invokeAiAssistant } from '../../services/aiService';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';

export function TranslateKitchenModal({
  open,
  onClose,
  title,
  guestCount,
  eventDate,
  venueName,
  prepNotes,
  defaultLanguage,
  ingredients,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  guestCount?: number;
  eventDate?: string;
  venueName?: string;
  prepNotes?: string | null;
  defaultLanguage?: SupportedKitchenLanguage;
  ingredients: Array<{ name: string; quantity: number; unit: string }>;
}) {
  const { pushToast } = useToast();
  const [language, setLanguage] = useState<SupportedKitchenLanguage>(
    () => defaultLanguage ?? getPreferredKitchenLanguage()
  );
  const [customLanguage, setCustomLanguage] = useState('');
  const [aiText, setAiText] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      if (defaultLanguage) setLanguage(defaultLanguage);
      setAiText(null);
      setCopied(false);
    }
  }, [open, title, defaultLanguage]);

  const builtInText = formatKitchenSheetText({
    title,
    guestCount,
    language,
    ingredients,
  });

  const activeText = aiText ?? builtInText;
  const targetLang = customLanguage.trim() || language;

  const handleAiTranslate = async () => {
    setLoadingAi(true);
    try {
      const translated = await invokeAiAssistant({
        action: 'translate_recipe',
        targetLanguage: targetLang,
        recipeName: title,
        guestCount,
        prepNotes,
        ingredients,
      });
      setAiText(translated);
      pushToast({ kind: 'success', title: `Translated to ${targetLang} with Gemini AI` });
    } catch (err) {
      pushToast({
        kind: 'info',
        title: 'Using built-in catering dictionary',
        description:
          err instanceof Error
            ? `${err.message} (Deploy Edge Function ai-assistant with GEMINI_API_KEY for full AI translation in any language.)`
            : 'Edge Function not deployed yet.',
      });
    } finally {
      setLoadingAi(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeText);
    setCopied(true);
    pushToast({ kind: 'success', title: 'Copied for WhatsApp / SMS' });
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Send / Translate: ${title}`}
      subtitle="Translate recipes & ingredients into Telugu, Hindi, Urdu, or any language for cooks who don't read English."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-end">
          <Select
            label="Target Language"
            value={language}
            onChange={(e) => {
              const next = e.target.value as SupportedKitchenLanguage;
              setLanguage(next);
              setPreferredKitchenLanguage(next);
              setAiText(null);
            }}
          >
            <option value="Telugu">Telugu (తెలుగు)</option>
            <option value="Hindi">Hindi (हिन्दी)</option>
            <option value="Urdu">Urdu (اردو)</option>
            <option value="Tamil">Tamil (தமிழ் — via AI)</option>
            <option value="Kannada">Kannada (ಕನ್ನಡ — via AI)</option>
            <option value="English">English</option>
          </Select>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Or Other Language (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g., Malayalam, Marathi..."
              value={customLanguage}
              onChange={(e) => setCustomLanguage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Instant Visual Table Preview */}
        {!aiText && (
          <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="px-3 py-2">Ingredient ({language})</th>
                  <th className="px-3 py-2 text-right">Quantity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {ingredients.map((ing, idx) => {
                  const tIng = translateTermBuiltIn(ing.name, language, 'ingredient');
                  const tUnit = translateTermBuiltIn(ing.unit, language, 'unit');
                  return (
                    <tr key={`${ing.name}-${idx}`}>
                      <td className="px-3 py-2">
                        <span className="font-semibold text-sm">{tIng}</span>
                        {tIng !== ing.name && (
                          <span className="ml-1.5 text-[11px] text-slate-400">({ing.name})</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-mono-num font-bold">
                        {ing.quantity} {tUnit}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* WhatsApp / AI Formatted Preview */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-medium">
              <Languages className="h-3.5 w-3.5" /> Ready-to-Send Text ({targetLang})
            </span>
          </div>
          <textarea
            readOnly
            value={activeText}
            className="w-full min-h-[140px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs leading-relaxed"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
          <Button
            variant="outline"
            size="sm"
            loading={loadingAi}
            icon={<Sparkles className="h-3.5 w-3.5 text-amber-600" />}
            onClick={() => void handleAiTranslate()}
          >
            Translate Full Notes with Gemini AI
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<FileDown className="h-3.5 w-3.5" />}
              onClick={() => {
                const fileName = downloadIngredientsPdf({
                  title,
                  guestCount,
                  eventDate,
                  venueName,
                  language,
                  customLanguageLabel: targetLang,
                  customText: aiText,
                  ingredients,
                });
                pushToast({ kind: 'success', title: 'PDF downloaded', description: fileName });
              }}
            >
              Download PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<Printer className="h-3.5 w-3.5" />}
              onClick={() => window.print()}
            >
              Print
            </Button>
            <Button
              size="sm"
              icon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              onClick={() => void handleCopy()}
            >
              {copied ? 'Copied' : 'Copy for WhatsApp'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
