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
      staleTime: 60000,
    }
  );

  if (isLoading) return <LoadingSpinner />;
  if (error || !data) {
    const currentPath = location.pathname + location.search;
    const redirectParam = currentPath && currentPath !== "/" ? `?redirect=${encodeURIComponent(currentPath)}` : "";
    return <Navigate to={`/${redirectParam}`} replace />;
  }
  return children;
};

export default ProtectedRoute;
