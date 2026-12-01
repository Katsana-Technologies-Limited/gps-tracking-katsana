let loaderPromise = null;
let activeApiKey = null;

/**
 * Retrieve the Google Maps API key from:
 * 1. Environment variable (VITE_GOOGLE_MAPS_API_KEY)
 * 2. Local storage override (user pasted / configured)
 * 3. Empty string if not yet provided
 */
export const getStoredGoogleMapsKey = () => {
  const envKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "").trim();
  const localKey = (localStorage.getItem("katsana_google_maps_key") || "").trim();
  return localKey || envKey || "";
};

export const setStoredGoogleMapsKey = (key) => {
  if (key && typeof key === "string" && key.trim()) {
    localStorage.setItem("katsana_google_maps_key", key.trim());
  } else {
    localStorage.removeItem("katsana_google_maps_key");
  }
  loaderPromise = null;
  activeApiKey = null;
};

/**
 * Initialize and load Google Maps JavaScript API dynamically with callback
 */
export const loadGoogleMapsApi = async (keyOverride) => {
  const key = (keyOverride || getStoredGoogleMapsKey()).trim();

  if (!key) {
    return Promise.reject(new Error("GOOGLE_MAPS_KEY_MISSING"));
  }

  if (window.google?.maps?.Map && window.google?.maps?.MapTypeControlStyle) {
    return window.google.maps;
  }

  if (loaderPromise && activeApiKey === key) {
    return loaderPromise;
  }

  activeApiKey = key;
  loaderPromise = new Promise((resolve, reject) => {
    const SCRIPT_ID = "google-maps-js-api";
    let script = document.getElementById(SCRIPT_ID);

    if (script && script.getAttribute("data-key") !== key) {
      script.remove();
      script = null;
    }

    const callbackName = "__onGoogleMapsScriptLoaded";
    window[callbackName] = () => {
      if (window.google && window.google.maps) {
        resolve(window.google.maps);
      }
    };

    if (!script) {
      script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.setAttribute("data-key", key);
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&libraries=places,geometry,marker&callback=${callbackName}`;
      script.async = true;
      script.defer = true;

      script.onerror = (err) => {
        loaderPromise = null;
        reject(err || new Error("Failed to load Google Maps JavaScript API"));
      };

      document.head.appendChild(script);
    } else {
      if (window.google?.maps?.Map && window.google?.maps?.MapTypeControlStyle) {
        return resolve(window.google.maps);
      }
      const interval = setInterval(() => {
        if (window.google?.maps?.Map && window.google?.maps?.MapTypeControlStyle) {
          clearInterval(interval);
          resolve(window.google.maps);
        }
      }, 50);
      setTimeout(() => {
        clearInterval(interval);
        if (window.google?.maps?.Map) {
          resolve(window.google.maps);
        } else {
          reject(new Error("Timeout waiting for Google Maps API"));
        }
      }, 15000);
    }
  });

  return loaderPromise;
};
