// Content script for Brave - sets cookie to disable AI summarizer

function updateBraveAiSetting(deAiEnabled) {
  const summarizer = deAiEnabled ? '0' : '1';

  // Set secure cookie with SameSite=Lax
  const cookieOptions = '; path=/; max-age=31536000; secure; samesite=lax'; // 1 year
  document.cookie = `summarizer=${summarizer}${cookieOptions}`;
}

// Set initial state
(async () => {
  try {
    const { enabled } = await chrome.storage.local.get('enabled');
    updateBraveAiSetting(enabled ?? true);
  } catch (e) {
    console.error('De-AI: Error setting Brave cookie:', e);
  }
})();

// Listen for state changes
chrome.storage.onChanged.addListener((changes) => {
  if (changes.enabled !== undefined) {
    updateBraveAiSetting(changes.enabled.newValue);
  }
});
