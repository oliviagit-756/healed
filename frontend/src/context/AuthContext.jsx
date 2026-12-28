import {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Verify an existing login session when React starts
    useEffect(() => {

        const verifySession = async () => {

            const token = localStorage.getItem("access_token");

            if (!token) {
                setLoading(false);
                return;
            }

            try {

                const response = await api.get("/auth/me");

                setUser(response.data);

            } catch (error) {

                localStorage.removeItem("access_token");
                setUser(null);

            } finally {

                setLoading(false);

            }
        };

        verifySession();

    }, []);

    // Login
    const login = async (email, password) => {

        const response = await api.post("/auth/login", {
            email,
            password
        });

        const { access_token, user } = response.data;

        localStorage.setItem("access_token", access_token);

        setUser(user);

        return user;
    };

    // Register a new patient
    const register = async (formData) => {

        const response = await api.post(
            "/auth/register",
            formData
        );

        return response.data;
    };

    // Logout
    const logout = () => {

        localStorage.removeItem("access_token");

        setUser(null);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                login,
                register,
                logout
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {

    return useContext(AuthContext);
}