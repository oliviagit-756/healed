const DEMO_MODE =
    import.meta.env.DEV &&
    import.meta.env.VITE_TTS_DEMO_MODE === "true";

function numberToWords(n) {
    const numbers = [
        "zero", "one", "two", "three", "four",
        "five", "six", "seven", "eight", "nine",
        "ten", "eleven", "twelve", "thirteen",
        "fourteen", "fifteen", "sixteen",
        "seventeen", "eighteen", "nineteen"
    ];

    const tens = [
        "", "", "twenty", "thirty", "forty", "fifty"
    ];

    if (n < 20) return numbers[n];

    return tens[Math.floor(n / 10)] +
        (n % 10 ? " " + numbers[n % 10] : "");
}

function normalizeSpokenTime(text) {
    function formatTime(match, hours, minutes, period) {
        let h = Number(hours);
        const m = Number(minutes);

        if (period) {
            if (h < 1 || h > 12) return match;
        } else {
            if (h > 23) return match;
            period = h >= 12 ? "PM" : "AM";
        }

        h = h % 12 || 12;

        const hour = numberToWords(h);

        const minute =
            m === 0
                ? "o'clock"
                : m < 10
                    ? `oh ${numberToWords(m)}`
                    : numberToWords(m);

        const suffix =
            period.toUpperCase() === "AM"
                ? "A M"
                : "P M";

        return `${hour} ${minute} ${suffix}`;
    }

    return text
        .replace(
            /\b(\d{1,2}):([0-5]\d)(?::[0-5]\d)?(?:\s*([AP]M)\b)?(?![\d:])/gi,
            formatTime
        )
        .replace(
            /\b(\d{1,2})([0-5]\d)\s*([AP]M)\b/gi,
            formatTime
        );
}

export function forSpeech(text = "") {
    const days = {
        Mon: "Monday",
        Tue: "Tuesday",
        Wed: "Wednesday",
        Thu: "Thursday",
        Fri: "Friday",
        Sat: "Saturday",
        Sun: "Sunday"
    };

    const cleanedText = text
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(
            /^\s*(#{1,6}|[-*•]|\d+\.)\s+(.*?)([.!?:,]?)\s*$/gm,
            (_, marker, body, end) =>
                `${body}${end || "."}`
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
        .replace(
            /(\d+)\/(\d+)\s*mmHg/gi,
            "$1 over $2 millimeters of mercury"
        )
        .replace(/\bmmHg\b/gi, "millimeters of mercury")
        .replace(/\bbpm\b/gi, "beats per minute")
        .replace(/\bDr\./g, "Doctor")
        .replace(/%/g, " percent")
        .trim();

    return normalizeSpokenTime(cleanedText);
}

function playBlob(blob, signal) {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            resolve();
            return;
        }

        if (!(blob instanceof Blob) || blob.size === 0) {
            reject(new Error("Invalid audio response"));
            return;
        }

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

        signal.addEventListener("abort", stop, {
            once: true
        });

        audio.onended = () => done();

        audio.onerror = () =>
            done(new Error("Audio playback failed"));

        audio.play().catch(error =>
            done(signal.aborted ? null : error)
        );
    });
}

function pickLocalVoice() {
    if (!("speechSynthesis" in window)) {
        return null;
    }

    const voices = speechSynthesis
        .getVoices()
        .filter(
            voice =>
                voice.localService &&
                voice.lang.toLowerCase().startsWith("en")
        );

    function score(voice) {
        let points = 0;

        if (/natural|premium|enhanced/i.test(voice.name)) {
            points += 5;
        }

        if (/en[-_]IN/i.test(voice.lang)) {
            points += 4;
        }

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

function sayLocally(text, signal) {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            resolve();
            return;
        }

        const voice = pickLocalVoice();

        if (!voice) {
            reject(
                new Error("No on-device voice available")
            );
            return;
        }

        const utterance =
            new SpeechSynthesisUtterance(text);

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

        signal.addEventListener("abort", stop, {
            once: true
        });

        utterance.onend = () => done();

        utterance.onerror = event =>
            done(
                signal.aborted
                    ? null
                    : new Error(
                        `Local speech failed: ${event.error}`
                    )
            );

        speechSynthesis.speak(utterance);
    });
}

function splitSpeech(text, maxLength = 450) {
    const words = text.split(/\s+/);
    const chunks = [];

    let current = "";

    for (const word of words) {
        if (word.length > maxLength) {
            if (current) chunks.push(current);

            current = "";

            for (let i = 0; i < word.length; i += maxLength) {
                chunks.push(word.slice(i, i + maxLength));
            }

            continue;
        }

        const next = current
            ? `${current} ${word}`
            : word;

        if (next.length > maxLength) {
            chunks.push(current);
            current = word;
        } else {
            current = next;
        }
    }

    if (current) chunks.push(current);

    return chunks;
}

export async function speakNaturally(
    text,
    { isPrivate, signal, synthesize }
) {
    const spokenText = forSpeech(text);

    if (!spokenText || signal.aborted) return;

    let useElevenLabs =
        typeof synthesize === "function" &&
        (DEMO_MODE || isPrivate === false);

    const chunks = splitSpeech(spokenText);

    for (const chunk of chunks) {
        if (signal.aborted) return;

        if (useElevenLabs) {
            try {
                console.log("Using ElevenLabs voice");

                const blob = await synthesize(
                    chunk,
                    signal
                );

                if (signal.aborted) return;

                await playBlob(blob, signal);

                continue;

            } catch (error) {
                if (signal.aborted) return;

                console.warn(
                    "ElevenLabs failed. Switching to local voice.",
                    error.response?.status || "Unavailable"
                );

                // Avoid repeated failed API requests
                // during the same response.
                useElevenLabs = false;
            }
        }

        await sayLocally(chunk, signal);
    }
}
console.log("TTS DEBUG", {
    demoMode: DEMO_MODE,
    isPrivate,
    synthesizeAvailable: typeof synthesize === "function",
    useElevenLabs
});