// Lightweight interaction layer for the light-first experience.
// No animation libraries, dependencies or background analytics.
import { findCases, summarizeProgress } from './library.js';

const escape = value => String(value ?? '')
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  .replace(/"/g,'&quot;').replace(/'/g,'&#39;');

let revealObserver = null;

export function enhanceRenderedUI(app) {
  revealObserver?.disconnect();
  revealObserver = null;
  const elements = app.querySelectorAll('[data-reveal]');
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) return;
  revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-revealed');
        revealObserver?.unobserve(entry.target);
      }
    }
  }, { threshold: 0.04, rootMargin: '0px 0px -24px 0px' });
  for (const element of elements) {
    const box = element.getBoundingClientRect();
    // Everything visible on first paint should appear immediately.
    if (box.top < window.innerHeight * 0.96) element.classList.add('is-revealed');
    else {
      element.classList.add('awaiting-reveal');
      revealObserver.observe(element);
    }
  }
}

export function installExperience({ app, cases, onSelectCase, onGoLibrary }) {
  let dialog = null;
  let previousFocus = null;

  function buildDialog() {
    if (dialog) return;
    dialog = document.createElement('dialog');
    dialog.className = 'case-command-palette';
    dialog.setAttribute('aria-label', 'Quick case switcher');
    dialog.innerHTML = `
      <div class="palette-shell">
        <div class="palette-heading">
          <span class="palette-symbol" aria-hidden="true">⌘</span>
          <div><strong>Quick case switcher</strong><small>Jump to an investigation or find a SQL skill</small></div>
          <button type="button" data-palette-close aria-label="Close quick switcher">ESC</button>
        </div>
        <label class="palette-search-label" for="palette-search">
          <span aria-hidden="true">⌕</span>
          <input id="palette-search" type="search" autocomplete="off" spellcheck="false"
            placeholder="Search cases, SQL topics, industries..." aria-label="Search cases and skills" />
        </label>
        <div class="palette-results" id="palette-results" aria-live="polite"></div>
        <div class="palette-foot"><span>↑ ↓ Navigate</span><span>↵ Open case</span><span>Esc Close</span></div>
      </div>`;
    document.body.append(dialog);

    const field = dialog.querySelector('#palette-search');
    const results = dialog.querySelector('#palette-results');

    function updateResults() {
      const filtered = findCases(cases, { query: field.value });
      const matches = filtered.slice(0,10);
      results.innerHTML = matches.length
        ? `<div class="palette-result-count">${filtered.length} MATCHING CASE${filtered.length===1?'':'S'}</div>` +
          matches.map((item,i) => `<button type="button" class="palette-result" data-palette-case="${escape(item.id)}">
          <span class="palette-result-index">${String(i+1).padStart(2,'0')}</span>
          <span class="palette-result-body"><strong>${escape(item.title)}</strong><small>${escape(item.category)} · ${item.objectives.length} missions</small></span>
          <span class="palette-difficulty">${escape(item.difficulty)}</span><span class="palette-result-arrow">↗</span>
          </button>`).join('')
        : '<div class="palette-empty"><strong>No cases found</strong><span>Try another SQL topic or industry.</span></div>';
    }

    field.addEventListener('input',updateResults);
    dialog.addEventListener('click',event=>{
      const chosen = event.target.closest('[data-palette-case]');
      if (chosen) { const id=chosen.dataset.paletteCase;dialog.close();onSelectCase(id);return; }
      if (event.target.closest('[data-palette-close]')) dialog.close();
      if (event.target===dialog) dialog.close();
    });
    dialog.addEventListener('keydown',event=>{
      const choices=[...dialog.querySelectorAll('[data-palette-case]')];
      if (event.key==='ArrowDown' || event.key==='ArrowUp') {
        const all=[field,...choices];
        let index=all.indexOf(document.activeElement);
        if (index < 0) index=0;
        index=(index+(event.key==='ArrowDown'?1:-1)+all.length)%all.length;
        all[index]?.focus(); event.preventDefault();
      } else if (event.key==='Enter' && document.activeElement===field && choices.length) {
        choices[0].click();event.preventDefault();
      }
    });
    dialog.addEventListener('close',()=>{
      if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
    });
    updateResults();
  }

  function openPalette() {
    buildDialog();
    if (dialog.open) return;
    previousFocus=document.activeElement;
    const field=dialog.querySelector('#palette-search');
    field.value='';
    field.dispatchEvent(new Event('input',{bubbles:false}));
    dialog.showModal();
    field.focus();
  }

  window.addEventListener('keydown',event=>{
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==='k') {
      event.preventDefault();
      if (dialog?.open) dialog.close();
      else openPalette();
    }
  });

  // Lightweight CSS-variable spotlight; never change layout or trigger React-style rerenders.
  let frame=0, target=null, px=0, py=0;
  app.addEventListener('pointermove',event=>{
    if (event.pointerType !== 'mouse' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const card=event.target.closest('.case-card');
    if (!card) return;
    target=card;
    const rect=card.getBoundingClientRect();
    px=event.clientX-rect.left;py=event.clientY-rect.top;
    if (frame) return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if (target?.isConnected) {
        target.style.setProperty('--glow-x',px+'px');
        target.style.setProperty('--glow-y',py+'px');
      }
    });
  },{passive:true});

  // Used for optional command shortcuts from anywhere, even within a case.
  return { openPalette, showLibrary:onGoLibrary, getStats:progress=>summarizeProgress(cases,progress) };
}
