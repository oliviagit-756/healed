import { useState } from "react";
import { Link } from "react-router-dom";
import "./RoleCards.css";
import patientImg from "../assets/patient.jpg";
import doctorImg from "../assets/doctors.jpg";
import adminImg from "../assets/admin.jpg";

// Put your images in public/assets/ with these names
const roles = [
    {
        title: "For Patients",
        subtitle: "Your care, in one place",
        description: "Manage appointments, access medical records and interact with your AI assistant.",
        portal: "Patient Portal",
image: patientImg,
        tint: "#dcefd3"
    },
    {
        title: "For Doctors",
        subtitle: "Consultations and schedules",
        description: "Manage consultations, schedules and patient health information.",
        portal: "Doctor Portal",
image: doctorImg,        
tint: "#d5ecea"
    },
    {
        title: "For Administrators",
        subtitle: "Operations at a glance",
        description: "Streamline healthcare operations through a centralized management dashboard.",
        portal: "Admin Portal",
image: adminImg,
        tint: "#dbe7f5"
    }
];

function RoleCard({ title, subtitle, description, portal, image, tint }) {
    const [flipped, setFlipped] = useState(false);

    return (
        <div className="hh-hanger">
            <div className="hh-swing">
                <span className="hh-thread" />
                <div
                    className={`hh-flip ${flipped ? "is-flipped" : ""}`}
                    onClick={() => setFlipped(!flipped)}
                >
                    <div className="hh-face hh-front">
                        <div className="hh-photo" style={{ background: tint }}>
                            <img
                                src={image}
                                alt=""
                                onError={(e) => (e.currentTarget.style.display = "none")}
                            />
                        </div>
                        <h3>{title}</h3>
                        <p>{subtitle}</p>
                        <button type="button" className="hh-turn">
                            View details <span aria-hidden="true">↻</span>
                        </button>
                    </div>

                    <div className="hh-face hh-back" style={{ background: tint }}>
                        <h3>{title}</h3>
                        <p>{description}</p>
                        <Link to="/login" onClick={(e) => e.stopPropagation()}>
                            {portal} →
                        </Link>
                        <button type="button" className="hh-turn">
                            Flip back <span aria-hidden="true">↻</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function RoleCards() {
    return (
        <div className="hh-line">
            <svg className="hh-string" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0 4 Q50 48 100 4" />
            </svg>
            {roles.map((role) => <RoleCard key={role.title} {...role} />)}
        </div>
    );
}