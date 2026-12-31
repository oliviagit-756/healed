import { Link } from "react-router-dom";
import "./FeatureCards.css";

const features = [
    {
        title: "AI Voice Assistant",
        description: "Book appointments effortlessly through intelligent voice conversations.",
        tags: ["Speak", "Book"],
        colors: ["#2f8f5b", "#7cc96a"],
        icon: "M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"
    },
    {
        title: "Smart Appointments",
        description: "Find the right doctor and book available consultation slots.",
        tags: ["Doctors", "Slots"],
        colors: ["#0f6f7c", "#3cbcae"],
        icon: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"
    },
    {
        title: "Digital Health Records",
        description: "Access your medical history and health information in one place.",
        tags: ["History", "Reports"],
        colors: ["#1d4e7e", "#4c94c9"],
        icon: "M6 3h9l4 4v14H6zM14 3v5h5M9 14h7M12.5 10.500v7"
    }
];

const wave = "M0 30C120 0 240 0 360 30S600 60 720 30S960 0 1080 30S1320 60 1440 30V60H0Z";

export default function FeatureCards() {
    return (
        <div className="hh-fc-grid">
            {features.map(({ title, description, tags, colors, icon }) => (
                <Link
                    to="/login"
                    className="hh-fc"
                    key={title}
                    style={{ "--from": colors[0], "--to": colors[1] }}
                >
                    <svg className="hh-fc-icon" viewBox="0 0 24 24" aria-hidden="true">
                        <path d={icon} />
                    </svg>

                    <div className="hh-fc-fill" aria-hidden="true">
                        <svg className="hh-fc-wave" viewBox="0 0 1440 60" preserveAspectRatio="none">
                            <path d={wave} />
                        </svg>
                    </div>

                    <h3>{title}</h3>
                    <div className="hh-fc-tags">
                        {tags.map((tag) => <span key={tag}>{tag}</span>)}
                    </div>
                    <p>{description}</p>
                    <span className="hh-fc-arrow" aria-hidden="true">→</span>
                </Link>
            ))}
        </div>
    );
}