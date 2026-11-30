import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
} from "react";
import api from "../lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("medicare_user")) || null;
        } catch {
            return null;
        }
    });

    const [loading, setLoading] = useState(true);

    const saveSession = useCallback((data) => {
        if (!data?.token || !data?.user) {
            throw new Error("Invalid authentication response from server.");
        }

        localStorage.setItem("medicare_token", data.token);
        localStorage.setItem("medicare_user", JSON.stringify(data.user));
        setUser(data.user);

        return data.user;
    }, []);

    const logout = useCallback(() => {
        localStorage.removeItem("medicare_token");
        localStorage.removeItem("medicare_user");
        setUser(null);
    }, []);

    useEffect(() => {
        const verifySession = async () => {
            const token = localStorage.getItem("medicare_token");

            if (!token) {
                setLoading(false);
                return;
            }

            try {
                const response = await api.get("/auth/me");
                const currentUser =
                    response.data.user || response.data.data || response.data;

                if (!currentUser || !(currentUser.id || currentUser._id)) {
                    throw new Error("Invalid user session.");
                }

                localStorage.setItem("medicare_user", JSON.stringify(currentUser));
                setUser(currentUser);
            } catch {
                logout();
            } finally {
                setLoading(false);
            }
        };

        verifySession();
    }, [logout]);

    const login = async (credentials) => {
        const response = await api.post("/auth/login", credentials);
        return saveSession(response.data);
    };

    const register = async (userData) => {
        const response = await api.post("/auth/register", userData);
        return saveSession(response.data);
    };

    const value = {
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used inside AuthProvider");
    }

    return context;
}