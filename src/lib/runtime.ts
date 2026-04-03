/**
 * Describes where Noir Guard is currently running.
 * This helps the app adapt behavior for browsers, installed PWAs, and native wrappers.
 */
export type AppRuntime = {
  /**
   * True when the page is running inside a Tauri desktop shell.
   */
  isTauri: boolean;
  /**
   * True when the page is running inside a Capacitor native shell.
   */
  isCapacitor: boolean;
  /**
   * True when the browser reports standalone/fullscreen PWA display mode.
   */
  isStandalonePwa: boolean;
  /**
   * True when the app is running inside any native wrapper.
   */
  isNativeShell: boolean;
  /**
   * A short label that can be shown to the user.
   */
  label: 'web' | 'pwa' | 'tauri' | 'capacitor';
};

type WindowWithRuntimeMarkers = Window & {
  __TAURI__?: unknown;
  __TAURI_INTERNALS__?: unknown;
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
};

type NavigatorWithStandalone = Navigator & {
  standalone?: boolean;
};

/**
 * Detects the current app container without requiring native packages at build time.
 * The checks only rely on globals that Tauri, Capacitor, and installed PWAs expose.
 */
export const detectAppRuntime = (): AppRuntime => {
  if (typeof window === 'undefined') {
    return {
      isTauri: false,
      isCapacitor: false,
      isStandalonePwa: false,
      isNativeShell: false,
      label: 'web'
    };
  }

  const runtimeWindow = window as WindowWithRuntimeMarkers;
  const runtimeNavigator = navigator as NavigatorWithStandalone;
  const isTauri = Boolean(runtimeWindow.__TAURI__ || runtimeWindow.__TAURI_INTERNALS__);
  const capacitorPlatform = runtimeWindow.Capacitor?.getPlatform?.();
  const isCapacitor = Boolean(
    runtimeWindow.Capacitor?.isNativePlatform?.() ||
    (capacitorPlatform && capacitorPlatform !== 'web')
  );
  const isStandalonePwa = Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    runtimeNavigator.standalone
  );
  const isNativeShell = isTauri || isCapacitor;

  return {
    isTauri,
    isCapacitor,
    isStandalonePwa,
    isNativeShell,
    label: isTauri ? 'tauri' : isCapacitor ? 'capacitor' : isStandalonePwa ? 'pwa' : 'web'
  };
};
