import { broadcastResponseToMainFrame } from '@azure/msal-browser/redirect-bridge';

broadcastResponseToMainFrame().catch(() => {
  document.getElementById('msg').textContent = 'You can close this window and go back to Rheo.';
});
