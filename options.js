const keyInput = document.getElementById('apiKey');
const modelInput = document.getElementById('model');
const status = document.getElementById('status');
chrome.storage.local.get(['apiKey', 'model']).then(({ apiKey, model }) => {
  keyInput.value = apiKey || '';
  modelInput.value = model || 'gpt-4o-mini';
});
document.getElementById('save').addEventListener('click', async () => {
  await chrome.storage.local.set({ apiKey: keyInput.value.trim(), model: modelInput.value.trim() || 'gpt-4o-mini' });
  status.textContent = 'Settings saved in this browser.';
});
