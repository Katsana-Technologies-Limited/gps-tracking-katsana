import { Navigate, useLocation } from "react-router-dom";
import useDataQuery from "../hooks/useDataQuery";
import LoadingSpinner from "../components/utils/LoadingSpinner";

const ProtectedRoute = ({ children }) => {
  const location = useLocation();
  const { data, isLoading, error } = useDataQuery(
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

  if (isLoading && !data) return <LoadingSpinner />;

  // Only bounce to login on an explicit 401 or when initial auth verification has no session data.
  // Transient network blips/timeouts must NOT unmount the active dashboard & map.
  const isExplicitUnauthorized = error?.response?.status === 401;
  if (isExplicitUnauthorized || (!data && error) || (!isLoading && !data)) {
    const currentPath = location.pathname + location.search;
    const redirectParam = currentPath && currentPath !== "/" ? `?redirect=${encodeURIComponent(currentPath)}` : "";
    return <Navigate to={`/${redirectParam}`} replace />;
  }
  return children;
};

export default ProtectedRoute;
