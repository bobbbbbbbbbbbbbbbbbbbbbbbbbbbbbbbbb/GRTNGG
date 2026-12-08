(() => {
  if (document.getElementById('grammatik-solve-widget')) return;

  const widget = document.createElement('div');
  widget.id = 'grammatik-solve-widget';
  widget.innerHTML = '<button id="grammatik-solve-button" type="button">Solve</button><div id="grammatik-solve-status" role="status"></div>';
  document.documentElement.appendChild(widget);
  const button = widget.querySelector('button');
  const status = widget.querySelector('[role=status]');

  function setStatus(message) {
    status.textContent = message;
    status.style.display = 'block';
  }

  function fieldContext(field) {
    const row = field.closest('label, li, tr, [class*="question" i], [class*="task" i], p, div');
    return (row || field.parentElement || document.body).innerText.replace(/\s+/g, ' ').trim().slice(0, 700);
  }

  function findFields() {
    const candidates = [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea, [contenteditable=true]')];
    return candidates.filter(el => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 8 && r.height > 8 && s.visibility !== 'hidden' && s.display !== 'none' && !el.disabled && !el.readOnly;
    });
  }

  async function solve() {
    button.disabled = true;
    button.textContent = 'Solving…';
    try {
      const fields = findFields();
      if (!fields.length) throw new Error('I could not find any visible answer fields on this page.');
      const exercise = fields.map((field, i) => ({ number: i + 1, context: fieldContext(field) }));
      const { apiKey, model } = await chrome.storage.local.get(['apiKey', 'model']);
      if (!apiKey) throw new Error('Add your AI API key in the extension settings first (right-click the extension icon → Options).');

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: model || 'gpt-4o-mini',
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: 'You solve the grammar exercise shown in each context. Return only a JSON object with an answers array in the same order. Each item must be the exact short text to enter in that blank. If the task gives a choice, choose the grammatically correct option. Preserve the language of the exercise.' },
            { role: 'user', content: JSON.stringify(exercise) }
          ]
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || `AI request failed (${response.status}).`);
      const parsed = JSON.parse(result.choices?.[0]?.message?.content || '{}');
      const answers = parsed.answers;
      if (!Array.isArray(answers) || answers.length !== fields.length) throw new Error('The AI response did not match the number of blanks. No fields were changed.');

      fields.forEach((field, i) => {
        const answer = typeof answers[i] === 'string' ? answers[i] : answers[i]?.answer;
        if (typeof answer !== 'string') throw new Error(`Answer ${i + 1} was not usable. No fields were changed.`);
      });
      fields.forEach((field, i) => {
        const answer = typeof answers[i] === 'string' ? answers[i] : answers[i].answer;
        if (field.isContentEditable) field.textContent = answer;
        else {
          const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set;
          if (setter) setter.call(field, answer); else field.value = answer;
          field.dispatchEvent(new Event('input', { bubbles: true }));
          field.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
      setStatus(`Filled ${fields.length} answer${fields.length === 1 ? '' : 's'}. Review them before submitting.`);
    } catch (error) {
      setStatus(error.message || 'Something went wrong while solving this exercise.');
    } finally {
      button.disabled = false;
      button.textContent = 'Solve';
    }
  }
  button.addEventListener('click', solve);
})();
