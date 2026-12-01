import { useState, useEffect, useCallback } from "react";
import {
  loadGoogleMapsApi,
  getStoredGoogleMapsKey,
  setStoredGoogleMapsKey,
} from "../services/googleMapsLoader";

const isGoogleMapsReady = () => {
  return Boolean(window.google?.maps?.Map && window.google?.maps?.MapTypeControlStyle);
};

export default function useGoogleMaps() {
  const [apiKey, setApiKey] = useState(() => getStoredGoogleMapsKey());
  const [isLoaded, setIsLoaded] = useState(() => isGoogleMapsReady());
  const [loadError, setLoadError] = useState(null);

  const updateApiKey = useCallback((newKey) => {
    const trimmed = (newKey || "").trim();
    setStoredGoogleMapsKey(trimmed);
    setApiKey(trimmed);
    setIsLoaded(false);
    setLoadError(null);

    // Sync to backend server so key persists across sessions and server restarts
    if (trimmed) {
      fetch("/api/vts/maps/set-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: trimmed }),
      }).catch(() => {});
    }
  }, []);

  // On mount: if no local key, attempt to fetch configured key from server
  useEffect(() => {
    if (apiKey || isGoogleMapsReady()) return;

    fetch("/api/vts/maps/config")
      .then((res) => res.json())
      .then((data) => {
        if (data?.googleMapsApiKey) {
          updateApiKey(data.googleMapsApiKey);
        }
      })
      .catch(() => {});
  }, [apiKey, updateApiKey]);

  useEffect(() => {
    if (isGoogleMapsReady()) {
      setIsLoaded(true);
      return;
    }

    const key = apiKey || getStoredGoogleMapsKey();
    if (!key) {
      setIsLoaded(false);
      setLoadError("KEY_MISSING");
      return;
    }

    let isMounted = true;
    loadGoogleMapsApi(key)
      .then(() => {
        if (isMounted) {
          setIsLoaded(true);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setIsLoaded(false);
          setLoadError(err?.message || "FAILED_TO_LOAD");
        }
      });

    return () => {
      isMounted = false;
    };
  }, [apiKey]);

  return {
    isLoaded,
    loadError,
    apiKey,
    updateApiKey,
    isKeyMissing: !apiKey || loadError === "KEY_MISSING",
  };
}
