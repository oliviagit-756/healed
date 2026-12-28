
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

    const [message, setMessage] = useState(
        location.state?.registrationSuccess
            ? "Account created successfully! Please log in."
            : ""
    );

    const [submitting, setSubmitting] = useState(false);


    // Handle login
    const handleLogin = async (event) => {

        event.preventDefault();

        setMessage("");

        if (!email || !password) {

            setMessage("Please enter your email and password.");
            return;

        }

        try {

            setSubmitting(true);

            // Call backend login API
            const user = await login(email, password);

            // Redirect according to user role
            if (user.role === "patient") {

                navigate("/patient/dashboard", { replace: true });

            }

            else if (user.role === "doctor") {

                navigate("/doctor/dashboard", { replace: true });

            }

            else if (user.role === "admin") {

                navigate("/admin/dashboard", { replace: true });

            }

            else {

                setMessage("Unrecognized account role.");

            }

        }

        catch (error) {

            setMessage(
                error.response?.data?.detail ||
                "Unable to login. Please check your credentials."
            );

        }

        finally {

            setSubmitting(false);

        }

    };


    return (

        <div className="login-page">

            {/* LEFT IMAGE SECTION */}

            <div
                className="login-image-section"
                style={{
                    backgroundImage: `url(${loginImage})`
                }}
            >

                <div className="image-overlay">

                    <div className="image-content">

                        <h2>
                            Your Health,
                            <br />
                            Our Priority.
                        </h2>

                        <p>
                            Manage your healthcare journey with ease.
                            Connect with doctors, manage appointments
                            and take control of your health.
                        </p>

                    </div>

                    <p className="image-footer">
                        Healthcare made simpler.
                    </p>

                </div>

            </div>


            {/* RIGHT LOGIN FORM SECTION */}

            <div className="login-form-section">

                <div className="login-card">

                    <h2>Welcome Back!</h2>

                    <p className="login-subtitle">
                        Log in to your Healed account
                    </p>


                    <form onSubmit={handleLogin}>

                        {/* EMAIL */}

                        <div className="form-group">

                            <label htmlFor="email">
                                Email Address
                            </label>

                            <div className="input-wrapper">

                                <span>✉</span>

                                <input
                                    type="email"
                                    id="email"
                                    placeholder="Enter your email"
                                    value={email}
                                    onChange={(event) =>
                                        setEmail(event.target.value)
                                    }
                                    required
                                />

                            </div>

                        </div>


                        {/* PASSWORD */}

                        <div className="form-group">

                            <label htmlFor="password">
                                Password
                            </label>

                            <div className="input-wrapper">

                                <span>♙</span>

                                <input
                                    type={
                                        showPassword
                                            ? "text"
                                            : "password"
                                    }
                                    id="password"
                                    placeholder="Enter your password"
                                    value={password}
                                    onChange={(event) =>
                                        setPassword(event.target.value)
                                    }
                                    required
                                />

                                <button
                                    type="button"
                                    className="password-toggle"
                                    onClick={() =>
                                        setShowPassword(!showPassword)
                                    }
                                >
                                    {showPassword ? "Hide" : "Show"}
                                </button>

                            </div>

                        </div>


                        {/* FORGOT PASSWORD */}

                        <div className="forgot-password">

                            <button
                                type="button"
                                onClick={() =>
                                    setMessage(
                                        "Password reset will be available soon."
                                    )
                                }
                            >
                                Forgot your password?
                            </button>

                        </div>


                        {/* LOGIN BUTTON */}

                        <button
                            type="submit"
                            className="login-button"
                            disabled={submitting}
                        >
                            {submitting
                                ? "Logging in..."
                                : "Log in"}
                        </button>


                        {/* MESSAGE */}

                        {message && (

                            <p className="login-message">
                                {message}
                            </p>

                        )}

                    </form>


                    {/* BOTTOM SECTION */}

                    <div className="login-bottom">

                        Secure healthcare access with Healed.

                        <p>
                            New patient?{" "}

                            <Link to="/register">
                                Create an account
                            </Link>
                        </p>

                    </div>

                </div>

            </div>

        </div>

    );

}

export default Login;
