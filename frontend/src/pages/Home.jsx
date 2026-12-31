
import { Link } from "react-router-dom";
import "./Home.css";
import FeatureCards from "./FeatureCards";
import RoleCards from "./RoleCards";

export default function Home() {
    return (
        <div className="healed-home">

            {/* Navigation */}
            <nav className="hh-navbar">
                <a href="#home" className="hh-logo">
                    healed<span>.</span>
                </a>

                <div className="hh-nav-links">
                    <a href="#home">Home</a>
                    <a href="#features">Features</a>
                    <a href="#about">About Us</a>
                </div>

                <Link to="/login" className="hh-button">
                    Login ↗
                </Link>
            </nav>

            {/* Hero Section */}
            <section className="hh-hero" id="home">
                <div className="hh-hero-content">
                    

                    <h1>
                        Better care.<br />
                        Smarter health.<br />
                        <span>Healthier you.</span>
                    </h1>

                    <p>
                        Experience connected healthcare powered by
                        artificial intelligence. Book appointments,
                        access medical records and manage your health,
                        All in one place.
                    </p>

                    <div className="hh-actions">
                        <Link to="/login" className="hh-button">
                            Get Started →
                        </Link>

                        <a href="#features" className="hh-outline-button">
                            Explore Features
                        </a>
                    </div>
                </div>

                {/* Hero Illustration */}
                <div className="hh-hero-visual">

                    <div className="hh-orbit hh-orbit-one" />
                    <div className="hh-orbit hh-orbit-two" />

                    <div className="hh-phone">
                        <div className="hh-phone-notch" />

                        <div className="hh-phone-content">
                            <small>YOUR HEALTH SPACE</small>
                            <h2>Hello, there!</h2>
                            <p>Let's take care of your health.</p>

                            <div className="hh-health-card">
                                <span>Health Overview</span>

                                <svg viewBox="0 0 240 100">
                                    <path
                                        d="M0 55 H35 L48 35 L65 80 L88 12 L110 55 H145 L160 30 L175 55 H240"
                                        fill="none"
                                        stroke="#69b947"
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>

                                <strong>Health at a glance</strong>
                            </div>

                            <div className="hh-phone-row">
                                My Appointments
                            </div>

                            <div className="hh-phone-row">
                                <span>♡</span>
                                Medical Records
                            </div>

                            <div className="hh-phone-ai">
                                ✦ Talk to AI Agent
                            </div>
                        </div>
                    </div>

                    {/* Glass Card 1 */}
                    <div className="hh-glass hh-voice-card">
                        <div className="hh-glass-heading">
                            <div className="hh-mic">🎙</div>
                            <div>
                                <strong>AI Voice Agent</strong>
                                <small>Intelligent assistance</small>
                            </div>
                        </div>

                        <div className="hh-wave">
                            {[14, 28, 42, 20, 48, 32, 18, 38, 24, 12]
                                .map((height, index) => (
                                    <span
                                        key={index}
                                        style={{
                                            height: `${height}px`,
                                            animationDelay: `${index * 0.12}s`
                                        }}
                                    />
                                ))}
                        </div>

                        <p>How can I help you today?</p>
                    </div>

                    {/* Glass Card 2 */}
                    <div className="hh-glass hh-booking-card">
                        <div className="hh-success-icon">✓</div>
                        <div>
                            <strong>Appointment Booked</strong>
                            <small>Care made simple.</small>
                        </div>
                    </div>
                </div>
            </section>

            {/* Features */}
            <section className="hh-features" id="features">
                <div className="hh-section-heading">
                    <h2>Everything you need to feel better.</h2>
                    <p>
                        One platform. A simpler healthcare experience.
                    </p>
                </div>

<FeatureCards />
             </section>

            {/* About Section */}
            <section className="hh-about" id="about">
                <div className="hh-section-heading">
                    <h2>Built for everyone.</h2>
                    <p>
                        Bringing patients, doctors and administrators
                        together through one intelligent platform.
                    </p>
                </div>

<RoleCards />
            </section>

            {/* Call To Action */}
            <section className="hh-cta-wrapper">
                <div className="hh-cta">
                    <h2>A healthier tomorrow starts today.</h2>
                    <p>
                        Discover a smarter way to manage healthcare
                        with Healed.
                    </p>
                    <Link to="/login" className="hh-cta-button">
                        Get Started →
                    </Link>
                </div>
            </section>

            {/* Footer */}
            <footer className="hh-footer">
                <div>
                    <a href="#home" className="hh-logo">
                         healed<span>.</span>
                    </a>
                    <p>Technology meets compassionate care.</p>
                </div>

                <p>
                    © {new Date().getFullYear()} Healed.
                    All rights reserved.
                </p>
            </footer>
        </div>
    );
}
