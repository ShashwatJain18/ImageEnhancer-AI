import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export interface HistoryItem {
  id: string;
  originalUri: string;
  enhancedBase64: string;
  originalWidth: number;
  originalHeight: number;
  enhancedWidth: number;
  enhancedHeight: number;
  processingTime: number;
  scale: number;
  createdAt: string;
}

export interface EnhancementResult {
  originalUri: string;
  enhancedBase64: string;
  originalWidth: number;
  originalHeight: number;
  enhancedWidth: number;
  enhancedHeight: number;
  processingTime: number;
  scale: number;
  /** CSS filter string applied to the AFTER image in demo mode on native */
  demoNativeFilter?: string;
}

interface EnhancerContextValue {
  serverUrl: string;
  setServerUrl: (url: string) => Promise<void>;
  scale: 2 | 4;
  setScale: (s: 2 | 4) => Promise<void>;
  restoreFaces: boolean;
  setRestoreFaces: (v: boolean) => Promise<void>;
  demoMode: boolean;
  setDemoMode: (v: boolean) => Promise<void>;
  history: HistoryItem[];
  addToHistory: (item: HistoryItem) => void;
  clearHistory: () => void;
  currentResult: EnhancementResult | null;
  setCurrentResult: (r: EnhancementResult | null) => void;
}

const EnhancerContext = createContext<EnhancerContextValue | null>(null);

const KEYS = {
  serverUrl: "@enhancer/serverUrl",
  scale: "@enhancer/scale",
  restoreFaces: "@enhancer/restoreFaces",
  demoMode: "@enhancer/demoMode",
  history: "@enhancer/history",
};

export function EnhancerProvider({ children }: { children: React.ReactNode }) {
  const [serverUrl, _setServerUrl] = useState("");
  const [scale, _setScale] = useState<2 | 4>(4);
  const [restoreFaces, _setRestoreFaces] = useState(true);
  const [demoMode, _setDemoMode] = useState(false);
  const [history, _setHistory] = useState<HistoryItem[]>([]);
  const [currentResult, setCurrentResult] = useState<EnhancementResult | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const [url, sc, rf, dm, hist] = await Promise.all([
          AsyncStorage.getItem(KEYS.serverUrl),
          AsyncStorage.getItem(KEYS.scale),
          AsyncStorage.getItem(KEYS.restoreFaces),
          AsyncStorage.getItem(KEYS.demoMode),
          AsyncStorage.getItem(KEYS.history),
        ]);
        if (url) _setServerUrl(url);
        if (sc) _setScale(Number(sc) as 2 | 4);
        if (rf !== null) _setRestoreFaces(rf === "true");
        if (dm !== null) _setDemoMode(dm === "true");
        if (hist) _setHistory(JSON.parse(hist) as HistoryItem[]);
      } catch {}
      loaded.current = true;
    })();
  }, []);

  const setServerUrl = useCallback(async (url: string) => {
    _setServerUrl(url);
    await AsyncStorage.setItem(KEYS.serverUrl, url);
  }, []);

  const setScale = useCallback(async (s: 2 | 4) => {
    _setScale(s);
    await AsyncStorage.setItem(KEYS.scale, String(s));
  }, []);

  const setRestoreFaces = useCallback(async (v: boolean) => {
    _setRestoreFaces(v);
    await AsyncStorage.setItem(KEYS.restoreFaces, String(v));
  }, []);

  const setDemoMode = useCallback(async (v: boolean) => {
    _setDemoMode(v);
    await AsyncStorage.setItem(KEYS.demoMode, String(v));
  }, []);

  const addToHistory = useCallback((item: HistoryItem) => {
    _setHistory((prev) => {
      const next = [item, ...prev].slice(0, 20);
      AsyncStorage.setItem(KEYS.history, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    _setHistory([]);
    AsyncStorage.removeItem(KEYS.history).catch(() => {});
  }, []);

  return (
    <EnhancerContext.Provider
      value={{
        serverUrl,
        setServerUrl,
        scale,
        setScale,
        restoreFaces,
        setRestoreFaces,
        demoMode,
        setDemoMode,
        history,
        addToHistory,
        clearHistory,
        currentResult,
        setCurrentResult,
      }}
    >
      {children}
    </EnhancerContext.Provider>
  );
}

export function useEnhancer() {
  const ctx = useContext(EnhancerContext);
  if (!ctx) throw new Error("useEnhancer must be inside EnhancerProvider");
  return ctx;
}
