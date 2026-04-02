// Noir Guard Autofill Content Script
// Detects login forms and provides autofill functionality

class NoirGuardAutofill {
  constructor() {
    this.forms = [];
    this.init();
  }

  init() {
    // Listen for messages from the extension background script
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === 'autofill') {
        this.autofillForm(request.credential);
        sendResponse({ success: true });
      }
    });

    // Detect forms on page load
    this.detectForms();

    // Listen for dynamic form additions
    const observer = new MutationObserver(() => {
      this.detectForms();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  detectForms() {
    const forms = document.querySelectorAll('form');
    const loginForms = [];

    forms.forEach((form, index) => {
      const inputs = form.querySelectorAll('input[type="text"], input[type="email"], input[type="password"]');
      const usernameFields = [];
      const passwordFields = [];

      inputs.forEach(input => {
        if (input.type === 'password') {
          passwordFields.push({
            element: input,
            name: input.name || input.id || `password-${index}`
          });
        } else if (input.type === 'text' || input.type === 'email') {
          // Check if this looks like a username/email field
          const name = (input.name || input.id || '').toLowerCase();
          if (name.includes('user') || name.includes('email') || name.includes('login')) {
            usernameFields.push({
              element: input,
              name: input.name || input.id || `username-${index}`
            });
          }
        }
      });

      if (usernameFields.length > 0 && passwordFields.length > 0) {
        loginForms.push({
          id: `form-${index}`,
          usernameFields,
          passwordFields,
          url: window.location.href,
          domain: window.location.hostname
        });
      }
    });

    this.forms = loginForms;
    return loginForms;
  }

  autofillForm(credential) {
    // Find the most likely form to autofill based on current focus or first form
    const activeElement = document.activeElement;
    let targetForm = null;

    if (activeElement && activeElement.closest('form')) {
      targetForm = activeElement.closest('form');
    } else if (this.forms.length > 0) {
      // Use the first form as fallback
      const firstFormData = this.forms[0];
      targetForm = firstFormData.usernameFields[0]?.element.closest('form') ||
                   firstFormData.passwordFields[0]?.element.closest('form');
    }

    if (!targetForm) return;

    // Find username and password fields in the target form
    const usernameInputs = targetForm.querySelectorAll('input[type="text"], input[type="email"]');
    const passwordInputs = targetForm.querySelectorAll('input[type="password"]');

    // Autofill username
    if (usernameInputs.length > 0 && credential.username) {
      usernameInputs[0].value = credential.username;
      usernameInputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      usernameInputs[0].dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Autofill password
    if (passwordInputs.length > 0 && credential.password) {
      passwordInputs[0].value = credential.password;
      passwordInputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      passwordInputs[0].dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Clear the autofilled data after 30 seconds for security
    setTimeout(() => {
      if (usernameInputs.length > 0) {
        usernameInputs[0].value = '';
        usernameInputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (passwordInputs.length > 0) {
        passwordInputs[0].value = '';
        passwordInputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      }
    }, 30000);
  }
}

// Initialize the autofill functionality
new NoirGuardAutofill();