(() => {
  // Experimental admission via the existing manager's local extra-device list.
  // Only test on the dedicated loopback origin, with actual hardware PID 542.
  if (location.origin !== 'http://localhost:57759') return;
  const key = 'aioDevices';
  const entries = JSON.parse(localStorage.getItem(key) || '[]');
  if (!Array.isArray(entries)) return;
  if (!entries.some(x => x && x.productId === 542)) {
    entries.push({ productId: 542, commercialName: 'Ornata Chroma' });
    localStorage.setItem(key, JSON.stringify(entries));
  }
})();
