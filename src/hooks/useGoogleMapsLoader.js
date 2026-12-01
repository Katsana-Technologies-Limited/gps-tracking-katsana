import { useState, useEffect } from "react";

const SCRIPT_ID = "google-maps-api-script";

export const useGoogleMapsLoader = (apiKey) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    // If google maps is already loaded on window
    if (window.google && window.google.maps) {
      setIsLoaded(true);
      return;
    }

    if (!apiKey) {
      setIsLoaded(false);
      setLoadError("NO_KEY");
      return;
    }

    let existingScript = document.getElementById(SCRIPT_ID);

    if (existingScript) {
      // If script exists but key changed, remove and reload
      if (existingScript.getAttribute("data-key") !== apiKey) {
        existingScript.remove();
        existingScript = null;
      }
    }

    if (!existingScript) {
      const script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.setAttribute("data-key", apiKey);
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places,geometry,marker&loading=async`;
      script.async = true;
      script.defer = true;

      script.onload = () => {
        setIsLoaded(true);
        setLoadError(null);
      };

      script.onerror = (err) => {
        setIsLoaded(false);
        setLoadError("FAILED_TO_LOAD");
        console.error("Failed to load Google Maps JavaScript API script", err);
      };

      document.head.appendChild(script);
    } else {
      // Script already in DOM, check status
      const interval = setInterval(() => {
        if (window.google && window.google.maps) {
          setIsLoaded(true);
          setLoadError(null);
          clearInterval(interval);
        }
      }, 100);
      return () => clearInterval(interval);
    }
  }, [apiKey]);

  return { isLoaded, loadError };
};

export default useGoogleMapsLoader;
