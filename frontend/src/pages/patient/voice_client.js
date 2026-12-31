// Hands-free voice assistant:
// Listen -> Transcribe -> AI Chat -> Speak
// The user can interrupt while the AI is speaking.

import { speakNaturally } from "./natural_speech.js";
export function createVoiceAssistant({
  request,
  synthesize, // (text, signal) => Promise<Blob>
  onUser = () => {},
  onReply = () => {},
  onState = () => {},
  onError = console.error,
}) {
  const SILENCE_MS = 1100;
  const THRESHOLD = 0.025;
  const BARGE_IN = 0.04; // Raise if the AI interrupts itself.
  const GAP_MS = 200; // Short dips between syllables still count as speech.

  let stream, ctx, analyser, recorder, timer, abort;
  let state = "off";
  let chunks = [];
  let floor = 0.01;
  let loudSince = 0;
  let lastLoud = 0;
  let heard = false;
  let recordStart = 0;

  const setState = (s) => {
    state = s;
    onState(s);
  };

  function record() {
    if (!stream || !stream.active) return;

    chunks = [];
    heard = false;
    loudSince = 0;
    recordStart = performance.now();
    recorder = new MediaRecorder(stream);

    const own = chunks;
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) own.push(event.data);
    };
    recorder.start();
  }

  function stopRecorder() {
    return new Promise((resolve) => {
      if (!recorder || recorder.state === "inactive") return resolve(null);

      const own = chunks;
      const type = recorder.mimeType;
      recorder.onstop = () => resolve(new Blob(own, { type }));
      recorder.stop();
    });
  }

  function loudness() {
    const data = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(data);
    return Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length);
  }

  function tick() {
    if (state !== "listening" && state !== "speaking") return;

    const now = performance.now();
    const level = loudness();
    const speaking = state === "speaking";

    // Don't let the AI's own voice raise the noise floor.
    if (level < floor) floor = level;
    else if (!speaking) floor = floor * 0.998 + level * 0.002;

    const loud = level > Math.max(speaking ? BARGE_IN : THRESHOLD, floor * 3);

    if (loud) {
      loudSince ||= now;
      lastLoud = now;
    } else if (now - lastLoud > GAP_MS) {
      loudSince = 0;
    }

    const speech =
      loudSince && lastLoud - loudSince >= (speaking ? 250 : 150);

    if (speaking) {
      if (speech) {
        // Keep the current recording: it holds the user's first words.
        heard = true;
        setState("listening");
        stopSpeaking();
      } else if (!loudSince && now - recordStart > 4000) {
        // Drop old audio so the next transcript isn't full of silence.
        recorder?.stop();
        record();
      }
      return;
    }

    if (speech) heard = true;

    if (heard && now - lastLoud > SILENCE_MS) {
      handleTurn();
      return;
    }

    if (!heard && !loudSince && now - recordStart > 4000) {
      recorder?.stop();
      record();
    }
  }

  async function handleTurn() {
    if (state !== "listening") return;

    setState("thinking");

    try {
      const blob = await stopRecorder();

      if (!blob || !blob.size) return resume();

      const form = new FormData();
      const ext = blob.type.includes("mp4") ? "mp4" : "webm";
      form.append("audio", blob, `speech.${ext}`);

      const transcription = await request("/ai/transcribe", form);
      if (state === "off") return;

      const heardText = transcription.data.transcript;
      if (!heardText?.trim()) return resume();

      onUser(heardText);

      const { data } = await request("/ai/chat", { message: heardText });
      if (state === "off") return;

      onReply(data.response);
      await speak(data.response, data.private);
    } catch (err) {
      if (err.name !== "AbortError") onError(err);
      await stopRecorder();
      stopSpeaking();
      resume();
    }
  }

  function resume() {
    if (state === "off") return;
    setState("listening");
    record();
  }

  async function speak(text, isPrivate) {
    abort = new AbortController();
    const { signal } = abort;

    speechSynthesis.cancel();
    setState("speaking");
    record();

    try {
      await speakNaturally(text, { isPrivate, signal, synthesize });
    } catch (err) {
      // An interrupted request must not restart the recorder,
      // or the user's words would be lost.
      if (!signal.aborted) throw err;
    }

    if (!signal.aborted && state === "speaking") {
      recorder?.stop();
      resume();
    }
  }

  function stopSpeaking() {
    abort?.abort();
    speechSynthesis.cancel();
  }

  return {
    async start() {
      if (state !== "off") return;

      setState("starting");

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (err) {
        setState("off");
        return onError(err);
      }

      try {
        ctx = new AudioContext();
        await ctx.resume();
        analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        ctx.createMediaStreamSource(stream).connect(analyser);
        speechSynthesis.getVoices();
        record();
        setState("listening");
        timer = setInterval(tick, 50);
      } catch (err) {
        this.stop();
        onError(err);
      }
    },

    // Call this from a "Stop talking" button as a backup.
    interrupt() {
      if (state !== "speaking") return;
      stopSpeaking();
      recorder?.stop();
      resume();
    },

    stop() {
      setState("off");
      clearInterval(timer);
      stopSpeaking();
      if (recorder && recorder.state !== "inactive") recorder.stop();
      stream?.getTracks().forEach((track) => track.stop());
      ctx?.close();
      stream = null;
      ctx = null;
      analyser = null;
    },
  };
}