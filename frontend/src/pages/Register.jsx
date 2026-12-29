
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

import loginImage from "../assets/login.jpg";
import "./Register.css";

function Register() {

    const navigate = useNavigate();
    const { register } = useAuth();

    const [formData, setFormData] = useState({
        full_name: "",
        email: "",
        password: "",
        confirm_password: ""
    });

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [message, setMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleChange = (e) => {

        const { name, value } = e.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {

        e.preventDefault();

        if (submitting) return;

        setMessage("");

        if (!formData.full_name.trim()) {
            setMessage("Please enter your full name.");
            return;
        }

        if (formData.password !== formData.confirm_password) {
            setMessage("Passwords do not match.");
            return;
        }

        if (formData.password.length < 8) {
            setMessage("Password must contain at least 8 characters.");
            return;
        }

        try {

            setSubmitting(true);

            await register({
                full_name: formData.full_name.trim(),
                email: formData.email.trim(),
                password: formData.password
            });

            navigate("/login", {
                replace: true,
                state: {
                    registrationSuccess: true,
                    email: formData.email.trim()
                }
            });

        } catch (error) {

            const detail = error.response?.data?.detail;

            setMessage(
                typeof detail === "string"
                    ? detail
                    : "Registration failed. Please try again."
            );

        } finally {

            setSubmitting(false);

        }
    };

    return (

        <main className="register-page">

            {/* LEFT BRANDING SECTION */}

            <section
                className="register-image-section"
                style={{
                    backgroundImage: `url(${loginImage})`
                }}
            >

                <div className="register-overlay">

                    <div className="register-brand">

                        <div className="register-brand-icon">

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

                    <div className="register-hero">
                        
                        <h1>
                            Better health
                            <br />
                            <span>starts here.</span>
                        </h1>

                        <p>
                            Join Healed and experience a simpler,
                            smarter way to manage your healthcare.
                        </p>

                        <ul className="register-features">

                            <li>
                                <span>✓</span>
                                Connect with doctors
                            </li>

                            <li>
                                <span>✓</span>
                                Access your medical records
                            </li>

                            <li>
                                <span>✓</span>
                                Get AI-powered assistance
                            </li>

                        </ul>

                    </div>

                    <p className="register-image-footer">
                        Healthcare made simpler.
                    </p>

                </div>

            </section>

            {/* RIGHT REGISTRATION SECTION */}

            <section className="register-form-section">

                <div className="register-card">

                    <div className="register-heading">

                        <h2>Create your account</h2>

                        <p>
                            Start your healthcare journey today.
                        </p>

                    </div>

                    <form onSubmit={handleSubmit}>

                        {/* FULL NAME */}

                        <div className="register-form-group">

                            <label htmlFor="full_name">
                                Full name
                            </label>

                            <div className="register-input-wrapper">

                                <input
                                    type="text"
                                    id="full_name"
                                    name="full_name"
                                    placeholder="Enter your full name"
                                    value={formData.full_name}
                                    onChange={handleChange}
                                    autoComplete="name"
                                    disabled={submitting}
                                    required
                                />

                            </div>

                        </div>

                        {/* EMAIL */}

                        <div className="register-form-group">

                            <label htmlFor="register-email">
                                Email address
                            </label>

                            <div className="register-input-wrapper">

                                <input
                                    type="email"
                                    id="register-email"
                                    name="email"
                                    placeholder="Enter your email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    autoComplete="email"
                                    disabled={submitting}
                                    required
                                />

                            </div>

                        </div>

                        {/* PASSWORD */}

                        <div className="register-form-group">

                            <label htmlFor="register-password">
                                Password
                            </label>

                            <div className="register-input-wrapper">

                                <input
                                    type={showPassword ? "text" : "password"}
                                    id="register-password"
                                    name="password"
                                    placeholder="Create a password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    autoComplete="new-password"
                                    minLength={8}
                                    maxLength={128}
                                    disabled={submitting}
                                    required
                                />

                                <button
                                    type="button"
                                    className="register-password-toggle"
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

                        {/* CONFIRM PASSWORD */}

                        <div className="register-form-group">

                            <label htmlFor="confirm-password">
                                Confirm password
                            </label>

                            <div className="register-input-wrapper">

                                <input
                                    type={
                                        showConfirmPassword
                                            ? "text"
                                            : "password"
                                    }
                                    id="confirm-password"
                                    name="confirm_password"
                                    placeholder="Confirm your password"
                                    value={formData.confirm_password}
                                    onChange={handleChange}
                                    autoComplete="new-password"
                                    minLength={8}
                                    maxLength={128}
                                    disabled={submitting}
                                    required
                                />

                                <button
                                    type="button"
                                    className="register-password-toggle"
                                    onClick={() =>
                                        setShowConfirmPassword(
                                            (previous) => !previous
                                        )
                                    }
                                    aria-label={
                                        showConfirmPassword
                                            ? "Hide confirmation password"
                                            : "Show confirmation password"
                                    }
                                >
                                    {showConfirmPassword ? "Hide" : "Show"}
                                </button>

                            </div>

                        </div>

                        <p className="register-password-hint">
                            Use at least 8 characters for your password.
                        </p>

                        {/* ERROR MESSAGE */}

                        {message && (
                            <div
                                className="register-message"
                                role="alert"
                            >
                                {message}
                            </div>
                        )}

                        {/* REGISTER BUTTON */}

                        <button
                            type="submit"
                            className="register-button"
                            disabled={submitting}
                        >

                            {submitting ? (
                                <>
                                    <span className="register-spinner" />
                                    Creating account...
                                </>
                            ) : (
                                <>
                                    Create account
                                    <span aria-hidden="true">→</span>
                                </>
                            )}

                        </button>

                    </form>

                    <div className="register-bottom">

                        <p>
                            Already have an account?{" "}
                            <Link to="/login">
                                Sign in
                            </Link>
                        </p>

                    </div>

                    <div className="register-footer">
                        Healed · Your healthcare companion
                    </div>

                </div>

            </section>

        </main>
    );
}

export default Register;
