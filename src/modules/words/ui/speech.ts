/** Plays the dictionary recording; without one (or if it fails) falls back to the browser's English voice. */
export function pronounce(text: string, audioUrl: string | null): void {
  if (typeof window === "undefined") return;
  if (audioUrl && typeof Audio !== "undefined") {
    try {
      const audio = new Audio(audioUrl);
      const playing = audio.play();
      if (playing && typeof playing.catch === "function") playing.catch(() => speak(text));
      return;
    } catch {
      // jsdom and some browsers: fall through to speech synthesis
    }
  }
  speak(text);
}

function speak(text: string): void {
  if (!("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}
