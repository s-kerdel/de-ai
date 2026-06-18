// Allowed message types
const MESSAGE_TYPES = Object.freeze({
  TOGGLE_ENABLED: 'toggleEnabled',
  GET_STATE: 'getState'
});

// Search engine configurations
// aiParams: URL parameters to add/remove for disabling AI features
// queryParam: only used for engines that need -ai appended to query
const SEARCH_ENGINES = {
  google: {
    patterns: [/^https:\/\/www\.google\.[a-z.]+\/search/],
    aiParams: { udm: '14' }
  },
  bing: {
    patterns: [/^https:\/\/www\.bing\.com\/search/],
    queryParam: 'q' // Bing uses -ai query operator
  },
  brave: {
    patterns: [/^https:\/\/search\.brave\.com\/search/],
    aiParams: { summary: '0' }
  },
  duckduckgo: {
    patterns: [/^https:\/\/duckduckgo\.com\//],
    aiParams: { assist: 'false', kbe: '0', kbg: '-1' }
  },
  yahoo: {
    patterns: [/^https:\/\/search\.yahoo\.com\/search/],
    queryParam: 'p' // Yahoo uses -ai query operator (no known URL param)
  }
  // Ecosia: handled via content script setting localStorage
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

// Modify search URL based on enabled state
function modifySearchUrl(url, enabled) {
  for (const [engine, config] of Object.entries(SEARCH_ENGINES)) {
    for (const pattern of config.patterns) {
      if (pattern.test(url)) {
        try {
          const urlObj = new URL(url);

          // Engines with specific AI-disabling parameters
          if (config.aiParams) {
            const params = config.aiParams;
            const paramKeys = Object.keys(params);

            // Check if all AI params are already set
            const hasAllParams = paramKeys.every(
              key => urlObj.searchParams.get(key) === params[key]
            );

            if (enabled && !hasAllParams) {
              for (const [key, value] of Object.entries(params)) {
                urlObj.searchParams.set(key, value);
              }
              return urlObj.toString();
            }
            if (!enabled && hasAllParams) {
              for (const key of paramKeys) {
                urlObj.searchParams.delete(key);
              }
              return urlObj.toString();
            }
            return null;
          }

          // Engines using -ai query operator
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

// Engines that use cookies/localStorage (need cookie set + page reload)
const CONTENT_SCRIPT_ENGINES = [
  { pattern: /^https:\/\/www\.ecosia\.org\//, engine: 'ecosia' },
  { pattern: /^https:\/\/search\.brave\.com\//, engine: 'brave' },
  { pattern: /^https:\/\/duckduckgo\.com\//, engine: 'duckduckgo' }
];

// Check if URL is for an engine that uses content scripts
function getContentScriptEngine(url) {
  const match = CONTENT_SCRIPT_ENGINES.find(e => e.pattern.test(url));
  return match ? match.engine : null;
}

// Set cookies for engines that need them (called from background to avoid race conditions)
async function setEngineCookies(engine, deAiEnabled) {
  const oneYear = 365 * 24 * 60 * 60; // seconds

  if (engine === 'brave') {
    await chrome.cookies.set({
      url: 'https://search.brave.com',
      name: 'summarizer',
      value: deAiEnabled ? '0' : '1',
      path: '/',
      secure: true,
      sameSite: 'lax',
      expirationDate: Math.floor(Date.now() / 1000) + oneYear
    });
  }

  if (engine === 'ecosia') {
    await chrome.cookies.set({
      url: 'https://www.ecosia.org',
      name: 'ECNOAI',
      value: deAiEnabled ? 'true' : 'false',
      domain: '.ecosia.org',
      path: '/',
      expirationDate: Math.floor(Date.now() / 1000) + oneYear
    });
    await chrome.cookies.set({
      url: 'https://www.ecosia.org',
      name: 'ECAIO',
      value: deAiEnabled ? 'false' : 'true',
      domain: '.ecosia.org',
      path: '/',
      expirationDate: Math.floor(Date.now() / 1000) + oneYear
    });
  }

  if (engine === 'duckduckgo') {
    if (deAiEnabled) {
      await chrome.cookies.set({
        url: 'https://duckduckgo.com',
        name: 'be',
        value: '0',
        path: '/',
        secure: true,
        sameSite: 'lax',
        expirationDate: Math.floor(Date.now() / 1000) + oneYear
      });
      await chrome.cookies.set({
        url: 'https://duckduckgo.com',
        name: 'bg',
        value: '-1',
        path: '/',
        secure: true,
        sameSite: 'lax',
        expirationDate: Math.floor(Date.now() / 1000) + oneYear
      });
      await chrome.cookies.set({
        url: 'https://duckduckgo.com',
        name: 'bj',
        value: '1',
        path: '/',
        secure: true,
        sameSite: 'lax',
        expirationDate: Math.floor(Date.now() / 1000) + oneYear
      });
    } else {
      await chrome.cookies.set({
        url: 'https://duckduckgo.com',
        name: 'be',
        value: '3',
        path: '/',
        secure: true,
        sameSite: 'lax',
        expirationDate: Math.floor(Date.now() / 1000) + oneYear
      });
      await chrome.cookies.set({
        url: 'https://duckduckgo.com',
        name: 'bg',
        value: '1',
        path: '/',
        secure: true,
        sameSite: 'lax',
        expirationDate: Math.floor(Date.now() / 1000) + oneYear
      });
      await chrome.cookies.set({
        url: 'https://duckduckgo.com',
        name: 'bj',
        value: '-1',
        path: '/',
        secure: true,
        sameSite: 'lax',
        expirationDate: Math.floor(Date.now() / 1000) + oneYear
      });
    }
  }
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
          const engine = getContentScriptEngine(tab.url);
          if (engine) {
            // Set cookies first, then reload to avoid race condition
            await setEngineCookies(engine, newState);
            await chrome.tabs.reload(tab.id);
          } else {
            const modifiedUrl = modifySearchUrl(tab.url, newState);
            if (modifiedUrl) {
              await chrome.tabs.update(tab.id, { url: modifiedUrl });
            }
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
