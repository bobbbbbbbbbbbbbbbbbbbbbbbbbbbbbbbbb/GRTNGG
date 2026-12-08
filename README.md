# Grammatik Solve

A Chrome Manifest V3 extension that adds a floating **Solve** button to grammatik.dk and grammatip.com. When clicked, it collects visible answer fields and nearby exercise text, asks the OpenAI API for short answers, and fills the fields. It does not submit the exercise.

## Install in Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Choose **Load unpacked** and select this `grammatik-solve` folder.
4. Open the extension's **Details** page and choose **Extension options**.
5. Add your OpenAI API key and save. API usage may incur charges.
6. Reload the exercise page.

The API key is stored in Chrome's local extension storage. The page's exercise text and nearby instructions are sent to OpenAI when you click Solve. Review the answers before submitting. If the site changes its page structure, automatic field detection may need adjustment.
