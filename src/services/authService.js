import { useAxios } from "../hooks/useAxios";

export const useVtsAuth = () => {
  const axiosUrl = useAxios();

  const checkVtsAuth = async () => {
    try {
      const res = await axiosUrl.get("/api/vts/verify-auth", {
        withCredentials: true,
      });
      return res.status === 200 && res.data?.status === "authenticated";
    } catch {
      return false;
    }
  };

  const login = async (data) => {
    try {
      const res = await axiosUrl.post("/api/vts/auth/login", data);
      return res.data;
    } catch (err) {
      // If network error/timeout occurs, check if the session cookie was already set
      if (!err.response) {
        try {
          const isAuthed = await checkVtsAuth();
          if (isAuthed) {
            return { loginStatus: true };
          }
        } catch {
          // Continue to retry
        }

        // Retry once on transient network glitch
        try {
          const retryRes = await axiosUrl.post("/api/vts/auth/login", data);
          return retryRes.data;
        } catch (retryErr) {
          throw retryErr;
        }
      }
      throw err;
    }
  };

  return { login, checkVtsAuth };
};
