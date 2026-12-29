import { useEffect, useState } from "react";
import { AuthContext } from "./auth.js";
import api, { errorMessage } from "../utils/api.js";
import toast from "react-hot-toast";

// The session lives in an httpOnly cookie; JavaScript never sees the token.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/auth/me")
      .then(({ data }) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));

    const id = api.interceptors.response.use(undefined, (error) => {
      if (error.response?.status === 401) setUser(null);
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(id);
  }, []);

  const logout = async () => {
    try {
      await api.post("/auth/logout");
      setUser(null);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, logout }}>{children}</AuthContext.Provider>
  );
}
