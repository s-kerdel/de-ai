const toggle = document.getElementById('enableToggle');
const status = document.getElementById('status');

// Load initial state
chrome.runtime.sendMessage({ type: 'getState' }, (response) => {
  if (response) {
    toggle.checked = response.enabled;
    updateStatusText(response.enabled);
  }
});

// Handle toggle changes
toggle.addEventListener('change', () => {
  chrome.runtime.sendMessage({ type: 'toggleEnabled' }, (response) => {
    if (response) {
      updateStatusText(response.enabled);
    }
  });
});

function updateStatusText(enabled) {
  if (enabled) {
    status.textContent = 'AI results are being filtered';
    status.className = 'status enabled';
  } else {
    status.textContent = 'AI results are shown';
    status.className = 'status disabled';
  }
}
