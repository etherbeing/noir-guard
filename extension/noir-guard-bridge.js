// Noir Guard App Content Script
// Bridges communication between browser extension and the Noir Guard React app

class NoirGuardBridge {
  constructor() {
    this.init();
  }

  init() {
    // Listen for messages from the extension background script
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      // Forward the request to the React app
      window.postMessage(request, window.location.origin);

      // Listen for response from React app
      const responseListener = (event) => {
        if (event.origin === window.location.origin && event.data.type === 'EXTENSION_RESPONSE') {
          // Forward response back to extension
          sendResponse(event.data);
          window.removeEventListener('message', responseListener);
        }
      };

      window.addEventListener('message', responseListener);

      // Keep message channel open
      return true;
    });
  }
}

// Initialize bridge
new NoirGuardBridge();