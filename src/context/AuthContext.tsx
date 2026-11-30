import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { AuthState, Customer, AreaOfficer, Admin } from "../types";

interface AuthContextType {
  token: string | null;
  user: ((Customer | AreaOfficer | Admin) & { role: "customer" | "officer" | "admin" }) | null;
  loading: boolean;
  login: (role: "customer" | "officer" | "admin", credentials: any) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  apiFetch: (url: string, options?: RequestInit) => Promise<any>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Clear any legacy localStorage tokens from old versions to ensure strict tab isolation
  try {
    localStorage.removeItem("grain_token");
    localStorage.removeItem("grain_user");
  } catch (e) {}

  const [state, setState] = useState<AuthState>(() => {
    const token = sessionStorage.getItem("auth_token");
    const userStr = sessionStorage.getItem("auth_user");
    let user = null;
    if (token && userStr) {
      try {
        user = JSON.parse(userStr);
      } catch (e) {
        user = null;
      }
    }
    return {
      token,
      user,
      loading: !!token, // if token exists, verify/rehydrate profile
    };
  });

  // Rehydrate profile on mount if token is present
  useEffect(() => {
    const fetchProfile = async () => {
      const storedToken = sessionStorage.getItem("auth_token");
      const storedUser = sessionStorage.getItem("auth_user");

      if (storedToken && storedUser) {
        let parsedUser: any = null;
        try {
          parsedUser = JSON.parse(storedUser);
        } catch (e) {
          parsedUser = null;
        }

        if (parsedUser && parsedUser.role) {
          try {
            const endpoint = `/api/${parsedUser.role}/profile`;
            const res = await fetch(endpoint, {
              headers: {
                Authorization: `Bearer ${storedToken}`,
              },
            });

            const contentType = res.headers.get("content-type");
            if (res.ok && contentType && contentType.includes("application/json")) {
              const freshUser = await res.json();
              const fullUser = { ...freshUser, role: parsedUser.role };
              sessionStorage.setItem("auth_user", JSON.stringify(fullUser));
              sessionStorage.setItem("auth_role", fullUser.role);
              sessionStorage.setItem("auth_user_id", fullUser.id || "");
              setState({
                token: storedToken,
                user: fullUser,
                loading: false,
              });
              return;
            } else if (res.status === 401 || res.status === 403 || res.status === 404) {
              // Token explicitly rejected by server or customer deleted
              sessionStorage.removeItem("auth_token");
              sessionStorage.removeItem("auth_user");
              sessionStorage.removeItem("auth_role");
              sessionStorage.removeItem("auth_user_id");
              setState({ token: null, user: null, loading: false });
              return;
            } else {
              // Fallback to cached session if endpoint unreachable or transient HTML error
              setState({
                token: storedToken,
                user: parsedUser,
                loading: false,
              });
              return;
            }
          } catch (e) {
            console.warn("Server profile check offline, using local session state", e);
            setState({
              token: storedToken,
              user: parsedUser,
              loading: false,
            });
            return;
          }
        }
      }

      // Clean up if no valid token/user found
      sessionStorage.removeItem("auth_token");
      sessionStorage.removeItem("auth_user");
      sessionStorage.removeItem("auth_role");
      sessionStorage.removeItem("auth_user_id");
      setState({ token: null, user: null, loading: false });
    };

    fetchProfile();
  }, []);

  const login = async (role: "customer" | "officer" | "admin", credentials: any) => {
    try {
      const endpoint = `/api/auth/${role}/login`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(credentials),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || "Login failed" };
      }

      const fullUser = { ...data.user, role };
      sessionStorage.setItem("auth_token", data.token);
      sessionStorage.setItem("auth_user", JSON.stringify(fullUser));
      sessionStorage.setItem("auth_role", role);
      sessionStorage.setItem("auth_user_id", fullUser.id || "");

      setState({
        token: data.token,
        user: fullUser,
        loading: false,
      });

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message || "Network error. Please try again." };
    }
  };

  const logout = () => {
    // Clear only this tab's sessionStorage - other browser tabs remain completely untouched!
    sessionStorage.removeItem("auth_token");
    sessionStorage.removeItem("auth_user");
    sessionStorage.removeItem("auth_role");
    sessionStorage.removeItem("auth_user_id");
    setState({ token: null, user: null, loading: false });
    
    // Call server logout (fire and forget)
    fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  };

  const apiFetch = async (url: string, options: RequestInit = {}) => {
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    } as any;

    if (state.token) {
      headers["Authorization"] = `Bearer ${state.token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      // Auto-logout on token expiration
      logout();
      throw new Error("Session expired. Please login again.");
    }

    const text = await response.text();
    let data: any = {};
    try {
      data = JSON.parse(text);
    } catch (e) {
      if (!response.ok) {
        throw new Error(`Server error (${response.status})`);
      }
      return text;
    }

    if (!response.ok) {
      throw new Error(data.error || "Request failed");
    }

    return data;
  };

  return (
    <AuthContext.Provider value={{ ...state, login, logout, apiFetch }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
