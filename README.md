# Grammatik Solve

A Chrome Manifest V3 extension that adds a floating **Solve** button to grammatik.dk and grammatip.com. When clicked, it collects page instructions and context, visible answer fields, field labels, and each native dropdown's own options. It asks the OpenAI API to classify and solve the exercise, then fills supported fields. It does not submit the exercise.

## Install in Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Choose **Load unpacked** and select this `grammatik-solve` folder.
4. Open the extension's **Details** page and choose **Extension options**.
5. Add your OpenAI API key and save. API usage may incur charges.
6. Reload the exercise page.

The API key is stored in Chrome's local extension storage. Page text, answer-field context, and dropdown choices are sent to OpenAI when you click Solve. Introduction content linked with `aria-controls` or present near an introduction button is included when available. The extension does not click page controls because their handlers could submit or navigate away. Review answers before submitting. Custom scripted controls and introduction content that is loaded only after clicking may need additional site-compatible detection.
