export function bindSizeSlider(slider, output, resize) {
  let running = false, pending = null;
  slider.addEventListener('input', async () => {
    output.textContent = slider.value;
    pending = Number(slider.value);
    if (running) return;
    running = true;
    try {
      // Keep only the latest input while the desktop window is resizing.
      while (pending !== null) {
        const next = pending;
        pending = null;
        await resize(next);
      }
    } finally { running = false; }
  });
  return size => {
    if (running || slider.matches(':active')) return;
    slider.value = size;
    output.textContent = size;
  };
}
