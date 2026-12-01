(() => {
  'use strict';

  const panel = document.getElementById('freePractice');
  const progress = document.getElementById('freePracticeProgress');
  const question = document.getElementById('freePracticeQuestion');
  const draft = document.getElementById('freePracticeDraft');
  const answer = document.getElementById('freePracticeAnswer');
  const ratings = document.getElementById('freePracticeRatings');
  const status = document.getElementById('freePracticeStatus');
  let note = null;
  let exercises = [];
  let state = null;

  function parse(text) {
    const found = [];
    const seen = new Set();
    let current = null;
    let inAnswers = false;
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      const heading = line.match(/^#{2,3}\s+(.+)$/);
      if (heading) {
        inAnswers = /respuestas comentadas/i.test(heading[1]);
        if (/^##\s/.test(line)) current = null;
      }
      const questionMatch = line.match(/^\*\*(E\d{1,2})\s+[—-][^*]*\*\*\s*(.+)$/i);
      if (questionMatch) {
        const id = questionMatch[1].toUpperCase();
        current = { id, text: questionMatch[2], expected: '', explanation: '' };
        if (!seen.has(id)) { found.push(current); seen.add(id); }
        continue;
      }
      const headed = line.match(/^###\s+([\w-]+-Q\d+)\b/i);
      if (headed) {
        current = { id: headed[1], text: '', expected: '', explanation: '' };
        if (!seen.has(current.id)) { found.push(current); seen.add(current.id); }
        continue;
      }
      if (current) {
        const stem = line.match(/^\*\*Pregunta:\*\*\s*(.+)$/i);
        const expected = line.match(/^\*\*Respuesta esperada:\*\*\s*(.+)$/i);
        const explanation = line.match(/^\*\*Explicaci[oó]n:\*\*\s*(.+)$/i);
        if (stem) current.text = stem[1];
        if (expected) current.expected = expected[1];
        if (explanation) current.explanation = explanation[1];
      }
      if (inAnswers) {
        const row = line.match(/^\|\s*(E\d{1,2})\s*\|\s*(.*?)\s*\|$/i);
        if (row) {
          const item = found.find(candidate => candidate.id === row[1].toUpperCase());
          if (item) item.expected = row[2];
        }
      }
    }
    return found.filter(item => item.text && item.expected);
  }

  function storageKey() { return `noa-free-practice:v1:${note.id}`; }

  function persist() {
    try {
      localStorage.setItem(storageKey(), JSON.stringify(state));
      status.textContent = 'Borrador guardado en este dispositivo.';
    } catch {
      status.textContent = 'No se pudo guardar el borrador en este dispositivo.';
    }
  }

  function render() {
    const item = exercises[state.index];
    panel.style.display = '';
    progress.textContent = `${note.title} · ${state.index + 1} de ${exercises.length} · ${item.id}`;
    question.textContent = item.text;
    draft.value = state.drafts[item.id] || '';
    answer.textContent = `Respuesta comentada: ${item.expected}${item.explanation ? '\n' + item.explanation : ''}`;
    answer.hidden = !state.revealed[item.id];
    ratings.hidden = answer.hidden;
    document.getElementById('freePracticePrevious').disabled = state.index === 0;
    document.getElementById('freePracticeNext').disabled = state.index === exercises.length - 1;
    status.textContent = state.ratings[item.id] ? `Autoevaluación: ${state.ratings[item.id]}.` : '';
  }

  document.getElementById('freePracticeStart').addEventListener('click', () => {
    note = db.notes.find(item => item.id === document.getElementById('noteSelect').value);
    if (!note) { status.textContent = 'Selecciona un apunte guardado.'; panel.style.display = ''; return; }
    exercises = parse(note.text);
    if (!exercises.length) {
      state = null;
      panel.style.display = '';
      progress.textContent = '';
      question.textContent = 'Este apunte no contiene ejercicios de respuesta libre con una clave identificable.';
      draft.hidden = true;
      answer.hidden = true;
      ratings.hidden = true;
      document.getElementById('freePracticeReveal').disabled = true;
      document.getElementById('freePracticePrevious').disabled = true;
      document.getElementById('freePracticeNext').disabled = true;
      return;
    }
    draft.hidden = false;
    document.getElementById('freePracticeReveal').disabled = false;
    try { state = JSON.parse(localStorage.getItem(storageKey())) || null; } catch { state = null; }
    if (!state || !Number.isInteger(state.index) || state.index < 0 || state.index >= exercises.length ||
      !state.drafts || !state.revealed || !state.ratings) {
      state = { index: 0, drafts: {}, revealed: {}, ratings: {} };
    }
    render();
  });

  draft.addEventListener('input', () => {
    if (!state) return;
    state.drafts[exercises[state.index].id] = draft.value;
    persist();
  });
  document.getElementById('freePracticeReveal').addEventListener('click', () => {
    if (!state) return;
    state.revealed[exercises[state.index].id] = true;
    persist();
    render();
  });
  for (const [id, movement] of [['freePracticePrevious', -1], ['freePracticeNext', 1]]) {
    document.getElementById(id).addEventListener('click', () => {
      if (!state) return;
      state.index = Math.max(0, Math.min(exercises.length - 1, state.index + movement));
      persist();
      render();
    });
  }
  ratings.addEventListener('click', event => {
    const rating = event.target.closest('[data-free-rating]')?.dataset.freeRating;
    if (!state || !rating || !state.revealed[exercises[state.index].id]) return;
    state.ratings[exercises[state.index].id] = rating;
    persist();
    render();
  });
  window.NOA_FREE_RESPONSE_PRACTICE = { parse };
})();
