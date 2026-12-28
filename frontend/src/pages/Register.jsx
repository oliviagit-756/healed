import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

import "./Login.css";

function Register() {

    const navigate = useNavigate();

    const { register } = useAuth();

    const [formData, setFormData] = useState({
        full_name: "",
        email: "",
        password: "",
        confirm_password: ""
    });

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

        setMessage("");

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
                full_name: formData.full_name,
                email: formData.email,
                password: formData.password
            });

            navigate("/login", {
                state: {
                    registrationSuccess: true,
                    email: formData.email
                }
            });

        } catch (error) {

            setMessage(
                error.response?.data?.detail ||
                "Registration failed. Please try again."
            );

        } finally {

            setSubmitting(false);

        }
    };


    return (

        <div className="auth-container">

            <div className="auth-card">

                <h1>Create Account</h1>

                <p>Join the Healed healthcare platform</p>


                <form onSubmit={handleSubmit}>

                    <label htmlFor="full_name">
                        Full Name
                    </label>

                    <input
                        type="text"
                        id="full_name"
                        name="full_name"
                        placeholder="Enter your full name"
                        value={formData.full_name}
                        onChange={handleChange}
                        required
                    />


                    <label htmlFor="register-email">
                        Email Address
                    </label>

                    <input
                        type="email"
                        id="register-email"
                        name="email"
                        placeholder="Enter your email"
                        value={formData.email}
                        onChange={handleChange}
                        required
                    />


                    <label htmlFor="register-password">
                        Password
                    </label>

                    <input
                        type="password"
                        id="register-password"
                        name="password"
                        placeholder="Create a password"
                        value={formData.password}
                        onChange={handleChange}
                        minLength={8}
                        maxLength={128}
                        required
                    />


                    <label htmlFor="confirm-password">
                        Confirm Password
                    </label>

                    <input
                        type="password"
                        id="confirm-password"
                        name="confirm_password"
                        placeholder="Confirm your password"
                        value={formData.confirm_password}
                        onChange={handleChange}
                        required
                    />


                    <button
                        type="submit"
                        disabled={submitting}
                    >
                        {submitting ? "Creating Account..." : "Register"}
                    </button>

                </form>


                {message && <p>{message}</p>}


                <p>
                    Already have an account?{" "}
                    <Link to="/login">
                        Log in
                    </Link>
                </p>

            </div>

        </div>
    );
}

export default Register;