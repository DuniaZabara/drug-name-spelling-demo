'use strict';

const base = 'https://rxnav.nlm.nih.gov/REST/';
const limit = 5;

async function request(path, parameters, signal) {
  const url = new URL(path, base);
  url.search = new URLSearchParams(parameters);
  const response = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error('RxNav HTTP ' + response.status);
  return response.json();
}

async function lookupName(name, signal) {
  const exact = await request('rxcui.json', { name, search: '0' }, signal);
  if (!exact.idGroup) throw new Error('Unexpected exact lookup response');

  const exactIds = exact.idGroup.rxnormId ?? [];
  if (!Array.isArray(exactIds)) throw new Error('Unexpected RxNorm identifiers');

  let ids = exactIds;
  if (!ids.length) {
    const approximate = await request('approximateTerm.json', {
      term: name, maxEntries: String(limit), option: '1',
    }, signal);
    if (!approximate.approximateGroup) throw new Error('Unexpected approximate lookup response');
    ids = (approximate.approximateGroup.candidate ?? []).map(candidate => candidate.rxcui);
  }

  const uniqueIds = [...new Set(ids.map(String))].filter(id => /^\d+$/.test(id));
  const results = await Promise.all(uniqueIds.slice(0, limit).map(async id => {
    const detail = await request('rxcui/' + id + '/properties.json', {}, signal);
    return detail.properties?.name ? { id, name: detail.properties.name } : null;
  }));

  const matches = results.filter(Boolean);
  if (uniqueIds.length && !matches.length) throw new Error('RxNorm concept details unavailable');
  return {
    kind: exactIds.length ? 'exact' : matches.length ? 'approximate' : 'none',
    matches,
    truncated: uniqueIds.length > limit,
  };
}

if (typeof module !== 'undefined') module.exports = { lookupName };

if (typeof document !== 'undefined') {
  const form = document.querySelector('#checker');
  const input = document.querySelector('#drug');
  const status = document.querySelector('#status');
  const matches = document.querySelector('#matches');
  let activeRequest;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    activeRequest?.abort();
    const controller = new AbortController();
    activeRequest = controller;
    matches.replaceChildren();
    matches.hidden = true;
    const name = input.value.trim();

    if (!name) {
      status.textContent = 'Enter a medication name.';
      return;
    }

    if (document.querySelector('#lookup-mode').value === 'sample') {
      const known = ['simethicone', 'aspirin', 'metformin'].includes(name.toLowerCase());
      status.textContent = known
        ? 'Found in the small sample dictionary.'
        : 'Flagged by the sample dictionary because the name is missing.';
      if (name.toLowerCase() === 'xeljanz') {
        status.textContent += ' Xeljanz is a valid brand name, so this is a false alarm.';
      }
      return;
    }

    status.textContent = 'Searching RxNorm for “' + name + '”…';
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const result = await lookupName(name, controller.signal);
      if (activeRequest !== controller || controller.signal.aborted) return;

      status.textContent = {
        exact: 'Exact vocabulary match for “' + name + '”.',
        approximate: 'No exact match for “' + name + '”. Review these possible matches.',
        none: 'No RxNorm match found for “' + name + '”. Check the spelling or consult a local medication reference.',
      }[result.kind];
      if (result.truncated) status.textContent += ' Showing up to five results.';

      for (const match of result.matches) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = 'https://mor.nlm.nih.gov/RxNav/search?searchBy=RXCUI&searchTerm=' + match.id;
        link.textContent = match.name;
        item.append(link, ' · RxCUI ' + match.id);
        matches.append(item);
      }
      matches.hidden = !result.matches.length;
    } catch (error) {
      if (activeRequest !== controller) return;
      status.textContent = controller.signal.aborted
        ? 'The lookup timed out. Please try again.'
        : 'RxNav could not complete the lookup. Please try again.';
    } finally {
      clearTimeout(timeout);
    }
  });

  for (const button of document.querySelectorAll('[data-name]')) {
    button.addEventListener('click', () => {
      input.value = button.dataset.name;
      form.requestSubmit();
    });
  }
}

if (typeof document !== 'undefined') {
  const tabs = [...document.querySelectorAll('[data-panel]')];
  let data;
  let page = 0;
  const size = 20;
  const search = document.querySelector('#dataset-search');
  const label = document.querySelector('#dataset-label');
  const type = document.querySelector('#dataset-type');
  const summary = document.querySelector('#dataset-summary');
  const previous = document.querySelector('#dataset-prev');
  const next = document.querySelector('#dataset-next');

  function render() {
    if (!data) return;
    const query = search.value.trim().toLowerCase();
    const filtered = data.filter(([term, typo, termType]) =>
      term.toLowerCase().includes(query) &&
      (label.value === '' || String(typo) === label.value) &&
      (!type.value || termType === type.value));
    const misspelled = filtered.reduce((count, row) => count + row[1], 0);
    const show = filtered.slice(page * size, (page + 1) * size);
    summary.textContent = filtered.length
      ? filtered.length.toLocaleString() + ' matching terms · ' + misspelled.toLocaleString() +
        ' misspelled · showing ' + (page * size + 1) + '–' + (page * size + show.length)
      : 'No terms match these filters.';
    document.querySelector('#dataset-meter').value = filtered.length ? misspelled / filtered.length : 0;
    document.querySelector('#dataset-rows').replaceChildren(...show.map(([term, typo, termType, frequency]) => {
      const row = document.createElement('tr');
      for (const value of [term, typo ? 'Misspelled' : 'Correct', termType, frequency ?? '—']) {
        row.insertCell().textContent = value;
      }
      return row;
    }));
    previous.disabled = page === 0;
    next.disabled = (page + 1) * size >= filtered.length;
  }

  for (const tab of tabs) {
    tab.addEventListener('click', async () => {
      for (const button of tabs) {
        const selected = button === tab;
        button.setAttribute('aria-pressed', selected);
        document.getElementById(button.dataset.panel).hidden = !selected;
      }
      if (tab.dataset.panel !== 'explore' || data) return;
      summary.textContent = 'Loading annotations…';
      try {
        const response = await fetch('ltcdc.json');
        if (!response.ok) throw new Error('Dataset unavailable');
        data = await response.json();
        render();
      } catch {
        summary.textContent = 'Could not load the annotations. Select Explore to retry.';
      }
    });
  }
  for (const control of [search, label, type]) control.addEventListener('input', () => { page = 0; render(); });
  previous.addEventListener('click', () => { page -= 1; render(); });
  next.addEventListener('click', () => { page += 1; render(); });
}
