// Allowed message types
const MESSAGE_TYPES = Object.freeze({
  TOGGLE_ENABLED: 'toggleEnabled',
  GET_STATE: 'getState'
});

// Search engine configurations
const SEARCH_ENGINES = {
  google: {
    patterns: [/^https:\/\/www\.google\.[a-z.]+\/search/],
    queryParam: 'q'
  },
  bing: {
    patterns: [/^https:\/\/www\.bing\.com\/search/],
    queryParam: 'q'
  },
  brave: {
    patterns: [/^https:\/\/search\.brave\.com\/search/],
    queryParam: 'q'
  },
  duckduckgo: {
    patterns: [/^https:\/\/duckduckgo\.com\//],
    queryParam: 'q'
  },
  yahoo: {
    patterns: [/^https:\/\/search\.yahoo\.com\/search/],
    queryParam: 'p'
  },
  ecosia: {
    patterns: [/^https:\/\/www\.ecosia\.org\/search/],
    queryParam: 'q'
  }
};

// Initialize extension state on install
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    await chrome.storage.local.set({ enabled: true });
  }
  await updateIcon();
});

// Update icon on startup
chrome.runtime.onStartup.addListener(updateIcon);

// Listen for navigation events
chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId !== 0) return;

  const { enabled } = await chrome.storage.local.get('enabled');
  const modifiedUrl = modifySearchUrl(details.url, enabled ?? true);

  if (modifiedUrl) {
    chrome.tabs.update(details.tabId, { url: modifiedUrl });
  }
});

// Modify search URL to append or strip -ai based on enabled state
function modifySearchUrl(url, enabled) {
  for (const config of Object.values(SEARCH_ENGINES)) {
    for (const pattern of config.patterns) {
      if (pattern.test(url)) {
        try {
          const urlObj = new URL(url);
          const query = urlObj.searchParams.get(config.queryParam);
          if (!query) return null;

          if (enabled && !hasAiFilter(query)) {
            urlObj.searchParams.set(config.queryParam, query + ' -ai');
            return urlObj.toString();
          }
          if (!enabled && hasAiFilter(query)) {
            urlObj.searchParams.set(config.queryParam, stripAiFilter(query));
            return urlObj.toString();
          }
        } catch (e) {
          console.error('Error parsing URL:', e);
        }
        return null;
      }
    }
  }
  return null;
}

// Check if query has -ai filter (standalone term)
function hasAiFilter(query) {
  return /(?:^|\s)-ai(?:\s|$)/i.test(query);
}

// Remove -ai filter from query
function stripAiFilter(query) {
  return query.replace(/(?:^|\s)-ai(?:\s|$)/gi, ' ').trim();
}

// Update the extension icon based on state
async function updateIcon() {
  const { enabled } = await chrome.storage.local.get('enabled');
  const iconState = (enabled ?? true) ? 'enabled' : 'disabled';

  await chrome.action.setIcon({
    path: {
      16: `icons/icon-${iconState}-16.png`,
      48: `icons/icon-${iconState}-48.png`,
      128: `icons/icon-${iconState}-128.png`
    }
  });
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== 'string') {
    return false;
  }

  if (message.type === MESSAGE_TYPES.TOGGLE_ENABLED) {
    chrome.storage.local.get('enabled', async ({ enabled }) => {
      const newState = !enabled;
      await chrome.storage.local.set({ enabled: newState });
      await updateIcon();

      // Update current tab if it's a search page
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab?.url) {
          const modifiedUrl = modifySearchUrl(tab.url, newState);
          if (modifiedUrl) {
            await chrome.tabs.update(tab.id, { url: modifiedUrl });
          }
        }
      } catch (e) {
        console.error('Error updating current tab:', e);
      }

      sendResponse({ enabled: newState });
    });
    return true;
  }

  if (message.type === MESSAGE_TYPES.GET_STATE) {
    chrome.storage.local.get('enabled', ({ enabled }) => {
      sendResponse({ enabled: enabled ?? true });
    });
    return true;
  }
});
