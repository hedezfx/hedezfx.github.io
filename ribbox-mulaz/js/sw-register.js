// Keeps the system on the device for offline use once it is hosted on its own address.
try {
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude|claudeusercontent/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
} catch { /* not supported */ }
