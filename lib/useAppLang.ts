'use client';

import { useLang } from './useLang';
import { appDict, type AppDict } from './i18nApp';
import type { Dict, Lang } from './i18n';

/** Landing dict (t) + app dict (ta) + toggle, sharing one persisted lang. */
export function useAppLang(): { lang: Lang; t: Dict; ta: AppDict; toggle: () => void } {
  const { lang, t, toggle } = useLang();
  return { lang, t, ta: appDict[lang], toggle };
}
