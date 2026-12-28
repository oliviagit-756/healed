// Hands-free voice loop: listen -> transcribe -> chat -> speak, with interruption.
export function createVoiceAssistant({
  request,   // (path, body) => parsed JSON response
  onUser = () => {}, onReply = () => {}, onState = () => {}, onError = console.error,
}) {
  const SILENCE_MS = 1100;   // pause that ends the patient's turn
  const THRESHOLD = 0.025;   // mic loudness that counts as speech
  const BARGE_IN = 0.06;     // higher while the AI talks, to ignore its echo

  let stream, ctx, analyser, recorder, timer, abort;
  let state = "off", chunks = [];
  let floor = 0.01;
  let loudSince = 0, lastLoud = 0, heard = false, recordStart = 0;

  const setState = (s) => { state = s; onState(s); };

  function record() {
    chunks = []; heard = false; loudSince = 0;
    recordStart = performance.now();
    recorder = new MediaRecorder(stream);
    const own = chunks;
    recorder.ondataavailable = (e) => own.push(e.data);
    recorder.start();
  }

  function stopRecorder() {
    return new Promise((resolve) => {
      if (!recorder || recorder.state === "inactive") return resolve(null);
      const own = chunks, type = recorder.mimeType;
      recorder.onstop = () => resolve(new Blob(own, { type }));
      recorder.stop();
    });
  }

  function loudness() {
    const data = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(data);
    return Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length);
  }

  function tick() {
    if (state !== "listening" && state !== "speaking") return;
    const now = performance.now();
    const level = loudness();
    floor = level < floor ? level : floor * 0.998 + level * 0.002;
    const base = state === "speaking" ? BARGE_IN : THRESHOLD;
    const loud = level > Math.max(base, floor * 3);
    if (loud) { loudSince ||= now; lastLoud = now; } else loudSince = 0;
    const speech = loudSince && now - loudSince > (state === "speaking" ? 300 : 150);

    if (state === "speaking") {
      if (speech) { stopSpeaking(); heard = true; setState("listening"); }
      return;
    }
    if (speech) heard = true;
    if (heard && now - lastLoud > SILENCE_MS) return void handleTurn();
    // Restart during silence so recordings don't begin with a long gap.
    if (!heard && !loudSince && now - recordStart > 4000) {
      recorder.stop(); record();
    }
  }

  async function handleTurn() {
    setState("thinking");   // no interrupting here, so a booking isn't lost midway
    try {
      const blob = await stopRecorder();
      const form = new FormData();
      const ext = blob.type.includes("mp4") ? "mp4" : "webm";
      form.append("audio", blob, `speech.${ext}`);
      const heardText = (await request("/ai/transcribe", form)).data.transcript;
      if (state === "off") return;
      onUser(heardText);
      const { data } = await request("/ai/chat", { message: heardText });
      if (state === "off") return;
      onReply(data.response);
      await speak(data.response, data.private);
    } catch (err) {
      if (err.name !== "AbortError") onError(err);
      await stopRecorder();
      stopSpeaking();
      if (state !== "off") { setState("listening"); record(); }
    }
  }

  const forSpeech = (t) => t
    .replace(/(\d+)\/(\d+) mmHg/g, "$1 over $2")
    .replace(/\bbpm\b/g, "beats per minute");

  const sentences = (t) => t
    .split(/(?<!\b(?:Dr|Mr|Mrs|Ms)\.)(?<=[.!?])\s+|\n+/)
    .filter((s) => s.trim());

  // Private replies use only voices installed on the device.
  function pickVoice(isPrivate) {
    const voices = speechSynthesis.getVoices()
      .filter((v) => v.lang.startsWith("en") && (!isPrivate || v.localService));
    const score = (v) => (/natural/i.test(v.name) ? 4 : 0) +
      (/google/i.test(v.name) ? 2 : 0) + (v.lang === "en-IN" ? 1 : 0);
    return voices.sort((x, y) => score(y) - score(x))[0];
  }

  function say(text, voice, signal) {
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.lang = voice?.lang || "en-IN";
      u.onend = u.onerror = resolve;
      signal.addEventListener("abort", resolve);
      speechSynthesis.speak(u);
    });
  }

  async function speak(text, isPrivate) {
    abort = new AbortController();
    const { signal } = abort;
    const voice = pickVoice(isPrivate);

    setState("speaking");
    record();               // capture the start of any interruption
    for (const part of sentences(forSpeech(text))) {
      if (signal.aborted) return;
      await say(part, voice, signal);
    }
    if (!signal.aborted && state === "speaking") {
      recorder.stop(); record(); setState("listening");
    }
  }

  function stopSpeaking() {
    abort?.abort();
    speechSynthesis.cancel();
  }

  return {
    async start() {          // call from a button click (browsers require it)
      if (state !== "off") return;
      setState("starting");
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
      } catch (err) { setState("off"); return onError(err); }
      ctx = new AudioContext();
      await ctx.resume();
      analyser = ctx.createAnalyser();
      ctx.createMediaStreamSource(stream).connect(analyser);
      speechSynthesis.getVoices();   // start loading the voice list
      record(); setState("listening");
      timer = setInterval(tick, 50);
    },
    stop() {
      setState("off");
      clearInterval(timer);
      stopSpeaking();
      if (recorder?.state !== "inactive") recorder?.stop();
      stream?.getTracks().forEach((t) => t.stop());
      ctx?.close();
    },
  };
}