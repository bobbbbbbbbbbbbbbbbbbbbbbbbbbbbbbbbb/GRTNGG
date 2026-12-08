(() => {
  if (document.getElementById('grammatik-solve-widget')) return;

  const widget = document.createElement('div');
  widget.id = 'grammatik-solve-widget';
  widget.innerHTML = '<button id="grammatik-solve-button" type="button">Solve</button><div id="grammatik-solve-status" role="status"></div>';
  document.documentElement.appendChild(widget);
  const button = widget.querySelector('button');
  const status = widget.querySelector('[role=status]');
  const isVisible = el => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 8 && r.height > 8 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const clean = value => (value || '').replace(/\s+/g, ' ').trim();

  function setStatus(message) {
    status.textContent = message;
    status.style.display = 'block';
  }

  async function getPageContext() {
    const intro = [];
    const triggers = [...document.querySelectorAll('button, [role="button"], a')].filter(el => /^(vis introduktion|show introduction)$/i.test(clean(el.innerText || el.getAttribute('aria-label'))));
    for (const trigger of triggers) {
      const controlled = (trigger.getAttribute('aria-controls') || '').split(/\s+/).filter(Boolean).map(id => document.getElementById(id)).filter(Boolean);
      const nearby = trigger.closest('section, article, [class*="intro" i], [class*="instruction" i]') || trigger.parentElement;
      let text = clean([...controlled, nearby].filter(Boolean).map(el => el.innerText || el.textContent).join(' '));
      const alreadyOpen = trigger.getAttribute('aria-expanded') === 'true' || controlled.some(isVisible);
      // Open only the explicitly labeled introduction control. A native submit button is
      // never clicked; the known introduction button on these exercise pages is a UI toggle.
      const nativeButton = trigger.tagName === 'BUTTON';
      const safeButton = nativeButton && (trigger.type !== 'submit' || !trigger.form);
      const customButton = trigger.getAttribute('role') === 'button' && !trigger.closest('form');
      if (!alreadyOpen && (safeButton || customButton)) {
        trigger.click();
        await new Promise(resolve => setTimeout(resolve, 180));
        const revealed = [...document.querySelectorAll('[role="dialog"], dialog, [aria-modal="true"], [class*="intro" i], [class*="introduction" i]')]
          .filter(isVisible).map(el => clean(el.innerText || el.textContent)).filter(Boolean);
        text = clean([text, ...revealed].join(' '));
      }
      if (text) intro.push({ trigger: clean(trigger.innerText || trigger.getAttribute('aria-label')), content: text.slice(0, 5000) });
    }
    const visibleText = clean([...document.body.children].filter(el => el !== widget).map(el => el.innerText || el.textContent).join(' ')).slice(0, 18000);
    return { pageText: visibleText, introductions: intro };
  }

  function fieldContext(field, number) {
    const answerSelector = 'input:not([type=hidden]):not([type=checkbox]):not([type=submit]):not([type=button]):not([type=reset]):not([type=radio]), textarea, select, [contenteditable=true]';
    let row = field.parentElement;
    let candidate = row;
    for (let el = field.parentElement; el && el !== document.body; el = el.parentElement) {
      const text = clean(el.innerText || el.textContent);
      const answerCount = el.querySelectorAll(answerSelector).length + (el.matches(answerSelector) ? 1 : 0);
      if (text.length >= 20 && text.length <= 700 && answerCount === 1) {
        candidate = el;
        break;
      }
      if (text.length > 700) break;
      candidate = el;
    }
    row = candidate || field.parentElement || document.body;

    // Clone only the local item and put a marker exactly where this answer belongs.
    // This preserves the words before and after the blank and avoids giving every box
    // the same truncated paragraph when a page groups many questions in one container.
    const path = [];
    for (let node = field; node && node !== row; node = node.parentNode) {
      const parent = node.parentNode;
      if (!parent) break;
      path.unshift([...parent.childNodes].indexOf(node));
    }
    const clone = row.cloneNode(true);
    let clonedField = clone;
    for (const childIndex of path) clonedField = clonedField?.childNodes?.[childIndex];
    if (clonedField?.parentNode) clonedField.parentNode.replaceChild(document.createTextNode(` ⟦ANSWER ${number}⟧ `), clonedField);
    const text = clean(clone.innerText || clone.textContent);
    const markerIndex = text.indexOf(`⟦ANSWER ${number}⟧`);
    if (markerIndex < 0) return text.slice(0, 900);
    // Keep the text immediately before the marker even for the last item in a
    // large container; truncating from the start loses its sentence position.
    return text.slice(Math.max(0, markerIndex - 600), Math.min(text.length, markerIndex + 250));
  }

  function isSentenceInitial(itemText, number) {
    const marker = `⟦ANSWER ${number}⟧`;
    const markerIndex = itemText.indexOf(marker);
    if (markerIndex < 0) return false;
    const prefix = itemText.slice(0, markerIndex);
    const afterBoundary = prefix.split(/[.!?…]+/u).pop() || '';
    const targetPrefix = afterBoundary.replace(/^\s*(?:[-–—:]\s*)+/u, '').trim();
    return targetPrefix.length === 0;
  }

  function capitalizeSentenceStart(answer) {
    return answer.replace(/^(\s*["'“‘([{¿¡«]*)(\p{Ll})/u, (_match, leading, firstLetter) => leading + firstLetter.toUpperCase());
  }

  function findFields() {
    const selector = 'input:not([type=hidden]):not([type=checkbox]):not([type=submit]):not([type=button]):not([type=reset]):not([type=radio]), textarea, select, [contenteditable=true]';
    return [...document.querySelectorAll(selector)].filter(el => el !== button && !widget.contains(el) && isVisible(el) && !el.disabled && !el.readOnly && !el.closest('[aria-hidden="true"]'));
  }

  function describeField(field, index) {
    const tag = field.tagName.toLowerCase();
    const options = tag === 'select' ? [...field.options].filter(o => !o.disabled).map(o => ({ value: o.value, text: clean(o.textContent) })) : [];
    const label = field.labels ? [...field.labels].map(l => clean(l.innerText || l.textContent)).join(' ') : '';
    const itemTextWithBlank = fieldContext(field, index + 1);
    return {
      number: index + 1,
      kind: tag === 'select' ? 'dropdown' : field.isContentEditable ? 'editable text' : tag === 'textarea' ? 'text area' : 'text input',
      itemTextWithBlank,
      sentenceInitial: isSentenceInitial(itemTextWithBlank, index + 1),
      label,
      placeholder: field.getAttribute('placeholder') || '',
      currentValue: tag === 'select' ? (field.selectedOptions[0]?.textContent || '') : (field.value || field.innerText || ''),
      options
    };
  }

  async function solve() {
    button.disabled = true;
    button.textContent = 'Solving…';
    try {
      const fields = findFields();
      if (!fields.length) throw new Error('I could not find any visible answer fields on this page.');
      const pageContext = await getPageContext();
      const exercise = { website: location.hostname, title: clean(document.title), context: pageContext, answerFields: fields.map(describeField) };
      const { apiKey, model } = await chrome.storage.local.get(['apiKey', 'model']);
      if (!apiKey) throw new Error('Add your AI API key in the extension settings first (right-click the extension icon → Options).');

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: model || 'gpt-4o-mini', temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: `You are a language-exercise solver. Complete these stages in order within this one request:
1. Analyze the entire exercise before answering: identify subject, source/target language, exercise type, what the instruction asks the student to do, rules/examples, and answer format. Use the introduction and all visible notes.
2. Analyze EACH numbered field independently. The itemTextWithBlank value marks the exact box position with ⟦ANSWER N⟧. Read the complete local sentence around that marker, then connect it to the overall task and rules. Do not assume all boxes ask the same thing if their local context differs.
3. Generate an answer that fits only that marked box. For translation, translate the cue into the target language, rather than copying the source. Apply inflection and capitalization using sentence position and grammar. The sentenceInitial field is computed from the exact text before the blank and is a capitalization instruction: when true, capitalize the answer's first letter. For German, capitalize nouns, sentence starts, formal Sie/Ihnen/Ihr, and contextually substantivized words. Ordinary German pronouns are lowercase inside a sentence (for example, "Muss ich ...?") and uppercase when they begin a sentence ("Ich ..."). For dropdowns, select an exact enabled option supplied for that field. For conjugation use subject and tense; for word order use the requested full order; for blanks return only the missing text.
4. Verify each answer against the exact local sentence, the instruction, and displayed rules/examples. If a box's purpose is ambiguous, use the introduction, neighboring examples, and all page evidence before choosing; do not guess based on a single word.
Return JSON only with this shape: {"exercise_analysis":{"subject":"...","source_language":"...","target_language":"...","exercise_type":"...","instruction":"...","rules_used":["..."]},"answers":[{"number":1,"task":"what this particular box asks for","answer":"exact text for the box","evidence":"short page text or rule supporting it"}]}. Include one answer per field, in order. The task and evidence must refer to that specific field.` },
            { role: 'user', content: JSON.stringify(exercise) }
          ]
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || `AI request failed (${response.status}).`);
      const parsed = JSON.parse(result.choices?.[0]?.message?.content || '{}');
      const answers = parsed.answers;
      if (!parsed.exercise_analysis || !Array.isArray(parsed.exercise_analysis.rules_used) || !Array.isArray(answers) || answers.length !== fields.length) throw new Error('The AI did not return a complete exercise analysis and one answer per field. No fields were changed; try again.');

      const normalized = answers.map((item, index) => {
        const answer = typeof item === 'string' ? item : item?.answer;
        if (typeof answer !== 'string' || !answer.trim() || !item?.task || !item?.evidence || item?.number !== index + 1) throw new Error(`Answer ${index + 1} did not include a specific task analysis and supporting evidence. No fields were changed.`);
        const field = fields[index];
        const caseAdjustedAnswer = exercise.answerFields[index].sentenceInitial ? capitalizeSentenceStart(answer) : answer;
        if (field.tagName === 'SELECT') {
          const option = [...field.options].find(o => !o.disabled && (o.value === caseAdjustedAnswer || clean(o.textContent) === clean(caseAdjustedAnswer)));
          if (!option) throw new Error(`Answer ${index + 1} did not match one of that dropdown's options. No fields were changed.`);
          return option.value;
        }
        return caseAdjustedAnswer;
      });

      fields.forEach((field, i) => {
        const answer = normalized[i];
        if (field.tagName === 'SELECT') field.value = answer;
        else if (field.isContentEditable) field.textContent = answer;
        else {
          const proto = field.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
          const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
          if (setter) setter.call(field, answer); else field.value = answer;
        }
        field.focus();
        const inputEvent = typeof InputEvent === 'function'
          ? new InputEvent('input', { bubbles: true, inputType: 'insertText', data: answer })
          : new Event('input', { bubbles: true });
        field.dispatchEvent(inputEvent);
        field.dispatchEvent(new Event('change', { bubbles: true }));
        field.blur();
      });
      await new Promise(resolve => setTimeout(resolve, 160));
      const retained = fields.map((field, i) => {
        const value = field.tagName === 'SELECT' ? field.value : field.isContentEditable ? field.textContent : field.value;
        return clean(value) === clean(normalized[i]);
      });
      const retainedCount = retained.filter(Boolean).length;
      if (retainedCount !== fields.length) {
        setStatus(`The page kept ${retainedCount} of ${fields.length} answers. ${fields.length - retainedCount} field${fields.length - retainedCount === 1 ? ' did' : 's did'} not retain the answer; try again or enter those manually.`);
      } else {
        setStatus(`Analyzed ${parsed.exercise_analysis.exercise_type || 'the exercise'} and filled and verified ${fields.length} answer${fields.length === 1 ? '' : 's'}. Review them before submitting.`);
      }
    } catch (error) {
      setStatus(error.message || 'Something went wrong while solving this exercise.');
    } finally {
      button.disabled = false;
      button.textContent = 'Solve';
    }
  }
  button.addEventListener('click', solve);
})();
