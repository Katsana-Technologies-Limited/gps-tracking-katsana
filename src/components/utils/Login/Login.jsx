import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useVtsAuth } from "../../../services/authService";
import FooterLogin from "./FooterLogin";

const Login = () => {
  const { login, checkVtsAuth } = useVtsAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: { username: "", password: "", remember: false },
  });

  useEffect(() => {
    try {
      const reason = window.sessionStorage.getItem("vts_logout_reason");
      if (reason === "idle_timeout") {
        window.sessionStorage.removeItem("vts_logout_reason");
        toast.info("You were logged out due to 30 minutes of inactivity.");
      }
    } catch {
      // Ignore storage errors
    }

    let cancelled = false;
    (async () => {
      const isAuthenticated = await checkVtsAuth();
      if (!cancelled && isAuthenticated) {
        try {
          window.localStorage.setItem("vts_last_activity_at", String(Date.now()));
        } catch {}
        queryClient.setQueryData(["verifyAuthVts"], { status: "authenticated" });
        const searchParams = new URLSearchParams(window.location.search);
        const redirectUrl = searchParams.get("redirect") || "/dashboard";
        navigate(redirectUrl, { replace: true });
      }
    })();
    return () => {
      cancelled = true;
    };
    // Run once on Login mount only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      const payload = {
        username: data.username,
        mobile: data.username,
        password: data.password,
        remember: data.remember,
      };
      const res = await login(payload);
      if (res && res.loginStatus) {
        const { id, username, company } = res.vtsInfo || {};
        const vtsAuth = { id, username, company };
        try {
          window.localStorage.setItem("vts_auth", JSON.stringify(vtsAuth));
          window.localStorage.setItem("vts_last_activity_at", String(Date.now()));
          window.sessionStorage.removeItem("vts_logout_reason");
        } catch (error) {
          console.log(error);
        }
        // Prime verifyAuthVts cache immediately so ProtectedRoute never sees a stale pre-login 401
        queryClient.setQueryData(["verifyAuthVts"], {
          status: "authenticated",
          user: res.vtsInfo || vtsAuth,
        });
        toast.success("Login successful!");
        const searchParams = new URLSearchParams(window.location.search);
        const redirectUrl = searchParams.get("redirect") || "/dashboard";
        navigate(redirectUrl, { replace: true });
      } else {
        toast.error(res?.error || "Auth error");
      }
    } catch (error) {
      // Check if the auth session was actually established despite any network error
      try {
        const isAuthed = await checkVtsAuth();
        if (isAuthed) {
          queryClient.setQueryData(["verifyAuthVts"], { status: "authenticated" });
          toast.success("Login successful!");
          const searchParams = new URLSearchParams(window.location.search);
          const redirectUrl = searchParams.get("redirect") || "/dashboard";
          navigate(redirectUrl, { replace: true });
          return;
        }
      } catch (authErr) {
        // Fall through to display error
      }

      const backendMsg =
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        error?.response?.data?.msg;
      toast.error(
        backendMsg || error?.message || "Login failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen lg:h-screen bg-[#f6f9fc] overflow-x-hidden overflow-y-auto lg:overflow-hidden font-sans">
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute -right-6 -top-67 translate-x-10 w-219 h-145 rounded-full bg-orange-400/90 blur-xl"></div>
        <div className="absolute right-5 -top-77.5 w-201.5 h-146 rounded-full bg-white blur-xl"></div>
      </div>
      <div className="relative z-10 h-full max-w-[92%] mx-auto flex flex-col">
        <div className="flex flex-1 items-center 2xl:mt-10">
          <div className="flex w-full flex-col lg:flex-row items-center gap-16">
            <div className="w-full lg:w-1/2 flex justify-center">
              <img
                src="/login/login-hero.png"
                alt="Tracking visual"
                className="max-w-lg w-full object-contain"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                style={{ userSelect: "none" }}
              />
            </div>
            <div className="w-full lg:w-1/2 max-w-md">
              <img
                src="/logo.png"
                alt="Katsana"
                className="w-64 mb-6 mx-auto"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                style={{ userSelect: "none" }}
              />
              <form onSubmit={handleSubmit(onSubmit)}>
                <div className="space-y-4">
                  <input
                    type="text"
                    placeholder="username or mobile"
                    {...register("username", {
                      required: "username or mobile is required",
                    })}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-300 bg-white focus:outline-none focus:ring focus:ring-orange-400"
                  />
                  {errors.username && (
                    <div className="text-red-500 text-xs mt-1">
                      {errors.username.message}
                    </div>
                  )}
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Password"
                      {...register("password", {
                        required: "Password is required",
                      })}
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-300 bg-white focus:outline-none focus:ring focus:ring-orange-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute cursor-pointer right-3 top-1/2 -translate-y-1/2 text-gray-500"
                    >
                      {showPassword ? "🙈" : "👁️"}
                    </button>
                  </div>
                  {errors.password && (
                    <div className="text-red-500 text-xs mt-1">
                      {errors.password.message}
                    </div>
                  )}
                  <div className="flex items-center justify-center gap-3 text-sm text-gray-600">
                    <label className="relative inline-flex items-center justify-center cursor-pointer">
                      <input
                        type="checkbox"
                        {...register("remember")}
                        className="sr-only peer"
                      />
                      <div className="w-8.5 h-4.5 bg-gray-300 rounded-full transition-colors duration-300 peer-checked:bg-orange-500 peer-focus:ring-1 peer-focus:ring-orange-300" />
                      <span className="absolute left-0.5 top-1/2 w-3.5 h-3.5 bg-white rounded-full shadow-sm transform -translate-y-1/2 transition-transform duration-300 peer-checked:translate-x-4" />
                    </label>
                    Keep me logged in
                  </div>
                  <button
                    disabled={loading}
                    className="w-full py-2.5 cursor-pointer rounded-xl text-white font-semibold bg-linear-to-r from-orange-400 to-orange-500 hover:from-orange-500 hover:to-orange-400 transition disabled:opacity-60"
                  >
                    {loading ? "Signing in..." : "Login"}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/login-guest")}
                    className="w-full py-2.5 rounded-xl font-semibold bg-white text-gray-700 border-2 border-orange-500 hover:bg-linear-to-r hover:from-orange-400 hover:to-orange-500 hover:text-white transition cursor-pointer"
                  >
                    Login as Guest
                  </button>
                  <div className="text-center text-sm text-gray-600">
                    Forget Password?
                    <Link
                      to="/forgot-password"
                      className="ml-1 text-orange-500 font-medium hover:underline"
                    >
                      Reset
                    </Link>
                  </div>
                </div>
              </form>
              <div className="mt-3 flex justify-center gap-4">
                <div className="bg-white p-2 rounded-md">
                  <img src="/icons/google-play.svg" className="h-9" />
                </div>
                <div className="bg-white p-2 rounded-md">
                  <img src="/icons/app-store.svg" className="h-9" />
                </div>
              </div>
              <div className="mt-3 text-center">
                <p className="text-sm text-gray-600 font-semibold">
                  Call for any assistance
                </p>
                <div className="flex justify-center items-center gap-2">
                  <img src="/icons/loginSupport.svg" className="h-7" />
                  <span className="text-gray-800 font-bold">09600000000</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <FooterLogin />
      </div>
    </div>
  );
};

export default Login;
