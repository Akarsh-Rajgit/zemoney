import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useSnackbar } from "notistack";
import { authAPI } from "@/services/api";
import { loginStart, loginSuccess, loginFailure, logout as logoutAction } from "@/store";

export function useAuth() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { user, isAuthenticated, loading, error } = useSelector((s) => s.auth);

  const login = async (email, password) => {
    dispatch(loginStart());
    try {
      const { data } = await authAPI.login({ email, password });
      dispatch(loginSuccess(data));
      navigate("/dashboard");
    } catch (err) {
      const msg = err.response?.data?.error || "Login failed";
      dispatch(loginFailure(msg));
      enqueueSnackbar(msg, { variant: "error" });
    }
  };

  const logout = async () => {
    try { await authAPI.logout(); } catch (_) {}
    dispatch(logoutAction());
    navigate("/login");
  };

  const hasPermission = (resource, action) => {
    if (!user) return false;
    if (user.role === "admin") return true;
    return (user.permissions?.[resource] || []).includes(action);
  };

  const hasRole = (...roles) => roles.includes(user?.role);

  return { user, isAuthenticated, loading, error, login, logout, hasPermission, hasRole };
}
