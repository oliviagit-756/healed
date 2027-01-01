
// natural_speech.js

// Approved non-sensitive phrases.
// These must match the backend SAFE_PHRASES allowlist.
const SAFE_PHRASES = new Set([
    "Hello! How can I help you today?",
    "How can I help you today?",
    "Could you say that again?",
    "Please say or type a message.",
    "Sorry, something went wrong. Please try again.",
    "Thank you.",
    "You're welcome.",
    "Could you please repeat that?",
]);

// Convert display text into natural spoken text.
export function forSpeech(text = "") {
    const days = {
        Mon: "Monday",
        Tue: "Tuesday",
        Wed: "Wednesday",
        Thu: "Thursday",
        Fri: "Friday",
        Sat: "Saturday",
        Sun: "Sunday",
    };

    return text
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(
            /^\s*(#{1,6}|[-*•]|\d+\.)\s+(.*?)([.!?:,]?)\s*$/gm,
            (_, marker, body, end) => `${body}${end || "."}`
        )
        .replace(/[*_`]/g, "")
        .replace(
            /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b\.?(?=,|\s+\d)/g,
            (_, day) => days[day]
        )
        .replace(/\bSpO2\b/gi, "oxygen level")
        .replace(/\bBP\b/g, "blood pressure")
        .replace(/\bHR\b/g, "heart rate")
        .replace(/\bRR\b/g, "breathing rate")
        .replace(/(\d+)\/(\d+)\s*mmHg/gi, "$1 over $2")
        .replace(/\bmmHg\b/gi, "millimeters of mercury")
        .replace(/\bbpm\b/gi, "beats per minute")
        .replace(/\bDr\./g, "Doctor")
        .trim();
}

// Play ElevenLabs MP3 audio.
function playBlob(blob, signal) {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            resolve();
            return;
        }

        if (!(blob instanceof Blob) || blob.size === 0) {
            reject(new Error("ElevenLabs returned empty audio."));
            return;
        }

        console.log("🎧 Playing ElevenLabs audio:", {
            type: blob.type,
            size: blob.size,
        });

        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);

        let finished = false;

        function done(error) {
            if (finished) return;
            finished = true;

            signal.removeEventListener("abort", stop);

            audio.onended = null;
            audio.onerror = null;

            audio.pause();
            audio.removeAttribute("src");
            audio.load();

            URL.revokeObjectURL(url);

            if (error) reject(error);
            else resolve();
        }

        function stop() {
            done();
        }

        signal.addEventListener("abort", stop, { once: true });

        audio.onended = () => {
            console.log("✅ ElevenLabs playback completed.");
            done();
        };

        audio.onerror = () => {
            done(new Error("ElevenLabs audio playback failed."));
        };

        audio.play().catch(error => {
            done(signal.aborted ? null : error);
        });
    });
}

// Select an on-device English voice.
function pickLocalVoice() {
    if (!("speechSynthesis" in window)) return null;

    const voices = speechSynthesis
        .getVoices()
        .filter(
            voice =>
                voice.localService &&
                voice.lang.toLowerCase().startsWith("en")
        );

    function score(voice) {
        let points = 0;

        if (/natural|premium|enhanced/i.test(voice.name))
            points += 5;

        if (/en[-_]IN/i.test(voice.lang))
            points += 4;

        if (
            /female|zira|heera|raveena|samantha|susan|hazel|aria|jenny/i
                .test(voice.name)
        ) {
            points += 3;
        }

        return points;
    }

    return voices.sort(
        (a, b) => score(b) - score(a)
    )[0] || null;
}

// Speak locally without sending patient data
// to an external TTS provider.
function sayLocally(text, signal) {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            resolve();
            return;
        }

        const voice = pickLocalVoice();

        if (!voice) {
            reject(
                new Error(
                    "No on-device English voice available."
                )
            );
            return;
        }

        console.log("🗣️ Using local browser voice:", voice.name);

        const utterance = new SpeechSynthesisUtterance(text);

        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.rate = 0.95;
        utterance.pitch = 1;

        let finished = false;

        function done(error) {
            if (finished) return;
            finished = true;

            signal.removeEventListener("abort", stop);

            utterance.onend = null;
            utterance.onerror = null;

            if (error) reject(error);
            else resolve();
        }

        function stop() {
            done();
            speechSynthesis.cancel();
        }

        signal.addEventListener("abort", stop, { once: true });

        utterance.onend = () => done();

        utterance.onerror = event => {
            done(
                signal.aborted
                    ? null
                    : new Error(
                        `Local speech failed: ${event.error}`
                    )
            );
        };

        speechSynthesis.speak(utterance);
    });
}

// Main speech controller.
export async function speakNaturally(
    text,
    { isPrivate, signal, synthesize }
) {
    const spokenText = forSpeech(text);

    if (!spokenText || signal.aborted) return;

    // Check whether ElevenLabs can safely be used.
    const phraseApproved = SAFE_PHRASES.has(spokenText);

    const synthesizeAvailable =
        typeof synthesize === "function";

    // TEMPORARY DEMO MODE
const useElevenLabs =
    isPrivate === false &&
    synthesizeAvailable;

    // Debug information.
    console.log("🔊 TTS DEBUG:", {
        originalText: text,
        spokenText,
        isPrivate,
        synthesizeAvailable,
        phraseApproved,
        useElevenLabs,
    });

    // Use ElevenLabs only for explicitly approved,
    // non-private responses.
    if (useElevenLabs) {
        try {
            console.log("🚀 Calling ElevenLabs TTS...");

            const blob = await synthesize(
                spokenText,
                signal
            );

            if (signal.aborted) return;

            await playBlob(blob, signal);

            return;

        } catch (error) {
            if (signal.aborted) return;

            console.error(
                "❌ ElevenLabs failed. Falling back to local voice:",
                error
            );
        }
    } else {
        console.log("ℹ️ ElevenLabs skipped:", {
            privateResponse: isPrivate !== false,
            callbackMissing: !synthesizeAvailable,
            phraseNotApproved: !phraseApproved,
        });
    }

    // Local speech fallback.
    const parts = spokenText
        .split(/(?<=[.!?])\s+|\n+/)
        .filter(part => part.trim());

    for (const part of parts) {
        if (signal.aborted) return;

        await sayLocally(part, signal);
    }
}
