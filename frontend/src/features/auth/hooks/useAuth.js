import { useCallback } from "react";
import { useDispatch } from "react-redux";
import { register, login, getMe, logout as logoutApi } from "../services/auth.api";
import { setError, setLoading, setUser } from "../slice/auth.slice";

export const useAuth = () => {
  const dispatch = useDispatch();

  async function handleRegister({ email, username, password }) {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));
      const data = await register({ email, username, password });

      // The backend registers WITHOUT setting a session cookie (verified:false)
      // — the user must confirm their email first. Do NOT call setUser here:
      // treating the 201 as a login lands the user on DashBoard with no cookie,
      // and the next authed request 401s them straight back out.
      return { success: true, verified: data.verified !== false, verificationEmailSent: data.verificationEmailSent, user: data.user ?? null };
    } catch (error) {
      dispatch(
        setError(error.response?.data?.errors?.[0]?.msg || error.response?.data?.message || "Could not create your account. Please try again."),
      );
      return { success: false, verified: false, user: null };
    } finally {
      dispatch(setLoading(false));
    }
  }

  async function handleLogin({ email, password }) {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));
      const data = await login({ email, password });
      dispatch(setUser(data.user));
      return true;
    } catch (error) {
      dispatch(setError(error.response?.data?.errors?.[0]?.msg || error.response?.data?.message || "Could not sign in. Please try again."));
      return false;
    } finally {
      dispatch(setLoading(false));
    }
  }

  // Memoized: App.jsx depends on it for its getMe-on-mount effect —
  // useCallback keeps the identity stable so the effect doesn't re-run
  // on every render.
  const handleGetMe = useCallback(async () => {
    try {
      dispatch(setLoading(true));
      const data = await getMe()
      dispatch(setUser(data.user));
    } catch {
      dispatch(setUser(null));
    } finally {
      dispatch(setLoading(false));
    }
  }, [dispatch]);

  async function handleLogout() {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));
      await logoutApi();
      dispatch(setUser(null));
      return true;
    } catch (error) {
      dispatch(setError(error.response?.data?.message || "Could not sign out. Please try again."));
      return false;
    } finally {
      dispatch(setLoading(false));
    }
  }

  return {
    handleRegister,
    handleLogin,
    handleGetMe,
    handleLogout,
  };
};
