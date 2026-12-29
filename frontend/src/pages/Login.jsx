
import { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

import loginImage from "../assets/login.jpg";
import "./Login.css";

function Login() {
    const navigate = useNavigate();
    const location = useLocation();
    const { login } = useAuth();

    const [email, setEmail] = useState(
        location.state?.email || ""
    );

    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [message, setMessage] = useState(
        location.state?.registrationSuccess
            ? "Account created successfully! Please log in."
            : ""
    );

    const [messageType, setMessageType] = useState(
        location.state?.registrationSuccess ? "success" : "error"
    );

    const handleLogin = async (event) => {
        event.preventDefault();

        if (submitting) return;

        setMessage("");
        setMessageType("error");

        if (!email.trim() || !password) {
            setMessage("Please enter your email and password.");
            return;
        }

        try {
            setSubmitting(true);

            const user = await login(email.trim(), password);

            if (user.role === "patient") {
                navigate("/patient/dashboard", { replace: true });
            } else if (user.role === "doctor") {
                navigate("/doctor/dashboard", { replace: true });
            } else if (user.role === "admin") {
                navigate("/admin/dashboard", { replace: true });
            } else {
                setMessage("Unrecognized account role.");
            }
        } catch (error) {
            const detail = error.response?.data?.detail;

            setMessage(
                typeof detail === "string"
                    ? detail
                    : "Unable to login. Please check your credentials."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="login-page">

            {/* LEFT BRANDING SECTION */}

            <section
                className="login-image-section"
                style={{
                    backgroundImage: `url(${loginImage})`
                }}
            >
                <div className="login-image-overlay">

                    <div className="login-brand">
                        <div className="login-brand-icon">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M2 12h5l3-8 4 16 3-8h5" />
                            </svg>
                        </div>

                        <span>healed.</span>
                    </div>

                    <div className="login-hero-content">

                        <h1>
                            Your health.
                            <br />
                            <span>Our priority.</span>
                        </h1>

                        <p>
                            Connect with doctors, manage appointments
                            and take control of your healthcare journey.
                        </p>

                        <ul className="login-feature-list">
                            <li>
                                <span>✓</span>
                                Easy appointment booking
                            </li>

                            <li>
                                <span>✓</span>
                                Personal health records
                            </li>

                            <li>
                                <span>✓</span>
                                AI-powered assistance
                            </li>
                        </ul>

                    </div>

                    <p className="login-image-footer">
                        Healthcare made simpler.
                    </p>

                </div>
            </section>

            {/* RIGHT LOGIN SECTION */}

            <section className="login-form-section">

                <div className="login-card">

                    <div className="login-heading">
                        

                        <h2>Welcome back!</h2>

                        <p>
                            Sign in to access your healthcare account.
                        </p>

                    </div>

                    <form onSubmit={handleLogin}>

                        {/* EMAIL */}

                        <div className="login-form-group">

                            <label htmlFor="email">
                                Email address
                            </label>

                            <div className="login-input-wrapper">

                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.7"
                                    aria-hidden="true"
                                >
                                    <rect
                                        x="3"
                                        y="5"
                                        width="18"
                                        height="14"
                                        rx="2"
                                    />
                                    <path d="m3 7 9 6 9-6" />
                                </svg>

                                <input
                                    type="email"
                                    id="email"
                                    placeholder="Enter your email"
                                    value={email}
                                    onChange={(event) =>
                                        setEmail(event.target.value)
                                    }
                                    autoComplete="email"
                                    disabled={submitting}
                                    required
                                />

                            </div>

                        </div>

                        {/* PASSWORD */}

                        <div className="login-form-group">

                            <label htmlFor="password">
                                Password
                            </label>

                            <div className="login-input-wrapper">

                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.7"
                                    aria-hidden="true"
                                >
                                    <rect
                                        x="5"
                                        y="10"
                                        width="14"
                                        height="11"
                                        rx="2"
                                    />
                                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                                </svg>

                                <input
                                    type={showPassword ? "text" : "password"}
                                    id="password"
                                    placeholder="Enter your password"
                                    value={password}
                                    onChange={(event) =>
                                        setPassword(event.target.value)
                                    }
                                    autoComplete="current-password"
                                    disabled={submitting}
                                    required
                                />

                                <button
                                    type="button"
                                    className="login-password-toggle"
                                    onClick={() =>
                                        setShowPassword((previous) => !previous)
                                    }
                                    aria-label={
                                        showPassword
                                            ? "Hide password"
                                            : "Show password"
                                    }
                                >
                                    {showPassword ? "Hide" : "Show"}
                                </button>

                            </div>

                        </div>

                        {/* FORGOT PASSWORD */}

                        <div className="login-forgot-password">

                            <button
                                type="button"
                                onClick={() => {
                                    setMessageType("info");
                                    setMessage(
                                        "Password reset will be available soon."
                                    );
                                }}
                            >
                                Forgot password?
                            </button>

                        </div>

                        {/* LOGIN MESSAGE */}

                        {message && (
                            <div
                                className={`login-message ${messageType}`}
                                role={
                                    messageType === "error"
                                        ? "alert"
                                        : "status"
                                }
                            >
                                {message}
                            </div>
                        )}

                        {/* SIGN IN BUTTON */}

                        <button
                            type="submit"
                            className="login-button"
                            disabled={submitting}
                        >
                            {submitting ? (
                                <>
                                    <span className="login-spinner" />
                                    Signing in...
                                </>
                            ) : (
                                <>
                                    Sign in
                                    <span aria-hidden="true">→</span>
                                </>
                            )}
                        </button>

                    </form>

                    <div className="login-bottom">

                        <p>
                            New patient?{" "}
                            <Link to="/register">
                                Create an account
                            </Link>
                        </p>

                    </div>

                    <div className="login-footer">
                        Healed · Your healthcare companion
                    </div>

                </div>

            </section>

        </main>
    );
}

export default Login;
