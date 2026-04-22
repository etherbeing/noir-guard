import {
  LaptopMinimal,
  SunMedium,
  MoonStar,
  Download,
  ExternalLink,
} from "lucide-react";
import { Button } from "./ui/button";
import { BeforeInstallPromptEvent, Language, ThemeMode } from "../mixins";
import { Dispatch, SetStateAction } from "react";

export default function LoginToolbar({
  themeMode,
  setThemeMode,
  promptInstallApp,
  language,
  setLanguage,
  isAppInstalled,
  installPromptEvent,
  setShowExtensionInstall,
}: {
  themeMode: ThemeMode;
  setThemeMode: Dispatch<SetStateAction<ThemeMode>>;
  promptInstallApp: ()=> void;
  language: Language;
  setLanguage: Dispatch<SetStateAction<Language>>;
  isAppInstalled: boolean;
  installPromptEvent: BeforeInstallPromptEvent | null;
  setShowExtensionInstall: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  return (
    <div className="login-toolbar w-full glow-card">
      <div className="switch-group" aria-label="Theme switcher">
        <button
          type="button"
          className={themeMode === "system" ? "is-active" : ""}
          onClick={() => setThemeMode("system")}
        >
          <LaptopMinimal size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={themeMode === "light" ? "is-active" : ""}
          onClick={() => setThemeMode("light")}
        >
          <SunMedium size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={themeMode === "dark" ? "is-active" : ""}
          onClick={() => setThemeMode("dark")}
        >
          <MoonStar size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="switch-group" aria-label="Language switcher">
        <button
          type="button"
          className={language === "en" ? "is-active" : ""}
          onClick={() => setLanguage("en")}
        >
          <span aria-hidden="true">🇺🇸</span>
        </button>
        <button
          type="button"
          className={language === "es" ? "is-active" : ""}
          onClick={() => setLanguage("es")}
        >
          <span aria-hidden="true">🇪🇸</span>
        </button>
      </div>
      {!isAppInstalled ? (
        <Button
          size="sm"
          variant="outline"
          onClick={promptInstallApp}
          disabled={!installPromptEvent}
        >
          <Download size={14} aria-hidden="true" />
          Install app
        </Button>
      ) : null}
      <Button
        size="sm"
        variant="outline"
        onClick={() => setShowExtensionInstall(true)}
      >
        <ExternalLink size={14} aria-hidden="true" />
        Extension
      </Button>
    </div>
  );
}
