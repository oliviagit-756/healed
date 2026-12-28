import { useState } from "react";
import VoiceAssistant from "../pages/patient/VoiceAssistant";
import "./AIBubble.css";

function AIBubble() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {isOpen && (
        <div className="healed-ai-popup">
          <div className="healed-ai-popup-header">
            <span>Healed AI</span>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close AI assistant"
            >
              ✕
            </button>
          </div>

          <div className="healed-ai-popup-body">
            <VoiceAssistant />
          </div>
        </div>
      )}

      <div className="healed-ai-floating">
        {!isOpen && (
          <span className="healed-ai-tooltip">
            Talk to Healed AI
          </span>
        )}

        <button
          type="button"
          className="healed-ai-bubble"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={isOpen ? "Close AI assistant" : "Open AI assistant"}
          aria-expanded={isOpen}
        >
          {isOpen ? "✕" : "✦"}
        </button>
      </div>
    </>
  );
}

export default AIBubble;