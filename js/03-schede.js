// GripLab · schede di pista e auto (loghi, foto, pillole, motore, barre dell'aero, consigli della pista)
// (parte della logica, divisa dall'ex script.js: i file in js/ si caricano in ordine da index.html e condividono lo stesso ambito globale)

// Logo di ogni marca (cartella assets/), mostrato come filigrana in alto a destra nella scheda dell'auto.
// Terzo valore (facoltativo): { scala, top } per correggere un singolo logo. scala = fattore sulla grandezza standard
// (88x72 px; <1 rimpicciolisce ancorando il bordo alto, >1 ingrandisce), top = distanza dal bordo alto della scheda in px (standard 8).
// I file in assets/maschere/ sono sagome ricavate dai loghi originali (sfondo pieno o colori che come maschera non funzionano).
const LOGHI_MARCHE = [
  [/^Porsche/i, 'porsche.svg'],
  [/^BMW/i, 'maschere/bmw.png', { scala:0.8 }],
  [/^Mercedes/i, 'mercedes-benz.svg', { scala:0.8 }],
  [/^Ferrari/i, 'maschere/ferrari.png', { scala:0.8 }],
  [/^Lamborghini/i, 'maschere/lamborghini.png'],
  [/^McLaren/i, 'mclaren.svg'],
  [/^Ford/i, 'mustang.png', { scala:1.2, top:1 }],
  [/^Aston Martin/i, 'maschere/aston-martin.png'],
  [/^Audi/i, 'audi.svg'],
  [/^Honda/i, 'honda.svg', { scala:0.8 }],
  [/^Nissan/i, 'Nissan_2020_logo.svg', { scala:0.8 }],
  [/^Bentley/i, 'maschere/bentley.png'],
  [/^KTM/i, 'maschere/ktm.png'],
  [/^Maserati/i, 'maserati.svg', { scala:0.8 }],
  [/^Alpine/i, 'alpine.png'],
  [/^Chevrolet/i, 'chevrolet.svg', { scala:1.3, top:-3 }],
  [/^Ginetta/i, 'maschere/ginetta.png', { scala:0.8 }],
  [/^Lexus/i, 'maschere/lexus.png', { scala:0.8 }]
];
function mostraLogoMarca(box, nomeAuto){
  const voce = LOGHI_MARCHE.find(([re])=> re.test(nomeAuto));
  if(!voce){
    box.classList.remove('con-logo'); box.style.removeProperty('--logo-marca'); delete box.dataset.logo;
    return;
  }
  const file = voce[1], regola = voce[2] || {};
  if(box.dataset.logo === file) return;       // stessa marca di prima: niente da rifare
  // si toglie e rimette la classe per far ripartire l'animazione di comparsa
  box.classList.remove('con-logo'); void box.offsetWidth;
  box.style.setProperty('--logo-marca', 'url("assets/' + file + '")');
  box.style.setProperty('--logo-scala', regola.scala || 1);
  box.style.setProperty('--logo-top', (regola.top !== undefined ? regola.top : 8) + 'px');
  box.dataset.logo = file;
  box.classList.add('con-logo');
}

