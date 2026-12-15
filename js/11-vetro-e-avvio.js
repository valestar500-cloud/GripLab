// GripLab · liquid glass dei bottoni, ordine dei passi e avvio dell'app (init)
// (parte della logica, divisa dall'ex script.js: i file in js/ si caricano in ordine da index.html e condividono lo stesso ambito globale)

// Liquid glass dei bottoni grigi: distorsione dei bordi come una lente (prova). Per ogni misura di bottone (larghezza, altezza, raggio)
// si disegna una mappa di spostamento (canvas) che vale zero al centro e cresce verso il bordo, e un filtro SVG feDisplacementMap
// che la applica a ciò che sta dietro (backdrop-filter: url()). Funziona solo su Chromium (Chrome, Edge, Android): Safari ignora
// i filtri SVG nel backdrop-filter, quindi lì non si attiva (navigator.userAgentData esiste solo su Chromium) e restano trasparenza e riflessi.
const VETRO_BORDO = 6;      // px dal bordo in cui l'immagine sotto si deforma (fascia sottile: il centro resta piatto)
const VETRO_FORZA = 12;     // spostamento massimo ≈ metà di questo valore, in px
const vetroFiltri = new Map();
function filtroVetro(w, h, r){
  const id = 'lg-' + w + '-' + h + '-' + r;
  if(vetroFiltri.has(id)) return id;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
  const bordo = Math.min(VETRO_BORDO, h / 2, w / 2);
  const rr = Math.min(r, w / 2, h / 2);
  for(let y = 0; y < h; y++) for(let x = 0; x < w; x++){
    const px = x + .5 - w / 2, py = y + .5 - h / 2, ax = Math.abs(px), ay = Math.abs(py);
    const qx = ax - (w / 2 - rr), qy = ay - (h / 2 - rr);
    let d, nx = 0, ny = 0;
    if(qx > 0 && qy > 0){ const l = Math.hypot(qx, qy) || 1; d = rr - l; nx = qx / l * Math.sign(px); ny = qy / l * Math.sign(py); }
    else if(w / 2 - ax < h / 2 - ay){ d = w / 2 - ax; nx = Math.sign(px); }
    else { d = h / 2 - ay; ny = Math.sign(py); }
    const t = d < bordo ? Math.pow(1 - Math.max(0, d) / bordo, 3) : 0;   // curva ripida: si piega solo vicinissimo al bordo
    const i = (y * w + x) * 4;
    // vicino al bordo si prende il colore da più all'interno: l'immagine sembra piegarsi come in una goccia
    img.data[i] = Math.round(128 - nx * t * 127);
    img.data[i + 1] = Math.round(128 - ny * t * 127);
    img.data[i + 2] = 128; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  let defs = document.getElementById('vetro-defs');
  if(!defs){
    defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    defs.id = 'vetro-defs'; defs.setAttribute('aria-hidden', 'true');
    defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    document.body.appendChild(defs);
  }
  const ns = 'http://www.w3.org/2000/svg';
  const f = document.createElementNS(ns, 'filter');
  f.id = id;
  [['x', 0], ['y', 0], ['width', w], ['height', h], ['filterUnits', 'userSpaceOnUse'], ['color-interpolation-filters', 'sRGB']].forEach(([k, v]) => f.setAttribute(k, v));
  const fi = document.createElementNS(ns, 'feImage');
  [['href', c.toDataURL()], ['x', 0], ['y', 0], ['width', w], ['height', h], ['preserveAspectRatio', 'none'], ['result', 'mappa']].forEach(([k, v]) => fi.setAttribute(k, v));
  const fd = document.createElementNS(ns, 'feDisplacementMap');
  [['in', 'SourceGraphic'], ['in2', 'mappa'], ['scale', VETRO_FORZA], ['xChannelSelector', 'R'], ['yChannelSelector', 'G']].forEach(([k, v]) => fd.setAttribute(k, v));
  f.appendChild(fi); f.appendChild(fd); defs.appendChild(f);
  vetroFiltri.set(id, true);
  return id;
}
function vetroLiquido(){
  if(!navigator.userAgentData || window.matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  document.querySelectorAll('.choice-btn, #show-btn').forEach(b => {
    const w = b.offsetWidth, h = b.offsetHeight;
    if(!w || !h) return;
    const r = Math.round(parseFloat(getComputedStyle(b).borderTopLeftRadius) || 0);
    const id = filtroVetro(w, h, r);
    if(b.dataset.vetro !== id){ b.dataset.vetro = id; b.style.setProperty('--lg', 'url(#' + id + ')'); }
  });
}
function initVetroLiquido(){
  if(!navigator.userAgentData) return;
  let pendente = false;
  const programma = () => { if(pendente) return; pendente = true; requestAnimationFrame(() => { pendente = false; vetroLiquido(); }); };
  const sel = document.getElementById('selectors');
  if(sel) new MutationObserver(programma).observe(sel, { childList:true, subtree:true });
  window.addEventListener('resize', programma);
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(programma);
  programma();
}

// Prima la fase: il passo della fase sale sopra quello del problema, prende il numero 2 e le due domande cambiano
function applicaOrdineFasePrima(){
  const fase = document.getElementById('fase-step'), problema = document.getElementById('problema-step');
  if(!fase || !problema) return;
  problema.parentNode.insertBefore(fase, problema);
  const num = problema.querySelector('.step-num'), etichetta = fase.querySelector('.step-label');
  if(num && etichetta && !etichetta.querySelector('.step-num')) etichetta.insertBefore(num, etichetta.firstChild);
  fase.querySelector('.txt').textContent = 'In che fase della guida?';
  problema.querySelector('.txt').textContent = 'Qual è il problema?';
}

function init(){
  if(ORDINE_FASE_PRIMA) applicaOrdineFasePrima();
  TIER_INFO = {
    1: { title:'Bilanciamento meccanico', desc:DATA.meta.priorita["1"] },
    2: { title:'Bilanciamento aerodinamico', desc:DATA.meta.priorita["2"] },
    3: { title:'Frenata, differenziale, elettronica', desc:DATA.meta.priorita["3"] },
    4: { title:'Rifinitura', desc:DATA.meta.priorita["4"] }
  };
  loadState();
  // niente zoom con il pizzico (Safari su iPhone ignora user-scalable=no: si ferma l'evento proprietario di Safari); il zoom da campo di testo lo evita il CSS a 16px
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive:false }));
  bottoniAperti = !!state.problema;   // una scelta già salvata si vede subito; altrimenti solo la barra della chat
  initConsigliSetup();
  initTestoProblema();
  document.querySelectorAll('.substep').forEach(step=>{
    const inner = el('div','substep-inner');
    while(step.firstChild) inner.appendChild(step.firstChild);
    step.appendChild(inner);
  });
  document.querySelectorAll('.step:not(.substep)').forEach((step, k)=> markEntering(step, k * 140));
  // le immagini delle viste personalizzate si caricano a pagina ferma (dopo l'avvio), così sono già pronte quando si sceglie la pista
  (window.requestIdleCallback || (f => setTimeout(f, 1500)))(()=>{
    Object.values(INTERFACCE_PISTA).forEach(cfg=>{ [cfg.sfondo, cfg.tracciato, cfg.bandiera].forEach(src=>{ if(typeof src === 'string') new Image().src = encodeURI(src); }); });
    INTERFACCE_AUTO.forEach(([, cfg])=>{ [cfg.sfondo, cfg.bandiera].forEach(src=>{ if(typeof src === 'string') new Image().src = encodeURI(src); }); });
  });
  renderPrincipioBanner();
  renderPistaSelect();
  renderCategoriaChoices();
  renderAutoSelect();
  renderTyres();
  initCarburante();
  initCalcolatrice();
  initNote();
  initVetroLiquido();
  render();
  // Pressioni e temperature: scritta piccola che apre sotto un blocco di vetro con le schede (cascata all'apertura; alla chiusura escono prima le schede)
  const tyres = document.getElementById('tyres'), tyresBtn = document.getElementById('tyres-apri'), tyresCorpo = document.getElementById('tyres-corpo');
  if(tyres && tyresBtn && tyresCorpo){
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    const imposta = apri => { tyresCorpo.classList.toggle('aperto', apri); tyresBtn.setAttribute('aria-expanded', apri ? 'true' : 'false'); };
    tyresBtn.addEventListener('click', ()=>{
      if(tyres._closing) return;
      const cards = Array.from(tyres.querySelectorAll('.tyre-card'));
      if(!tyresCorpo.classList.contains('aperto')){
        imposta(true);
        if(!(reduce && reduce.matches)) cascadeIn(cards);
        return;
      }
      if(reduce && reduce.matches){ imposta(false); return; }
      tyres._closing = true;
      cards.forEach((c, i)=> c.style.setProperty('--i', cards.length - 1 - i));
      tyres.classList.add('closing');
      setTimeout(()=>{
        imposta(false);
        tyres.classList.remove('closing');
        cards.forEach(c=> c.style.removeProperty('--i'));
        tyres._closing = false;
      }, (300 + (cards.length - 1) * 40) * SLOW);
    });
  }
  const fileIn = document.getElementById('setup-file');
  document.getElementById('setup-file-btn').addEventListener('click', ()=> fileIn.click());
  fileIn.addEventListener('change', ()=>{ if(fileIn.files[0]) caricaSetupDaFile(fileIn.files[0]); fileIn.value = ''; });
  initSalvati();
  document.getElementById('show-btn').addEventListener('click', ()=>{ showResults = true; renderResults(); syncResultsGlow(); });
}

// cache:'no-cache' = il browser controlla ogni volta se il file è cambiato (una modifica al dizionario o ai dati si vede subito, anche online)
fetch('data/acc-setup-data.json', { cache:'no-cache' })
  .then(r => {
    if(!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  })
  .then(json => {
    DATA = json;
    // range reali per auto (facoltativo: se manca il file l'app funziona come prima)
    return fetch('data/acc-auto-valori.json', { cache:'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  })
  .then(valori => {
    VALORI_AUTO = valori;
    // curve principali per pista (facoltativo): tecnica di guida nella scheda e nomi delle curve per l'interprete
    return fetch('data/acc-curve-piste.json', { cache:'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  })
  .then(curve => { CURVE_PISTE = curve; init(); })
  .catch(err => {
    const empty = document.getElementById('results-empty');
    empty.style.display = 'block';
    empty.textContent = 'Errore nel caricamento del dataset (' + err.message + '). Se stai aprendo il file direttamente dal filesystem, avvia un server statico locale invece di aprire index.html col doppio click.';
  });
