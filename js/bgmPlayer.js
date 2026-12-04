//伴奏・カラオケ再生

export function initBgmPlayer({
  audioFileInput,
  bgmAudio,
  trackNameEl,
  playPauseBtn,
  seekBar,
  timeDisplayEl,
  bgmVolSlider,
  onTrackLoaded
}) {
  bgmAudio.volume = 0.7;

  audioFileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;

    bgmAudio.src = URL.createObjectURL(file);
    trackNameEl.textContent = file.name;
    playPauseBtn.disabled = false;
    seekBar.disabled = false;
    playPauseBtn.textContent = "再生";

    const cleanName = file.name.replace(/\.[^/.]+$/, "");
    if (onTrackLoaded) onTrackLoaded(cleanName);
  });

  playPauseBtn.addEventListener("click", () => {
    if (bgmAudio.paused) {
      bgmAudio.play();
      playPauseBtn.textContent = "一時停止";
    } else {
      bgmAudio.pause();
      playPauseBtn.textContent = "再生";
    }
  });

  bgmAudio.addEventListener("ended", () => {
    playPauseBtn.textContent = "再生";
  });

  bgmAudio.addEventListener("timeupdate", () => {
    if (!bgmAudio.duration) return;
    seekBar.value = (bgmAudio.currentTime / bgmAudio.duration) * 100;
    const m = Math.floor(bgmAudio.currentTime / 60);
    const s = Math.floor(bgmAudio.currentTime % 60).toString().padStart(2, "0");
    timeDisplayEl.textContent = `${m}:${s}`;
  });

  seekBar.addEventListener("input", () => {
    if (!bgmAudio.duration) return;
    bgmAudio.currentTime = (seekBar.value / 100) * bgmAudio.duration;
  });

  bgmVolSlider.addEventListener("input", () => {
    bgmAudio.volume = Number(bgmVolSlider.value);
  });
}