// Auto con una vista personalizzata (stessa scheda delle piste): [regex sul nome dell'auto, { sfondo, bandiera, scuro? }].
// Il logo è quello di LOGHI_MARCHE, mostrato in bianco al posto del tracciato.
const INTERFACCE_AUTO = [
  [/^Audi R8 LMS GT2/i, { sfondo:'assets/macchine/audi/audi-r8-gt2.webp', scuro:0.15, bandiera:'assets/bandiere/germania.svg' }],   // prima del caso generale: la GT2 ha la sua foto
  [/^Audi R8 LMS GT4/i, { sfondo:'assets/macchine/audi/audi-r8-gt4.jpg', scuro:0.15, posizione:'60% center', bandiera:'assets/bandiere/germania.svg' }],
  [/^Audi/i, { sfondo:'assets/macchine/audi/sfondo.jpg', scuro:0.25, bandiera:'assets/bandiere/germania.svg' }],
  [/^KTM X-Bow GT2/i, { sfondo:'assets/macchine/KTM/ktm-x-bow-gt2.webp', scuro:0.15,zoom:160, posizione:'25% center', bandiera:'assets/bandiere/austria.webp' }],
  [/^Maserati GT2/i, { sfondo:'assets/macchine/maserati/maserati-gt2.jpg', scuro:0.15, zoom:160, posizione:'75% center', bandiera:['#009246', '#ffffff', '#ce2b37'] }],
  [/^Alpine/i, { sfondo:'assets/macchine/alpine/alpine-gt4.jpg', scuro:0.1, posizione:'25% center', zoom:160, bandiera:'assets/bandiere/francia.webp' }],
  [/^Chevrolet/i, { sfondo:'assets/macchine/chevrolet/chevrolet-camaro-gt4.jpg', scuro:0, bandiera:'assets/bandiere/usa.webp' }],
  [/^Ginetta/i, { sfondo:'assets/macchine/Ginetta/ginetta-g55-gt4.jpg', scuro:0.1, zoom:220, posizione:'35% 70%', bandiera:'assets/bandiere/regno-unito.svg' }],
  [/^KTM X-Bow GT4/i, { sfondo:'assets/macchine/KTM/ktm-x-bow-gt4.jpg', scuro:0.1, zoom:190, posizione:'58% 37%', bandiera:'assets/bandiere/austria.webp' }],
  [/^Maserati GranTurismo/i, { sfondo:'assets/macchine/maserati/maserati-gt4.webp', scuro:0.2, posizione:'center 67%', bandiera:['#009246', '#ffffff', '#ce2b37'] }],
  [/^McLaren 570S/i, { sfondo:'assets/macchine/mclaren/mclaren-gt4.jpg', scuro:0.1, zoom:235, posizione:'49% 58%', bandiera:'assets/bandiere/regno-unito.svg' }],
  [/^Mercedes-AMG GT4/i, { sfondo:'assets/macchine/mercedes/mercedes-gt4.jpg', scuro:0.1,  zoom:175, posizione:'36% 55%', bandiera:'assets/bandiere/germania.svg' }],
  [/^Porsche 718/i, { sfondo:'assets/macchine/porsche/porsche-cayman-gt4.jpg', scuro:0.1, zoom:180, posizione:'25% 0%', bandiera:'assets/bandiere/germania.svg' }],
  [/^Aston Martin.*GT4/i, { sfondo:'assets/macchine/aston-martin/aston-martin-gt4.webp', scuro:0.1, posizione:'8% center', bandiera:'assets/bandiere/regno-unito.svg' }],
  [/^Aston Martin/i, { sfondo:'assets/macchine/aston-martin/sfondo.jpg', scuro:0.1, zoom:220, posizione:'64% center', bandiera:'assets/bandiere/regno-unito.svg' }],
  [/^Bentley/i, { sfondo:'assets/macchine/bentley/sfondo.jpg', scuro:0.1, bandiera:'assets/bandiere/regno-unito.svg' }],
  [/^BMW M4 GT4/i, { sfondo:'assets/macchine/bmw/bmw-gt4.jpg', scuro:0.15, zoom:225, posizione:'30% 62%', bandiera:'assets/bandiere/germania.svg' }],   // l'auto è piccola nella foto: zoom e inquadratura sull'auto
  [/^BMW/i, { sfondo:'assets/macchine/bmw/sfondo.jpg', scuro:0.25, bandiera:'assets/bandiere/germania.svg' }],               // la M4 GT3 ha la sua foto (la GT4 ha la regola sopra)
  [/^Ferrari 488/i, { sfondo:'assets/macchine/ferrari/sfondo-488.jpg', scuro:0.15, posizione:'45% center',bandiera:['#009246', '#ffffff', '#ce2b37'] }],
  [/^Ferrari 296/i, { sfondo:'assets/macchine/ferrari/sfondo-296.jpg', posizione:'50% center', bandiera:['#009246', '#ffffff', '#ce2b37'] }],
  [/^Lexus/i, { sfondo:'assets/macchine/Lexus/lexus-gt3.jpg', scuro:0.12, posizione:'30% center', zoom:200, bandiera:'assets/bandiere/giappone.svg' }],   // auto bianca su fondo scuro: velo leggero
  [/^Honda/i, { sfondo:'assets/macchine/honda/sfondo.jpg', scuro:0.15, bandiera:'assets/bandiere/giappone.svg' }],
  [/^Lamborghini Hurac[aá]n GT3/i, { sfondo:'assets/macchine/lamborghini/sfondo.jpg', posizione:'55% center', bandiera:['#009246', '#ffffff', '#ce2b37'] }],   // la Super Trofeo EVO2 (GT2) resta con la scheda semplice
  [/^McLaren 650S/i, { sfondo:'assets/macchine/mclaren/sfondo-650s.jpg', scuro:0.15, bandiera:'assets/bandiere/regno-unito.svg' }],
  [/^McLaren 720S/i, { sfondo:'assets/macchine/mclaren/mclaren-720s-gt3.jpg', scuro:0.15, posizione:'10% center', bandiera:'assets/bandiere/regno-unito.svg' }],
  [/^Ford Mustang/i, { sfondo:'assets/macchine/mustang/sfondo.jpg', scuro:0.05, bandiera:'assets/bandiere/usa.webp' }],
  [/^Porsche 911/i, { sfondo:'assets/macchine/porsche/sfondo.jpg', scuro:0.1, bandiera:'assets/bandiere/germania.svg' }],         
  [/^Porsche 935/i, { sfondo:'assets/macchine/porsche/porsche-935-gt2.webp', scuro:0.05, zoom:180, posizione:'5% center',bandiera:'assets/bandiere/germania.svg' }],     // foto chiara e piccola (710×400): velo alto
  [/^Porsche 991/i, { sfondo:'assets/macchine/porsche/porsche-991-gt2.jpg', scuro:0, posizione:'20% center',bandiera:'assets/bandiere/germania.svg' }],
  [/^Nissan/i, { sfondo:'assets/macchine/nissan/sfondo.jpg', scuro:0.25, posizione:'27% 80%',bandiera:'assets/bandiere/giappone.svg' }],                 // foto molto chiara: velo alto
  [/^Mercedes-AMG GT3/i, { sfondo:'assets/macchine/mercedes/mercedes-gt3.jpg', scuro:0.1, zoom:150, posizione:'62% 70%', bandiera:'assets/bandiere/germania.svg' }],
  [/^Mercedes-AMG GT2/i, { sfondo:'assets/macchine/mercedes/mercedes-gt2.jpg', scuro:0.15, zoom:165, posizione:'25% center', bandiera:'assets/bandiere/germania.svg' }]
];

// Simbolo del motore (colore = quello del testo) al posto della scritta "aspirazione" nella scheda dell'auto.
const ICONA_MOTORE = '<svg viewBox="0 0 32 24" width="22" height="20" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<path d="M8 9h4V7h7v2h5l2 2v7H11l-3-3z"/><path d="M13 4.5h5M8 12H5v4h3M3.5 11v6M26 12.5h2.5M30 11.5v4"/></svg>';

