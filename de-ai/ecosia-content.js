// Content script for Ecosia - sets localStorage to disable AI features

function updateEcosiaAiSetting(deAiEnabled) {
  const noAi = deAiEnabled ? 'true' : 'false';
  const aioEnabled = deAiEnabled ? 'false' : 'true';

  // Set localStorage
  localStorage.setItem('noAi', noAi);
  localStorage.setItem('aioEnabled', aioEnabled);

  // Set cookies (domain .ecosia.org, path /)
  const cookieOptions = '; domain=.ecosia.org; path=/; max-age=31536000'; // 1 year
  document.cookie = `ECNOAI=${noAi}${cookieOptions}`;
  document.cookie = `ECAIO=${aioEnabled}${cookieOptions}`;
}

// Set initial state
(async () => {
  try {
    const { enabled } = await chrome.storage.local.get('enabled');
    updateEcosiaAiSetting(enabled ?? true);
  } catch (e) {
    console.error('De-AI: Error setting Ecosia localStorage:', e);
  }
})();

// Listen for state changes
chrome.storage.onChanged.addListener((changes) => {
  if (changes.enabled !== undefined) {
    updateEcosiaAiSetting(changes.enabled.newValue);
  }
});
