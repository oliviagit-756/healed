
import { useEffect, useRef, useState } from "react";
import api from "../../services/api";
import { createVoiceAssistant } from "./voice_client.js";
import "./VoiceAssistant.css";

const LABELS = {
    off: "Tap the mic to talk",
    starting: "Starting the microphone...",
    listening: "Listening...",
    thinking: "Thinking...",
    speaking: "Speaking... (talk to interrupt)"
};

function VoiceAssistant() {
    const assistant = useRef(null);
    const [status, setStatus] = useState("off");
    const [messages, setMessages] = useState([]);
    const [error, setError] = useState("");

    useEffect(() => {
        const add = (from, text) =>
            setMessages(list => [...list, { from, text }]);

        const instance = createVoiceAssistant({
            request: async (path, body) => {
                const config = body instanceof FormData
                    ? { headers: { "Content-Type": "multipart/form-data" } }
                    : undefined;

                return (await api.post(path, body, config)).data;
            },

            // ElevenLabs audio from the authenticated backend.
            synthesize: async (text, signal) => {
                const response = await api.post(
                    "/ai/tts",
                    { text },
                    {
                        responseType: "blob",
                        signal,
                        timeout: 15000
                    }
                );

                return response.data;
            },

            onUser: text => {
                setError("");
                add("You", text);
            },

            onReply: text => add("Healed AI", text),

            onState: setStatus,

            onError: err => {
                console.error(err);

                setError(
                    err.response?.data?.detail ||
                    err.message ||
                    "Something went wrong"
                );
            }
        });

        assistant.current = instance;

        return () => {
            instance.stop();
            assistant.current = null;
        };
    }, []);

    const lastUser = messages.findLast(
        message => message.from === "You"
    );

    const lastReply =
        messages.at(-1)?.from === "Healed AI"
            ? messages.at(-1)
            : null;

    const orbState =
        status === "listening" ? "recording" :
        status === "speaking" ? "speaking" : "";

    return (
        <div className="voice-assistant-page">
            <div className="voice-header">
                <h1>Healed AI</h1>
                <p>
                    Your voice assistant for appointments
                    and health records.
                </p>
            </div>

            <div className="voice-main-card">
                <div className="voice-orb-container">
                    <button
                        type="button"
                        className={`voice-orb ${orbState}`}
                        disabled={
                            status === "starting" ||
                            status === "thinking"
                        }
                        aria-label={
                            status === "off"
                                ? "Start talking"
                                : "Stop"
                        }
                        onClick={() =>
                            status === "off"
                                ? assistant.current?.start()
                                : assistant.current?.stop()
                        }
                    >
                        {status === "off" ? "🎤" : "■"}
                    </button>
                </div>

                <h2
                    className="voice-status"
                    aria-live="polite"
                >
                    {LABELS[status]}
                </h2>

                <p className="voice-description">
                    Tap once to start.
                    Pause when you finish speaking.
                </p>
            </div>

            {error && (
                <p className="voice-error" role="alert">
                    {error}
                </p>
            )}

            {lastUser && (
                <div className="voice-message user-message">
                    <h3>You said</h3>
                    <p>{lastUser.text}</p>
                </div>
            )}

            {lastReply && (
                <div className="voice-message ai-message">
                    <h3>Healed AI</h3>
                    <p>{lastReply.text}</p>
                </div>
            )}

            <div className="voice-suggestions">
                <h3>Try saying</h3>

                <div className="voice-suggestion-list">
                    <span>Book an appointment</span>
                    <span>Show my upcoming appointments</span>
                    <span>What is my latest health reading?</span>
                </div>
            </div>

            <p className="voice-disclaimer">
                Healed AI does not give medical advice.
                In an emergency, call 108 or 112.
            </p>
        </div>
    );
}

export default VoiceAssistant;
