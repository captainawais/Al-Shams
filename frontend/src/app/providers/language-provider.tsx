import * as React from "react";
import { useTranslation } from "react-i18next";
import i18n, { LANGUAGE_META, LANGUAGE_STORAGE_KEY, type SupportedLanguage } from "@/lib/i18n/config";

/**
 * Language management for the ERP.
 *
 * Mirrors ThemeProvider's shape deliberately: same persistence pattern, same
 * "apply to <html> + expose a hook" structure, so the two providers are
 * predictable to work with side by side.
 *
 * Switching is instant (no reload) because i18next re-renders every component
 * using useTranslation. RTL direction and the Urdu font stack are applied to
 * <html> here so *every* screen picks them up automatically, not just ones
 * that remembered to opt in.
 */
interface LanguageContextValue {
  language: SupportedLanguage;
  setLanguage: (language: SupportedLanguage) => void;
  dir: "ltr" | "rtl";
}

const LanguageContext = React.createContext<LanguageContextValue | undefined>(undefined);

function applyDocumentLanguage(language: SupportedLanguage) {
  const meta = LANGUAGE_META[language];
  const root = document.documentElement;
  root.lang = language;
  root.dir = meta.dir;
  root.classList.toggle("font-urdu", language === "ur");
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { i18n: instance } = useTranslation();
  const [language, setLanguageState] = React.useState<SupportedLanguage>(
    () => (instance.language?.split("-")[0] as SupportedLanguage) || "en"
  );

  React.useEffect(() => {
    applyDocumentLanguage(language);
  }, [language]);

  // Keep state in sync if language changes through any other path (e.g. the
  // browser-language-detector on first load, before this provider mounted).
  React.useEffect(() => {
    const handleChange = (lng: string) => {
      const next = (lng.split("-")[0] as SupportedLanguage) || "en";
      setLanguageState(next);
    };
    instance.on("languageChanged", handleChange);
    return () => instance.off("languageChanged", handleChange);
  }, [instance]);

  const setLanguage = React.useCallback((next: SupportedLanguage) => {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
    void i18n.changeLanguage(next);
  }, []);

  const value = React.useMemo(
    () => ({ language, setLanguage, dir: LANGUAGE_META[language].dir }),
    [language, setLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage(): LanguageContextValue {
  const context = React.useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within a LanguageProvider");
  return context;
}
