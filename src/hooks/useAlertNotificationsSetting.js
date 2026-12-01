import { useState, useEffect } from "react";

const STORAGE_KEY = "vts_alert_notifications_enabled";

export function getAlertsEnabled() {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === null ? true : val !== "false";
  } catch (e) {
    return true;
  }
}

export function setAlertsEnabledState(enabled) {
  try {
    localStorage.setItem(STORAGE_KEY, String(enabled));
    window.dispatchEvent(
      new CustomEvent("vts:alerts_enabled_change", { detail: { enabled: Boolean(enabled) } })
    );
  } catch (e) {
    // ignore
  }
}

export default function useAlertNotificationsSetting() {
  const [alertsEnabled, setAlertsEnabled] = useState(getAlertsEnabled);

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        setAlertsEnabled(e.newValue !== "false");
      }
    };

    const handleCustom = (e) => {
      if (e.detail && typeof e.detail.enabled === "boolean") {
        setAlertsEnabled(e.detail.enabled);
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("vts:alerts_enabled_change", handleCustom);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("vts:alerts_enabled_change", handleCustom);
    };
  }, []);

  const toggleAlertsEnabled = () => {
    const next = !alertsEnabled;
    setAlertsEnabled(next);
    setAlertsEnabledState(next);
    return next;
  };

  return {
    alertsEnabled,
    setAlertsEnabled: setAlertsEnabledState,
    toggleAlertsEnabled,
  };
}