// Pillola della tendina di pista/auto (.cambia-label, accanto alla <select>): con la scheda sotto dice "Cambia" ed è stretta; senza scheda è larga
// quanto il campo e mostra "Scegli la pista/l'auto" oppure il nome scelto. Al passaggio tra i due stati la larghezza si anima (Web Animations).
// Ritorna true se si passa dalla scelta generica a una scheda (con animazione possibile): serve a aprirla dalla pillola (apriSchedaDaPillola).
function aggiornaPillola(sel, inScheda){
  const lab = sel.nextElementSibling;
  if(!lab || !lab.classList.contains('cambia-label')) return false;
  const txt = lab.querySelector('.cambia-testo');
  const opt = sel.selectedOptions && sel.selectedOptions[0];
  const vuoto = sel.id === 'pista-select' ? 'Scegli la pista' : "Scegli l'auto";
  const cambia = sel.classList.contains('in-scheda') !== inScheda;
  const forma = () => { const c = getComputedStyle(lab); return { width:c.width, height:c.height, marginTop:c.marginTop, marginBottom:c.marginBottom, borderRadius:c.borderTopLeftRadius }; };
  const prima = cambia && lab.dataset.pronto ? forma() : null;
  sel.classList.toggle('in-scheda', inScheda);
  txt.textContent = inScheda ? 'Cambia' : (sel.value && opt ? opt.textContent : vuoto);
  lab.dataset.pronto = '1';
  if(!prima || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  lab.animate([prima, forma()], { duration:DURATA_MORPH * SLOW, easing:'cubic-bezier(.45,0,.2,1)' });   // larghezza, altezza, margini e raggio insieme
  return cambia && inScheda;
}

// Scelta 2 (morph): la scheda si apre dal campo, cioè dalla pillola larga che si restringe: clip-path dalla fascia alta (altezza del campo, 40px)
// a tutta la scheda. Per tornare alla scelta 3 (solo la pillola che si restringe) mettere MORPH_SCHEDA = false.
const MORPH_SCHEDA = true;
const DURATA_MORPH = 700;   // ms, prima di SLOW: pillola e scheda hanno la stessa durata
function apriSchedaDaPillola(box){
  const card = box.querySelector('.pista-card');
  if(!MORPH_SCHEDA || !card || !card.animate) return;
  card.dataset.morph = '1';   // revealInfo non le dà la comparsa (rvIn): resterebbe invisibile mentre si apre
  card.animate([
    { clipPath:'inset(0 0 calc(100% - 40px) 0 round 12px)' },
    { clipPath:'inset(0 0 0 0 round 20px)' }
  ], { duration:DURATA_MORPH * SLOW, easing:'cubic-bezier(.45,0,.2,1)' });
}

// Posizione del motore. La pillola "aspirazione" (simbolo del motore + testo) si clicca: la pillola si allunga e mostra la sagoma dell'auto
// (assets/maschere/sagoma-auto.png, muso a sinistra) e il simbolo del motore vola dall'intestazione fino alla zona in cui sta il motore.
// Centro del simbolo sulla sagoma, in frazione di larghezza e altezza (stime a occhio: si regolano qui).
const POSIZIONE_MOTORE = { anteriore:[0.2, 0.55], centrale:[0.69, 0.5], posteriore:[0.88, 0.5] };
const SCALA_MOTORE_SAGOMA = 1.3;   // il simbolo del motore si ingrandisce di questo fattore quando arriva sulla sagoma (e torna a 1 nella pillola piccola)
const SVG_FRECCIA_MOTORE = '<svg class="pc-freccia" viewBox="0 0 12 8" width="10" height="7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5 6 6l4.5-4.5"/></svg>';
function htmlEspansioneMotore(layout, etichetta){
  const p = POSIZIONE_MOTORE[layout] || POSIZIONE_MOTORE.anteriore;
  return '<span class="pc-motore-esp" aria-hidden="true">'
    + '<span class="pc-motore-car"><span class="pc-sagoma"></span><span class="pc-motore-target" style="left:' + (p[0] * 100) + '%; top:' + (p[1] * 100) + '%"></span></span>'
    + '<span class="pc-motore-txt">' + escapeHtml(etichetta) + '</span></span>';
}
// Collega il clic della pillola del motore (dopo aver messo l'HTML della scheda nel DOM). La pillola stessa si allunga (larghezza, altezza e raggio animati con
// Web Animations tra le due misure: prima e dopo il cambio di classe) e mostra dentro la sagoma; l'altezza di .pc-attr-wrap segue, così la nota sotto scende
// con la pillola. Il simbolo "vola" è un clone sopra la scheda: parte dalla posizione del simbolo nell'intestazione e arriva sul punto della sagoma (e al contrario).
function initPannelloMotore(box){
  const wrap = box.querySelector('.pc-attr-wrap');
  if(!wrap) return;
  const btn = wrap.querySelector('.pc-motore-btn'), esp = btn && btn.querySelector('.pc-motore-esp');
  const vola = wrap.querySelector('.pc-motore-vola'), target = wrap.querySelector('.pc-motore-target');
  const ico = btn && btn.querySelector('.pc-ico-motore');
  if(!btn || !esp || !vola || !ico || !target) return;
  let anims = [];
  vola.style.transform = 'scale(' + SCALA_MOTORE_SAGOMA + ')';   // posizione di riposo: sulla sagoma, ingrandito
  const centro = el => { const r = el.getBoundingClientRect(); return { x:r.left + r.width / 2, y:r.top + r.height / 2 }; };
  const forma = () => { const c = getComputedStyle(btn); return { width:c.width, height:c.height, borderRadius:c.borderTopLeftRadius }; };
  const altezzaWrap = () => wrap.getBoundingClientRect().height + 'px';
  const imposta = a => { btn.classList.toggle('aperto', a); btn.setAttribute('aria-expanded', a ? 'true' : 'false'); esp.setAttribute('aria-hidden', a ? 'false' : 'true'); };
  const alterna = () => {
    const apri = !btn.classList.contains('aperto');
    const ferma = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !btn.animate;
    anims.forEach(a => a.cancel()); anims = [];
    if(ferma){
      imposta(apri); vola.classList.toggle('visibile', apri); ico.classList.toggle('volato', apri);
      if(apri){ const w = wrap.getBoundingClientRect(), t = centro(target); vola.style.left = (t.x - w.left - 11) + 'px'; vola.style.top = (t.y - w.top - 10) + 'px'; }
      return;
    }
    // misure prima e dopo (il layout finale c'è subito: le animazioni partono dopo)
    const prima = { f:forma(), h:altezzaWrap(), p:centro(ico), t:centro(target) };
    imposta(apri);
    const dopo = { f:forma(), h:altezzaWrap(), p:centro(ico), t:centro(target) };
    if(!apri) imposta(true);   // durante la chiusura il contenuto resta visibile; si toglie a fine animazione
    const w = wrap.getBoundingClientRect(), t = apri ? dopo.t : prima.t, p = apri ? prima.p : dopo.p;
    vola.style.left = (t.x - w.left - 11) + 'px'; vola.style.top = (t.y - w.top - 10) + 'px';
    vola.classList.add('visibile'); ico.classList.add('volato');
    const durata = (apri ? 800 : 600) * SLOW, easing = 'cubic-bezier(.45,0,.2,1)';
    const da = 'translate(' + (p.x - t.x) + 'px,' + (p.y - t.y) + 'px) scale(1)', a = 'translate(0px,0px) scale(' + SCALA_MOTORE_SAGOMA + ')';
    const aVola = vola.animate(apri ? [{ transform:da }, { transform:a }] : [{ transform:a }, { transform:da }], { duration:durata, easing });
    const aPillola = btn.animate([prima.f, dopo.f], { duration:durata, easing, fill:'forwards' });
    const aWrap = wrap.animate([{ height:prima.h }, { height:dopo.h }], { duration:durata, easing, fill:'forwards' });
    anims = [aVola, aPillola, aWrap];
    let chiuso = false;   // a fine animazione (o dopo un timeout di sicurezza, come altrove) si toglie lo stato provvisorio
    const fine = () => {
      if(chiuso) return; chiuso = true;
      if(!apri){ imposta(false); vola.classList.remove('visibile'); ico.classList.remove('volato'); }
      aPillola.cancel(); aWrap.cancel();
    };
    aPillola.onfinish = fine; setTimeout(fine, durata + 120);
  };
  btn.addEventListener('click', alterna);
  btn.addEventListener('keydown', e=>{ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); alterna(); } });
}

