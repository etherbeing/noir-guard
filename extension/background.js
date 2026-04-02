// Noir Guard Autofill Background Service Worker
// Handles communication between content scripts and the main app

class NoirGuardAutofill {
  constructor() {
    this.vaultUrl = null;
    this.init();
  }

  init() {
    // Listen for messages from content scripts and popup
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      this.handleMessage(request, sender, sendResponse);
      return true; // Keep message channel open for async responses
    });

    // Listen for tab updates to detect Noir Guard app
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (changeInfo.status === 'complete' && tab.url) {
        this.checkForNoirGuardApp(tab);
      }
    });

    // Check existing tabs for Noir Guard app
    chrome.tabs.query({}, (tabs) => {
      tabs.forEach(tab => {
        if (tab.url) {
          this.checkForNoirGuardApp(tab);
        }
      });
    });
  }

  checkForNoirGuardApp(tab) {
    // Check if this tab contains the Noir Guard app
    if (tab.url.includes('localhost') || tab.url.includes('noir-guard')) {
      this.vaultUrl = tab.url;
      console.log('Noir Guard app detected:', tab.url);
    }
  }

  async handleMessage(request, sender, sendResponse) {
    try {
      switch (request.action) {
        case 'getCredentials':
          const credentials = await this.getCredentialsForDomain(request.domain);
          sendResponse({ credentials });
          break;

        case 'unlockVault':
          const unlocked = await this.unlockVault(request.passphrase);
          sendResponse({ unlocked });
          break;

        case 'autofillCredential':
          await this.autofillCredential(request.credentialId, sender.tab.id);
          sendResponse({ success: true });
          break;

        default:
          sendResponse({ error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Background script error:', error);
      sendResponse({ error: error.message });
    }
  }

  async getCredentialsForDomain(domain) {
    const noirGuardTab = await this.findNoirGuardTab();
    if (!noirGuardTab) {
      throw new Error('Noir Guard app not found. Please open the app in a browser tab.');
    }

    return new Promise((resolve, reject) => {
      const requestId = Date.now().toString();

      const messageListener = (message) => {
        if (message.type === 'EXTENSION_RESPONSE' && message.requestId === requestId) {
          chrome.runtime.onMessage.removeListener(messageListener);
          if (message.error) {
            reject(new Error(message.error));
          } else {
            resolve(message.credentials || []);
          }
        }
      };

      chrome.runtime.onMessage.addListener(messageListener);

      // Send message to Noir Guard tab
      chrome.tabs.sendMessage(noirGuardTab.id, {
        type: 'EXTENSION_REQUEST',
        requestId,
        action: 'getCredentialsForDomain',
        domain
      });

      // Timeout after 10 seconds
      setTimeout(() => {
        chrome.runtime.onMessage.removeListener(messageListener);
        reject(new Error('Request timeout'));
      }, 10000);
    });
  }

  async unlockVault(passphrase) {
    const noirGuardTab = await this.findNoirGuardTab();
    if (!noirGuardTab) {
      throw new Error('Noir Guard app not found. Please open the app in a browser tab.');
    }

    // For now, just check if the vault is already unlocked
    // In a real implementation, this would trigger the unlock process
    return true;
  }

  async autofillCredential(credentialId, tabId) {
    const noirGuardTab = await this.findNoirGuardTab();
    if (!noirGuardTab) {
      throw new Error('Noir Guard app not found');
    }

    return new Promise((resolve, reject) => {
      const requestId = Date.now().toString();

      const messageListener = (message) => {
        if (message.type === 'EXTENSION_RESPONSE' && message.requestId === requestId) {
          chrome.runtime.onMessage.removeListener(messageListener);
          if (message.error) {
            reject(new Error(message.error));
          } else {
            // Now send the credential to the content script for autofill
            chrome.tabs.sendMessage(tabId, {
              action: 'autofill',
              credential: message.credential
            });
            resolve(true);
          }
        }
      };

      chrome.runtime.onMessage.addListener(messageListener);

      // Request credential from Noir Guard
      chrome.tabs.sendMessage(noirGuardTab.id, {
        type: 'EXTENSION_REQUEST',
        requestId,
        action: 'getCredential',
        credentialId
      });

      // Timeout after 10 seconds
      setTimeout(() => {
        chrome.runtime.onMessage.removeListener(messageListener);
        reject(new Error('Request timeout'));
      }, 10000);
    });
  }

  async findNoirGuardTab() {
    const tabs = await chrome.tabs.query({});
    return tabs.find(tab =>
      tab.url && (
        tab.url.includes('localhost') ||
        tab.url.includes('noir-guard') ||
        tab.url.includes('127.0.0.1')
      )
    );
  }
}

// Initialize the background service
new NoirGuardAutofill();