// Noir Guard Autofill Popup Script

class NoirGuardPopup {
  constructor() {
    this.isUnlocked = false;
    this.currentDomain = '';
    this.credentials = [];
    this.init();
  }

  init() {
    this.bindEvents();
    this.checkCurrentTab();
  }

  bindEvents() {
    const unlockForm = document.getElementById('unlock-form');
    unlockForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.unlockVault();
    });
  }

  async checkCurrentTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url) {
      const url = new URL(tab.url);
      this.currentDomain = url.hostname;
      document.getElementById('domain-info').textContent = `Credentials for ${this.currentDomain}`;
    }
  }

  async unlockVault() {
    const passphrase = document.getElementById('passphrase').value;
    if (!passphrase) return;

    try {
      const response = await chrome.runtime.sendMessage({
        action: 'unlockVault',
        passphrase: passphrase
      });

      if (response.unlocked) {
        this.isUnlocked = true;
        this.showUnlockedState();
        this.loadCredentials();
      } else {
        this.showError('Failed to unlock vault');
      }
    } catch (error) {
      this.showError('Error unlocking vault: ' + error.message);
    }
  }

  showUnlockedState() {
    document.getElementById('status').className = 'status unlocked';
    document.getElementById('status').textContent = 'Vault Unlocked';
    document.getElementById('unlock-section').style.display = 'none';
    document.getElementById('credentials-section').style.display = 'block';
  }

  async loadCredentials() {
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'getCredentials',
        domain: this.currentDomain
      });

      this.credentials = response.credentials || [];
      this.renderCredentials();
    } catch (error) {
      this.showError('Error loading credentials: ' + error.message);
    }
  }

  renderCredentials() {
    const container = document.getElementById('credentials-list');

    if (this.credentials.length === 0) {
      container.innerHTML = '<div class="no-credentials">No credentials found for this domain</div>';
      return;
    }

    container.innerHTML = this.credentials.map(cred => `
      <div class="credential-item">
        <div class="credential-info">
          <div class="credential-name">${this.escapeHtml(cred.name)}</div>
          <div class="credential-username">${this.escapeHtml(cred.username)}</div>
        </div>
        <button class="autofill-btn" data-credential-id="${cred.id}">
          Autofill
        </button>
      </div>
    `).join('');

    // Bind autofill buttons
    container.querySelectorAll('.autofill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.autofillCredential(btn.dataset.credentialId);
      });
    });
  }

  async autofillCredential(credentialId) {
    try {
      await chrome.runtime.sendMessage({
        action: 'autofillCredential',
        credentialId: credentialId
      });

      // Close popup after successful autofill
      window.close();
    } catch (error) {
      this.showError('Error autofilling: ' + error.message);
    }
  }

  showError(message) {
    const status = document.getElementById('status');
    status.className = 'status locked';
    status.textContent = message;
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// Initialize popup
new NoirGuardPopup();