function htmlSchedaAuto(autoInfo, cfg){
  const url = f => escapeHtml(encodeURI(f));
  const layoutLabel = { anteriore:'motore anteriore', centrale:'motore centrale', posteriore:'motore posteriore' }[autoInfo.layout] || autoInfo.layout;
  const voceLogo = LOGHI_MARCHE.find(([re])=> re.test(autoInfo.nome));
  const parolaMax = Math.max(...autoInfo.nome.split(/[\s-]+/).map(w => w.length));
  let h = '<div class="pista-card auto-card" style="--pista-sfondo:url(\'' + url(cfg.sfondo) + '\'); --n:' + parolaMax + '; --scuro:' + (cfg.scuro || 0) + (cfg.zoom ? '; --pista-zoom:' + Number(cfg.zoom) + '%' : '') + (cfg.posizione ? '; --pista-pos:' + escapeHtml(cfg.posizione) : '') + '">';
  h += '<div class="pc-bandiera pc-el" style="background:' + escapeHtml(cssBandiera(cfg.bandiera)).replace(/&#39;/g, "'") + '"></div>';
  if(voceLogo){
    const scala = (voceLogo[2] && voceLogo[2].scala) || 1;
    h += '<div class="pc-logo pc-el" style="--logo-marca:url(\'assets/' + escapeHtml(encodeURI(voceLogo[1])) + '\'); --logo-scala:' + scala + '"></div>';
  }
  h += '<h4 class="pc-titolo pc-el">' + escapeHtml(autoInfo.nome) + '</h4>';
  // categoria e motore (aspirazione): la seconda si clicca e mostra dove sta il motore (htmlEspansioneMotore)
  const etichettaMotore = autoInfo.aspirazione || layoutLabel;
  const testoMotore = layoutLabel.charAt(0).toUpperCase() + layoutLabel.slice(1);
  h += '<div class="pc-attr-wrap"><ul class="pc-attributi">';
  if(autoInfo.categoria) h += '<li class="pc-el"><span class="pc-k">categoria</span> : <span class="pc-v">' + escapeHtml(autoInfo.categoria) + '</span></li>';
  h += '<li class="pc-el pc-con-icona pc-motore-btn" role="button" tabindex="0" aria-expanded="false" title="Mostra dove sta il motore">'
    + '<span class="pc-motore-testa"><span class="pc-k pc-k-icona pc-ico-motore" aria-hidden="true">' + ICONA_MOTORE + '</span><span class="pc-v">' + escapeHtml(etichettaMotore) + '</span>' + SVG_FRECCIA_MOTORE + '</span>'
    + htmlEspansioneMotore(autoInfo.layout, testoMotore) + '</li>';
  h += '</ul><span class="pc-motore-vola" aria-hidden="true">' + ICONA_MOTORE + '</span></div>';
  h += '<p class="pc-testo pc-nota pc-el">' + escapeHtml(autoInfo.nota) + '</p>';
  return h + '</div>';
}

function renderCarInfo(){
  const box = document.getElementById('car-info');
  const autoInfo = getAutoInfo(state.auto);
  const sel = document.getElementById('auto-select');
  if(!autoInfo || !autoInfo.nome){ box.classList.remove('visible', 'con-logo', 'pista-foto'); delete box.dataset.logo; box.innerHTML=''; aggiornaPillola(sel, false); return; }
  const vista = INTERFACCE_AUTO.find(([re])=> re.test(autoInfo.nome));
  const apri = aggiornaPillola(sel, !!vista);
  if(vista){
    box.classList.remove('con-logo'); delete box.dataset.logo;
    box.classList.add('pista-foto', 'visible');
    box.innerHTML = htmlSchedaAuto(autoInfo, vista[1]);
    initPannelloMotore(box);
    if(apri) apriSchedaDaPillola(box);
    return;
  }
  box.classList.remove('pista-foto');
  const layoutLabel = { anteriore:'Motore anteriore', centrale:'Motore centrale', posteriore:'Motore posteriore' }[autoInfo.layout] || autoInfo.layout;
  let html = '<div class="info-box-tags"><span class="chip">'+escapeHtml(layoutLabel)+'</span><span class="chip">'+escapeHtml(autoInfo.aspirazione)+'</span></div>';
  html += '<div class="info-note">'+escapeHtml(autoInfo.nota)+'</div>';
  box.innerHTML = html;
  box.classList.add('visible');
  mostraLogoMarca(box, autoInfo.nome);
}

// Piste con una vista personalizzata: al posto di descrizione, attributi e "Per questa pista" compare una scheda
// con foto di sfondo, bandiera, tracciato e testi (tutti i valori arrivano dai dati della pista).
// Opzioni di ogni voce: sfondo, tracciato, bandiera, scuro (velo), posizione (foto), pallino (true = il tracciato.svg contiene un pallino animato che gira nel senso di marcia:
// a ogni scheda il file viene chiesto con ?giro=<ora>, così il browser non riusa l'immagine in cache e l'animazione riparte da capo).
const INTERFACCE_PISTA = {
  'Monza': {
    sfondo: 'assets/piste/monza/sfondo.jpg',          // scuro: velo extra sulla foto (0-0.5) per foto chiare, così il testo bianco si legge; se manca vale 0
    tracciato: 'assets/piste/monza/tracciato.svg',
    pallino: true,
    bandiera: ['#009246', '#ffffff', '#ce2b37']      // tre colori in strisce verticali (da sinistra a destra), oppure il percorso di un file in assets/bandiere/
  },
  'Spa-Francorchamps': {
    sfondo: 'assets/piste/spa-francorchamps/sfondo.jpg',
    scuro: 0.08,
    tracciato: 'assets/piste/spa-francorchamps/tracciato.svg',
    pallino: true,
    bandiera: ['#000000', '#fdda25', '#ef3340']      // Belgio
  },
  'Barcelona-Catalunya': {
    sfondo: 'assets/piste/barcelona-catalunya/sfondo.jpg',
    scuro: 0.2,
    tracciato: 'assets/piste/barcelona-catalunya/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/spagna.png'                
  },
  'Silverstone': {
    sfondo: 'assets/piste/silverstone/sfondo.jpg',        
    scuro: 0.22,
    tracciato: 'assets/piste/silverstone/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/regno-unito.svg'              // contiene la Union Jack
  },
  'Brands Hatch': {
    sfondo: 'assets/piste/brands-hatch/sfondo.jpg',
    scuro: 0.22,
    posizione: '38% center',                                // la torre sta a sinistra della foto
    tracciato: 'assets/piste/brands-hatch/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/regno-unito.svg'
  },
  'Donington Park': {
    sfondo: 'assets/piste/donington-park/sfondo.jpg',
    scuro: 0.2,
    tracciato: 'assets/piste/donington-park/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/regno-unito.svg'
  },
  'Hungaroring': {
    sfondo: 'assets/piste/hungaroring/sfondo.jpg',
    scuro: 0.1,
    tracciato: 'assets/piste/hungaroring/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/ungheria.svg'
  },
  'Circuit of the Americas': {
    sfondo: 'assets/piste/circuit-of-the-americas/sfondo.jpg',
    scuro: 0.1,
    tracciato: 'assets/piste/circuit-of-the-americas/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/usa.webp'
  },
  'Imola': {
    sfondo: 'assets/piste/imola/sfondo.jpg',
    scuro: 0.2,
    tracciato: 'assets/piste/imola/tracciato.svg',
    pallino: true,
    bandiera: ['#009246', '#ffffff', '#ce2b37']
  },
  'Kyalami': {
    sfondo: 'assets/piste/kyalami/sfondo.jpg',
    scuro: 0.1,
    tracciato: 'assets/piste/kyalami/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/sudafrica.svg'
  },
  'Laguna Seca': {
    sfondo: 'assets/piste/laguna-seca/sfondo.jpg',
    scuro: 0.25,
    tracciato: 'assets/piste/laguna-seca/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/usa.webp'
  },
  'Indianapolis (road course)': {
    sfondo: 'assets/piste/indianapolis-road-course/sfondo.jpg',
    scuro: 0.2,
    tracciato: 'assets/piste/indianapolis-road-course/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/usa.webp'
  },
  'Misano': {
    sfondo: 'assets/piste/misano/sfondo.jpg',
    scuro: 0.15,
    tracciato: 'assets/piste/misano/tracciato.svg',
    pallino: true,
    bandiera: ['#009246', '#ffffff', '#ce2b37']
  },
  'Mount Panorama': {
    sfondo: 'assets/piste/mount-panorama/sfondo.jpg',
    scuro: 0.15,
    tracciato: 'assets/piste/mount-panorama/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/australia.webp'
  },
  'Nürburgring 24h': {
    sfondo: 'assets/piste/nurburgring-24h/sfondo.jpg',
    tracciato: 'assets/piste/nurburgring-24h/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/germania.svg'
  },
  'Nürburgring GP': {
    sfondo: 'assets/piste/nurburgring-gp/sfondo.jpg',
    scuro: 0.15,
    tracciato: 'assets/piste/nurburgring-gp/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/germania.svg'
  },
  'Paul Ricard': {
    sfondo: 'assets/piste/paul-ricard/sfondo.jpg',
    scuro: 0.1,
    tracciato: 'assets/piste/paul-ricard/tracciato.svg',
    pallino: true,                                     // il tracciato contiene un pallino animato: ?giro=<ora> a ogni scheda fa ripartire l'animazione (altrimenti il browser riusa l'immagine in cache e non riparte)
    bandiera: 'assets/bandiere/francia.webp'
  },
  'Red Bull Ring': {
    sfondo: 'assets/piste/red-bull-ring/sfondo.jpg',    // foto verticale ritagliata in 3:2 attorno al toro
    posizione: 'right center',                         // posizione della foto nella scheda (default: center)
    tracciato: 'assets/piste/red-bull-ring/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/austria.webp'
  },
  'Oulton Park': {
    sfondo: 'assets/piste/oulton-park/sfondo.jpg',
    scuro: 0.2,
    tracciato: 'assets/piste/oulton-park/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/regno-unito.svg'
  },
  'Snetterton': {
    sfondo: 'assets/piste/snetterton/sfondo.jpg',
    scuro: 0.15,
    tracciato: 'assets/piste/snetterton/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/regno-unito.svg'
  },
  'Suzuka': {
    sfondo: 'assets/piste/suzuka/sfondo.jpg',
    scuro: 0.1,
    tracciato: 'assets/piste/suzuka/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/giappone.svg'
  },
  'Valencia': {
    sfondo: 'assets/piste/valencia/sfondo.jpg',
    scuro: 0.15,
    tracciato: 'assets/piste/valencia/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/spagna.png'
  },
  'Watkins Glen': {
    sfondo: 'assets/piste/watkins-glen/sfondo.jpg',
    posizione: 'left center',                          // tiene in vista la rete a sinistra
    scuro: 0.12,
    tracciato: 'assets/piste/watkins-glen/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/usa.webp'
  },
  'Zandvoort': {
    sfondo: 'assets/piste/zandvoort/sfondo.jpg',
    scuro: 0.1,
    tracciato: 'assets/piste/zandvoort/tracciato.svg',
    pallino: true,
    bandiera: 'assets/bandiere/olanda.svg'
  },
  'Zolder': {
    sfondo: 'assets/piste/zolder/sfondo.jpg',
    scuro: 0.1,
    tracciato: 'assets/piste/zolder/tracciato.svg',
    pallino: true,
    bandiera: ['#000000', '#fdda25', '#ef3340']      // Belgio
  }
};

// Sfondo CSS di una bandiera: array di 3 colori (strisce verticali) oppure percorso di un file immagine
function cssBandiera(b){
  if(Array.isArray(b)){
    const [c1, c2, c3] = b;
    return 'linear-gradient(90deg,' + c1 + ' 0 33.34%,' + c2 + ' 33.34% 66.67%,' + c3 + ' 66.67%)';
  }
  return 'url(\'' + encodeURI(b) + '\') center/cover';    // bandiere non a strisce verticali: file immagine
}

// Livello di carico aerodinamico (1-5): cinque barrette orizzontali, riempite fino al livello. Se l'auto ha un minimo effettivo
// (dati: aero_minimo_effettivo, oggi la Mercedes-AMG GT3 EVO, che vive di ala carica) le barrette fino a quel minimo oltre il livello
// della pista sono verdi e animate (boost dovuto all'auto).
// Livello d'ala mostrato nella scheda pista: per le GT4 è `aero_livello_gt4` (0-5, ala più scarica delle GT3), per le altre `aero_livello`.
// Serve solo alla scheda (barrette): le regole sulle priorità continuano a leggere `aero_livello`.
function livelloAeroMostrato(pista){
  if(!pista) return null;
  if(state.categoria === 'GT4' && pista.aero_livello_gt4 != null) return pista.aero_livello_gt4;
  return pista.aero_livello || null;
}
function getBoostAero(pista){
  const ai = getAutoInfo(state.auto);
  const e = ai && ai.nome ? DATA.auto.note_specifiche.find(x => x.auto === ai.nome) : null;
  // `aero_minimo_per_pista` = eccezioni per pista (es. { Monza: 3 }) al minimo generale
  const min = e && ((e.aero_minimo_per_pista && pista && e.aero_minimo_per_pista[pista.nome]) || e.aero_minimo_effettivo);
  return min && pista && pista.aero_livello && min > pista.aero_livello ? { fino:Math.min(5, min), nota:e.aero_minimo_nota || '' } : null;
}
function htmlBarreAero(livello, boost){
  const gt4 = state.categoria === 'GT4';
  const n = Math.max(0, Math.min(5, Math.round(livello)));
  const fino = boost ? boost.fino : n;
  const titolo = boost ? 'Ala posteriore indicativa: ' + n + ' su 5, ' + fino + ' su 5 con quest\'auto. ' + boost.nota
    : (gt4 ? 'Ala posteriore indicativa per le GT4: ' + n + ' su 5 (0 = quasi tutta scarica; le GT4 si tengono più scariche delle GT3)' : 'Ala posteriore indicativa: ' + n + ' su 5 (1 = molto scarica, 5 = al massimo)');
  let b = '<span class="pc-barre" data-sig="' + n + '-' + fino + '" role="img" aria-label="' + (boost ? n + ' su 5, ' + fino + ' con il boost dell\'auto' : n + ' su 5') + '" title="' + escapeHtml(titolo) + '">';
  for(let i = 1; i <= 5; i++){
    if(i <= n) b += '<i class="on" style="--b:' + i + '"></i>';
    else if(i <= fino) b += '<i class="on boost" style="--b:' + i + '"></i>';
    else b += '<i></i>';
  }
  return b + '</span>';
}
// ridisegna solo le barrette quando cambiano auto o pista (senza rifare la scheda, che farebbe ripartire le altre animazioni)
function aggiornaBarreAero(){
  const span = document.querySelector('#pista-info .pc-barre');
  const pista = state.pista ? DATA.piste.find(p => p.nome === state.pista) : null;
  const livello = livelloAeroMostrato(pista);
  if(!span || !pista || livello == null) return;
  const boost = state.categoria === 'GT4' ? null : getBoostAero(pista);
  const sig = Math.round(livello) + '-' + (boost ? boost.fino : Math.round(livello));
  if(span.dataset.sig === sig) return;
  span.outerHTML = htmlBarreAero(livello, boost);
}

function htmlSchedaPista(pista, cfg){
  const url = f => escapeHtml(encodeURI(f));
  const aeroValore = getProfiloAero(pista);
  const curveValore = { veloci:'veloci', lente_medie:'lente/medie', miste:'miste' }[pista.mix_curve_dominante] || pista.mix_curve_dominante;
  const attributi = [['aero', aeroValore], ['curve', curveValore]];
  if(livelloAeroMostrato(pista) != null) attributi[0] = ['aero', htmlBarreAero(livelloAeroMostrato(pista), state.categoria === 'GT4' ? null : getBoostAero(pista)), true];    // true = valore già in HTML (barrette)
  if(pista.curve_sinistra !== undefined && pista.curve_destra !== undefined) attributi.splice(2, 0, ['sinistra/destra', pista.curve_sinistra + ' / ' + pista.curve_destra]);
  if(pista.superficie === 'cordoli_aggressivi') attributi.push(['cordoli', 'aggressivi']);
  else attributi.push(['superficie', { liscia:'liscia', media:'media' }[pista.superficie] || pista.superficie]);
  if(pista.usura_gomme === 'elevata') attributi.push(['usura gomme', 'elevata']);
  const sfondoBandiera = cssBandiera(cfg.bandiera);
  // il titolo sta su una riga a tutta larghezza e i caratteri si adattano alla parola più lunga (--n)
  const parolaMax = Math.max(...pista.nome.split(/[\s-]+/).map(w => w.length));
  let h = '<div class="pista-card" style="--pista-sfondo:url(\'' + url(cfg.sfondo) + '\'); --n:' + parolaMax + '; --scuro:' + (cfg.scuro || 0) + (cfg.posizione ? '; --pista-pos:' + cfg.posizione : '') + '">';
  h += '<div class="pc-bandiera pc-el" style="background:' + escapeHtml(sfondoBandiera).replace(/&#39;/g, "'") + '"></div>';
  h += '<img class="pc-tracciato pc-el" src="' + url(cfg.pallino ? cfg.tracciato + '?giro=' + Date.now() : cfg.tracciato) + '" alt="Tracciato di ' + escapeHtml(pista.nome) + '">';
  h += '<h4 class="pc-titolo pc-el">' + escapeHtml(pista.nome) + '</h4>';
  h += '<ul class="pc-attributi">' + attributi.map(([k, v, html]) =>
         '<li class="pc-el"><span class="pc-k">' + escapeHtml(k) + '</span> : <span class="pc-v">' + (html ? v : escapeHtml(v)) + '</span></li>').join('') + '</ul>';
  h += '<p class="pc-testo pc-nota pc-el">' + escapeHtml(pista.note) + '</p>';
  // riquadro "Per questa pista": il chip è l'intestazione (verdetto), sotto la frase di dettaglio
  const hint = htmlHintPistaInterno(pista);
  h += '<div class="pc-hint pc-el" data-cat="' + escapeHtml(state.categoria) + '"' + (hint ? '' : ' style="display:none"') + '>' + hint + '</div>';
  return h + '</div>';
}

function renderPistaInfo(){
  const box = document.getElementById('pista-info');
  const pista = state.pista ? DATA.piste.find(p=>p.nome===state.pista) : null;
  const sel = document.getElementById('pista-select');
  if(!pista){ box.classList.remove('visible', 'pista-foto'); box.innerHTML=''; aggiornaPillola(sel, false); return; }
  const apri = aggiornaPillola(sel, !!INTERFACCE_PISTA[pista.nome]);
  if(INTERFACCE_PISTA[pista.nome]){
    box.classList.add('pista-foto');
    box.innerHTML = htmlSchedaPista(pista, INTERFACCE_PISTA[pista.nome]);
    box.classList.add('visible');
    if(apri) apriSchedaDaPillola(box);
    return;
  }
  box.classList.remove('pista-foto');
  const aeroLabel = { basso:'Aero: basso', medio:'Aero: medio', alto:'Aero: alto' }[getProfiloAero(pista)];
  const superficieLabel = { liscia:'Superficie liscia', media:'Superficie media', cordoli_aggressivi:'Cordoli aggressivi' }[pista.superficie] || pista.superficie;
  const mixLabel = { veloci:'Curve veloci', lente_medie:'Curve lente/medie', miste:'Curve miste' }[pista.mix_curve_dominante] || pista.mix_curve_dominante;
  const usuraLabel = pista.usura_gomme==='elevata' ? 'Usura gomme elevata' : null;
  let html = '<div class="info-box-tags"><span class="chip">'+escapeHtml(aeroLabel)+'</span><span class="chip">'+escapeHtml(superficieLabel)+'</span><span class="chip">'+escapeHtml(mixLabel)+'</span>';
  if(usuraLabel) html += '<span class="chip">'+escapeHtml(usuraLabel)+'</span>';
  html += '</div>';
  html += '<div class="info-note">'+escapeHtml(pista.note)+'</div>';
  box.innerHTML = html;
  box.classList.add('visible');
}

// Superficie usata dalle regole di assetto: le GT4 non seguono la logica «cordoli aggressivi = più morbido / pista liscia = più rigido»
// (partono già alte e il loro assetto efficace è estremo), quindi per loro vale sempre «media». La scheda continua a mostrare quella vera.
function superficieEffettiva(pista){
  return state.categoria === 'GT4' ? 'media' : pista.superficie;
}
function getPistaSetupBase(pista){
  if(superficieEffettiva(pista)==='cordoli_aggressivi'){
    return { altezza:'più alta del solito', molle:'più morbide', arb:'più morbide' };
  }
  if(superficieEffettiva(pista)==='liscia'){
    return { altezza:'più bassa del solito', molle:'medio rigide', arb:'più rigide' };
  }
  return { altezza:'nella media', molle:'nella media', arb:'nella media' };
}

// Contenuto del riquadro "Per questa pista" della scheda (vuoto se non c'è niente da dire: GT4 su una pista senza note di curve o usura)
function htmlHintPistaInterno(pista){
  const voci = vociSuggerimentoPista(pista);
  const pillole = state.categoria !== 'GT4' && pista.consigli_base && pista.consigli_base.length;
  if(!voci.length && !pillole) return '';
  let h = '<div class="pc-hint-titolo pc-el">Per questa pista</div>';
  if(pillole){
    h += '<div class="pc-verdetti">' + pista.consigli_base.map(c =>
           '<span class="pc-tag pc-el">Consigliato: ' + escapeHtml(c.parametro) + ' ' + escapeHtml(c.valore) + '</span>').join('') + '</div>';
  }
  return h + htmlElencoPista(pista, 'pc-hint-testo pc-hint-lista pc-el');
}
// al cambio di categoria il riquadro cambia (GT4: senza altezza/molle/ARB) senza rifare la scheda
function aggiornaHintPista(){
  const box = document.querySelector('#pista-info .pc-hint');
  const pista = state.pista ? DATA.piste.find(p => p.nome === state.pista) : null;
  if(!box || !pista || box.dataset.cat === state.categoria) return;
  const hint = htmlHintPistaInterno(pista);
  box.innerHTML = hint;
  box.style.display = hint ? '' : 'none';
  box.dataset.cat = state.categoria;
}

// Parte "direzione delle curve + usura gomme" del suggerimento per la pista
// Voci dell'elenco "Per questa pista": punto di partenza di altezza/molle/ARB, prevalenza di curve (non se equilibrate: lo dice già la
// pillola sinistra/destra) e effetto sull'usura delle gomme
function vociSuggerimentoPista(pista){
  const base = getPistaSetupBase(pista);
  const rigiditaTxt = (base.molle===base.arb) ? ('molle/ARB ' + base.molle) : ('molle ' + base.molle + ', ARB ' + base.arb);
  const voci = state.categoria === 'GT4' ? [] : ['Altezza da terra ' + base.altezza, rigiditaTxt + ' come punto di partenza'];   // GT4: niente suggerimento su altezza, molle e ARB
  const direzioneLabel = {
    prevalenza_destra: 'Prevalenza di curve a destra',
    prevalenza_sinistra: 'Prevalenza di curve a sinistra'
  }[pista.curve_direzione];
  if(direzioneLabel) voci.push(direzioneLabel);
  if(pista.usura_gomme==='elevata'){
    if(pista.curve_direzione==='prevalenza_destra') voci.push('Le gomme sinistre scaldano prima; le destre faticano di più a entrare in temperatura');
    else if(pista.curve_direzione==='prevalenza_sinistra') voci.push('Le gomme destre scaldano prima; le sinistre faticano di più a entrare in temperatura');
  }
  return voci;
}
function htmlElencoPista(pista, cls){
  return '<ul class="' + cls + '">' + vociSuggerimentoPista(pista).map(v => '<li>' + escapeHtml(v) + '</li>').join('') + '</ul>';
}

function renderPistaHint(){
  const box = document.getElementById('pista-hint');
  const pista = state.pista ? DATA.piste.find(p=>p.nome===state.pista) : null;
  if(!pista || INTERFACCE_PISTA[pista.nome]){ box.classList.remove('visible'); box.innerHTML=''; return; }  // con la vista personalizzata il suggerimento sta nella scheda
  box.innerHTML = vociSuggerimentoPista(pista).length ? '<div class="hint-text"><b>Per questa pista:</b>' + htmlElencoPista(pista, 'hint-lista') + '</div>' : '';
  if(state.categoria !== 'GT4' && pista.consigli_base && pista.consigli_base.length){
    const badge = pista.consigli_base.map(c=>
      '<span class="chip chip-consigliato">Consigliato: '+escapeHtml(c.parametro)+' '+escapeHtml(c.valore)+'</span>'
    ).join('');
    box.innerHTML += '<div class="context-chips" style="margin:8px 0 0;">'+badge+'</div>';
  }
  box.classList.add('visible');
}

