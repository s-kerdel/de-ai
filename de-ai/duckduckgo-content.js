// Content script for DuckDuckGo - sets cookie to disable AI features

function updateDuckDuckGoAiSetting(deAiEnabled) {
  const cookieOptions = '; path=/; max-age=31536000; secure; samesite=lax'; // 1 year

  if (deAiEnabled) {
    // Set cookies to disable AI
    document.cookie = `be=0${cookieOptions}`;
    document.cookie = `bg=-1${cookieOptions}`;
    document.cookie = `bj=1${cookieOptions}`;
    // Set sessionStorage
    sessionStorage.setItem('duckassist_never_selected', 'true');
  } else {
    // Set cookies to enable AI
    document.cookie = `be=3${cookieOptions}`;
    document.cookie = `bg=1${cookieOptions}`;
    document.cookie = `bj=-1${cookieOptions}`;
    // Remove sessionStorage
    sessionStorage.removeItem('duckassist_never_selected');
  }
}

// Set initial state
(async () => {
  try {
    const { enabled } = await chrome.storage.local.get('enabled');
    updateDuckDuckGoAiSetting(enabled ?? true);
  } catch (e) {
    console.error('De-AI: Error setting DuckDuckGo cookie:', e);
  }
})();

// Listen for state changes
chrome.storage.onChanged.addListener((changes) => {
  if (changes.enabled !== undefined) {
    updateDuckDuckGoAiSetting(changes.enabled.newValue);
  }
});
