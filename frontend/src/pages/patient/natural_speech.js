// Natural speech output for the voice assistant.
// synthesize(text, signal) must resolve to an audio Blob from your server.

export function forSpeech(text = "") {
  const days = {
    Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday",
    Fri: "Friday", Sat: "Saturday", Sun: "Sunday",
  };

  return text
    // Markdown and list markers sound robotic when spoken.
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^\s*(#{1,6}|[-*•]|\d+\.)\s+(.*?)([.!?:,]?)\s*$/gm,
      (_, marker, body, end) => `${body}${end || "."}`)
    .replace(/[*_`]/g, "")
    // Only expand days before a date or comma, so "I sat down" is left alone.
    .replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b\.?(?=,|\s+\d)/g, (_, d) => days[d])
    .replace(/\bSpO2\b/gi, "oxygen level")
    .replace(/\bBP\b/g, "blood pressure")
    .replace(/\bHR\b/g, "heart rate")
    .replace(/\bRR\b/g, "breathing rate")
    .replace(/(\d+)\/(\d+)\s*mmHg/gi, "$1 over $2")
    .replace(/\bmmHg\b/gi, "millimeters of mercury")
    .replace(/\bbpm\b/gi, "beats per minute")
    .replace(/\bDr\./g, "Doctor");
}

// Group sentences so the voice keeps its flow instead of restarting each time.
function chunks(text, max = 220) {
  const parts = text
    .split(/(?<!\b(?:Dr|Mr|Mrs|Ms)\.)(?<=[.!?।])\s+|\n+/)
    .filter((p) => p.trim());

  const out = [];
  for (const part of parts) {
    const last = out[out.length - 1];
    // Keep the first chunk as one sentence so speech starts quickly.
    if (out.length > 1 && last.length + part.length < max) {
      out[out.length - 1] = `${last} ${part}`;
    } else {
      out.push(part);
    }
  }
  return out;
}

function playBlob(blob, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return resolve();

    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);

    const done = (err) => {
      signal.removeEventListener("abort", stop);
      URL.revokeObjectURL(url);
      err ? reject(err) : resolve();
    };
    const stop = () => {
      audio.pause();
      done();
    };

    signal.addEventListener("abort", stop, { once: true });
    audio.onended = () => done();
    audio.onerror = () => done(new Error("Audio playback failed"));
    audio.play().catch((err) => done(signal.aborted ? null : err));
  });
}

// Private replies stay on the device: local browser voices only.
function sayLocally(text, signal) {
  const voices = speechSynthesis
    .getVoices()
    .filter((v) => v.localService && v.lang.toLowerCase().startsWith("en"));
  const voice =
    voices.find((v) => /natural|premium|enhanced/i.test(v.name)) ||
    voices.find((v) => /en[-_]IN/i.test(v.lang)) ||
    voices[0];

  // Without this, the browser may fall back to an online voice.
  if (!voice) throw new Error("No on-device voice for a private reply");

  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 1;
    u.pitch = 1; // Raised pitch tends to sound artificial.
    u.onend = u.onerror = () => resolve();
    signal.addEventListener("abort", () => resolve(), { once: true });
    speechSynthesis.speak(u);
  });
}

export async function speakNaturally(text, { isPrivate, signal, synthesize }) {
  const parts = chunks(forSpeech(text));

  if (isPrivate || !synthesize) {
    for (const part of parts) {
      if (signal.aborted) return;
      await sayLocally(part, signal);
    }
    return;
  }

  const fetchAudio = (part) => {
    const p = synthesize(part, signal);
    p.catch(() => {}); // Handled when awaited.
    return p;
  };

  let next = parts.length ? fetchAudio(parts[0]) : null;

  for (let i = 0; i < parts.length && !signal.aborted; i++) {
    const blob = await next;
    // Fetch the following chunk while this one plays, to avoid gaps.
    next = i + 1 < parts.length ? fetchAudio(parts[i + 1]) : null;
    await playBlob(blob, signal);
  }
}