# Noir Guard Autofill Extension

A secure browser extension that enables autofill functionality for the Noir Guard password manager.

## Features

- **Secure Autofill**: Automatically fills login forms with credentials from your Noir Guard vault
- **Domain Matching**: Only shows credentials that match the current website's domain
- **Clipboardless Filling**: Directly fills forms without using the clipboard for enhanced security
- **Timeout Auto-Clear**: Automatically clears filled passwords after 30 seconds
- **Vault Integration**: Seamlessly communicates with your Noir Guard vault

## Installation

### Development Setup

1. **Build the Extension**
   ```bash
   # The extension files are ready in the extension/ directory
   ```

2. **Load in Chrome/Edge**
   - Open `chrome://extensions/`
   - Enable "Developer mode" (toggle in top right)
   - Click "Load unpacked"
   - Select the `extension/` directory

3. **Load in Firefox**
   - Open `about:debugging`
   - Click "This Firefox" → "Load Temporary Add-on"
   - Select `extension/manifest.json`

### Production Build

For production deployment, you'll need to:
1. Create proper icon files (16x16, 48x48, 128x128 PNG)
2. Update manifest.json with proper extension ID
3. Package and sign the extension for the respective stores

## Usage

1. **Unlock Your Vault**: Open Noir Guard in a browser tab and unlock your vault
2. **Navigate to Login Page**: Go to any website with a login form
3. **Click Extension Icon**: Click the Noir Guard extension icon in your browser toolbar
4. **Select Credential**: Choose the appropriate credential from the list
5. **Autofill**: Click "Autofill" to fill the form securely

## Security Features

- **Origin Validation**: Only communicates with the same-origin Noir Guard app
- **No Clipboard Usage**: Direct form filling prevents clipboard snooping
- **Timeout Clearing**: Filled passwords are automatically cleared after 30 seconds
- **Domain Verification**: Credentials are matched against website domains
- **Encrypted Communication**: All data remains encrypted in transit

## Architecture

### Files

- `manifest.json` - Extension configuration and permissions
- `background.js` - Service worker handling extension logic
- `content.js` - Content script for web pages (detects forms)
- `noir-guard-bridge.js` - Content script for Noir Guard app (communication bridge)
- `popup.html/popup.js` - Extension popup UI

### Communication Flow

1. User clicks extension popup on a login page
2. Popup requests credentials for current domain from background script
3. Background script forwards request to Noir Guard app via content bridge
4. Noir Guard app responds with matching credentials
5. Background script sends credentials to content script for autofill
6. Content script fills the form and schedules auto-clear

## Development

### Testing

1. Start Noir Guard development server: `npm run dev`
2. Load extension in browser
3. Create test credentials in Noir Guard
4. Test autofill on various websites

### Debugging

- Use browser dev tools to inspect extension background page
- Check console logs in both extension and Noir Guard app
- Use `chrome://extensions/` to reload extension during development

## Permissions

The extension requires these permissions:

- `activeTab` - Access current tab for form detection
- `storage` - Store extension settings
- `scripting` - Inject content scripts
- `host_permissions` - Access web pages for autofill

## Browser Support

- Chrome 88+
- Edge 88+
- Firefox 109+ (with Manifest V3 support)

## Contributing

1. Follow the existing code style
2. Add proper error handling
3. Test security implications of changes
4. Update documentation for new features