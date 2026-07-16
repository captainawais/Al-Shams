import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import enCommon from "./locales/en/common.json";
import enNavigation from "./locales/en/navigation.json";
import enAuth from "./locales/en/auth.json";
import enDashboard from "./locales/en/dashboard.json";
import enPos from "./locales/en/pos.json";
import enSettings from "./locales/en/settings.json";

import urCommon from "./locales/ur/common.json";
import urNavigation from "./locales/ur/navigation.json";
import urAuth from "./locales/ur/auth.json";
import urDashboard from "./locales/ur/dashboard.json";
import urPos from "./locales/ur/pos.json";
import urSettings from "./locales/ur/settings.json";

export const SUPPORTED_LANGUAGES = ["en", "ur"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_STORAGE_KEY = "alshams.language";

export const LANGUAGE_META: Record<SupportedLanguage, { label: string; nativeLabel: string; dir: "ltr" | "rtl" }> = {
  en: { label: "English", nativeLabel: "English", dir: "ltr" },
  ur: { label: "Urdu", nativeLabel: "اردو", dir: "rtl" },
};

export const DEFAULT_NAMESPACE = "common";

/**
 * Every screen pulls strings from these namespaces instead of hardcoding text,
 * so a new language only ever means adding JSON files here — never touching
 * component code. This is also the seam a future Django-served translation API
 * would replace: swap the `resources` block for a fetched payload and nothing
 * else in the app changes.
 */
void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: {
        common: enCommon,
        navigation: enNavigation,
        auth: enAuth,
        dashboard: enDashboard,
        pos: enPos,
        settings: enSettings,
      },
      ur: {
        common: urCommon,
        navigation: urNavigation,
        auth: urAuth,
        dashboard: urDashboard,
        pos: urPos,
        settings: urSettings,
      },
    },
    fallbackLng: "en",
    supportedLngs: SUPPORTED_LANGUAGES,
    defaultNS: DEFAULT_NAMESPACE,
    ns: ["common", "navigation", "auth", "dashboard", "pos", "settings"],
    detection: {
      order: ["localStorage", "navigator"],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ["localStorage"],
    },
    interpolation: {
      // React already escapes output; double-escaping breaks Urdu punctuation.
      escapeValue: false,
    },
    // Never crash on a missing key mid-rollout — fall back to the key itself
    // so untranslated screens stay visibly functional rather than blank.
    returnEmptyString: false,
  });

export default i18n;
