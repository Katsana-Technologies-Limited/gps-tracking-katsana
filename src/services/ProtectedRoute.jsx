import { useEffect, useRef } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import useDataQuery from "../hooks/useDataQuery";
import { useAxios } from "../hooks/useAxios";
import LoadingSpinner from "../components/utils/LoadingSpinner";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const ACTIVITY_WRITE_THROTTLE_MS = 5 * 1000;
const SERVER_PING_THROTTLE_MS = 2 * 60 * 1000;
const CHECK_INTERVAL_MS = 15 * 1000;
const ACTIVITY_STORAGE_KEY = "vts_last_activity_at";
const LOGOUT_EVENT_KEY = "vts_logout_event";

const ProtectedRoute = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const axiosUrl = useAxios();
  const loggingOutRef = useRef(false);

  const { data, isLoading, isFetching, error } = useDataQuery(
    ["verifyAuthVts"],
    "/api/vts/verify-auth",
    true,
    {
      retry: 1,
      staleTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    }
  );

  const isExplicitUnauthorized = !isFetching && error?.response?.status === 401;
  const isAuthenticated = Boolean(data) && !isExplicitUnauthorized;

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    loggingOutRef.current = false;
    let lastLocalWrite = 0;
    let lastServerPing = Date.now();

    const readLastActivity = () => {
      try {
        const raw = window.localStorage.getItem(ACTIVITY_STORAGE_KEY);
        const parsed = Number(raw);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
      } catch {
        return 0;
      }
    };

    const writeLastActivity = (ts) => {
      try {
        window.localStorage.setItem(ACTIVITY_STORAGE_KEY, String(ts));
      } catch {
        // Ignore storage errors
      }
    };

    const performIdleLogout = async (reason = "idle_timeout", broadcast = true) => {
      if (loggingOutRef.current) return;
      loggingOutRef.current = true;
      try {
        await axiosUrl.post("/api/vts/auth/logout");
      } catch {
        // Session may already be expired on server
      }
      queryClient.clear();
      try {
        window.localStorage.removeItem("vts_auth");
        window.localStorage.removeItem(ACTIVITY_STORAGE_KEY);
        if (broadcast) {
          window.localStorage.setItem(LOGOUT_EVENT_KEY, String(Date.now()));
        }
        if (reason) {
          window.sessionStorage.setItem("vts_logout_reason", reason);
        }
      } catch {
        // Ignore storage errors
      }
      navigate("/", { replace: true });
    };

    // Initialize activity timestamp on first mount or immediately logout if already expired
    const existingTs = readLastActivity();
    if (!existingTs) {
      writeLastActivity(Date.now());
    } else if (Date.now() - existingTs >= IDLE_TIMEOUT_MS) {
      performIdleLogout("idle_timeout", true);
      return undefined;
    }

    const handleUserActivity = () => {
      if (loggingOutRef.current) return;
      const now = Date.now();
      const stored = readLastActivity();
      if (stored && now - stored >= IDLE_TIMEOUT_MS) {
        performIdleLogout("idle_timeout", true);
        return;
      }
      if (now - lastLocalWrite >= ACTIVITY_WRITE_THROTTLE_MS) {
        lastLocalWrite = now;
        writeLastActivity(now);
      }
      if (now - lastServerPing >= SERVER_PING_THROTTLE_MS) {
        lastServerPing = now;
        axiosUrl.post("/api/vts/auth/activity").catch((err) => {
          if (err?.response?.status === 401) {
            performIdleLogout("idle_timeout", true);
          }
        });
      }
    };

    const checkIdle = () => {
      if (loggingOutRef.current) return;
      const lastAct = readLastActivity();
      if (lastAct && Date.now() - lastAct >= IDLE_TIMEOUT_MS) {
        performIdleLogout("idle_timeout", true);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        checkIdle();
      }
    };

    const handleStorage = (e) => {
      if (e.key === LOGOUT_EVENT_KEY && e.newValue) {
        performIdleLogout("", false);
      }
    };

    const activityEvents = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "click",
      "pointerdown",
    ];
    activityEvents.forEach((ev) =>
      window.addEventListener(ev, handleUserActivity, { passive: true })
    );
    window.addEventListener("focus", checkIdle);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("storage", handleStorage);

    const intervalId = window.setInterval(checkIdle, CHECK_INTERVAL_MS);

    return () => {
      activityEvents.forEach((ev) =>
        window.removeEventListener(ev, handleUserActivity)
      );
      window.removeEventListener("focus", checkIdle);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("storage", handleStorage);
      window.clearInterval(intervalId);
    };
  }, [isAuthenticated, axiosUrl, queryClient, navigate]);

  // Wait while verifying auth (including refetch after a stale pre-login 401)
  if ((isLoading || isFetching) && !data) return <LoadingSpinner />;

  // Only bounce to login on an explicit 401 (after fetch settles) or missing session data.
  // Transient network blips/timeouts must NOT unmount the active dashboard & map.
  if (isExplicitUnauthorized || (!data && error) || (!isLoading && !isFetching && !data)) {
    const currentPath = location.pathname + location.search;
    const redirectParam = currentPath && currentPath !== "/" ? `?redirect=${encodeURIComponent(currentPath)}` : "";
    return <Navigate to={`/${redirectParam}`} replace />;
  }
  return children;
};

export default ProtectedRoute;
