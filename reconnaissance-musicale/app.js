(() => {
  const form = document.getElementById('search-form');
  const queryInput = document.getElementById('query');
  const section = document.getElementById('results-section');
  const title = document.getElementById('results-title');
  const status = document.getElementById('status-message');
  const list = document.getElementById('result-list');
  const listenPanel = document.getElementById('listen-panel');
  const dialog = document.getElementById('services-dialog');
  const cacheKey = 'reconnaissance-musicale-state-v1';
  let previousSearch = '';

  function safeRead() {
    try { return JSON.parse(localStorage.getItem(cacheKey) || 'null'); }
    catch (_) { return null; }
  }
  function safeWrite(value) {
    try { localStorage.setItem(cacheKey, JSON.stringify(value)); }
    catch (_) { /* Storage may be unavailable; search remains usable. */ }
  }
  function clearResults() { list.replaceChildren(); }
  function showState(query, message, results, isError) {
    section.hidden = false;
    section.setAttribute('aria-busy', 'false');
    title.textContent = query;
    status.textContent = message;
    status.classList.toggle('error', Boolean(isError));
    clearResults();
    (results || []).forEach((item) => {
      const card = document.createElement('article');
      card.className = 'result-card';
      const link = document.createElement('a');
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = item.title || item.url;
      card.append(link);
      if (item.snippet) {
        const snippet = document.createElement('p');
        snippet.textContent = item.snippet;
        card.append(snippet);
      }
      if (item.url) {
        const address = document.createElement('div');
        address.className = 'result-url';
        address.textContent = item.url;
        card.append(address);
      }
      list.append(card);
    });
    listenPanel.hidden = false;
    safeWrite({ query, message, results: results || [], isError: Boolean(isError), savedAt: Date.now() });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const query = queryInput.value.trim();
    if (!query) return;
    previousSearch = query;
    section.hidden = false;
    section.setAttribute('aria-busy', 'true');
    title.textContent = query;
    status.textContent = 'Recherche en cours…';
    status.classList.remove('error');
    clearResults();
    listenPanel.hidden = true;
    if (!window.creativeBoard || !creativeBoard.web || typeof creativeBoard.web.search !== 'function') {
      showState(query, 'La recherche web n’est pas disponible sur cet appareil. Vous pouvez tout de même ouvrir un service d’écoute.', [], true);
      return;
    }
    try {
      const answer = await creativeBoard.web.search({ query, limit: 6 });
      const results = Array.isArray(answer && answer.results) ? answer.results : [];
      if (!results.length) {
        showState(query, `Aucun résultat trouvé pour « ${query} ». Essayez un autre titre ou nom d’artiste.`, [], false);
      } else {
        showState(query, `${results.length} résultat${results.length > 1 ? 's' : ''} trouvé${results.length > 1 ? 's' : ''}. Les informations et liens d’écoute peuvent ne pas être fiables ou disponibles.`, results, false);
      }
    } catch (error) {
      const reason = String(error && (error.message || error) || 'operation_failed');
      let message = 'La recherche web a échoué. Vérifiez votre connexion ou réessayez plus tard.';
      if (reason.includes('not_granted')) message = 'La capacité de recherche web n’est pas autorisée sur cet appareil.';
      else if (reason.includes('budget_exhausted')) message = 'Le quota de recherche du jour est atteint. Il sera rétabli demain.';
      else if (reason.includes('malformed_parameters')) message = 'La recherche n’a pas pu être lancée à cause d’un problème de paramètres.';
      else if (reason.includes('operation_failed')) message = 'Le service de recherche est momentanément inaccessible.';
      showState(query, message, [], true);
    }
  });

  document.getElementById('open-links').addEventListener('click', () => {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  });
  document.getElementById('close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.querySelectorAll('.service').forEach((button) => {
    button.addEventListener('click', async () => {
      const url = button.dataset.url;
      if (!url) return;
      button.disabled = true;
      try {
        if (window.creativeBoard && creativeBoard.links && typeof creativeBoard.links.open === 'function') {
          await creativeBoard.links.open({ url });
        }
      } catch (_) {
        status.textContent = 'Impossible d’ouvrir ce service pour le moment. Vous pouvez réessayer.';
        status.classList.add('error');
      } finally {
        button.disabled = false;
        dialog.close();
      }
    });
  });

  const saved = safeRead();
  if (saved && saved.query && Array.isArray(saved.results)) {
    queryInput.value = saved.query;
    showState(saved.query, saved.message || 'Recherche précédente.', saved.results, saved.isError);
  }
})();
