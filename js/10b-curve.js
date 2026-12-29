// GripLab · mappa delle curve: «In quale curva?» con il tracciato della pista e le curve cliccabili
// (parte della logica: i file in js/ si caricano in ordine da index.html e condividono lo stesso ambito globale)
//
// Dati: data/acc-curve-piste.json, per ogni curva `tratto: [inizio, fine]` = frazioni (0-1) del giro disegnato in
// <path id="percorso"> del tracciato.svg della pista (lo stesso che usa il pallino della scheda; 0 = rettilineo principale,
// verso di marcia). `etichetta` (facoltativa) = nome corto da scrivere sulla mappa. Compare solo per le piste con almeno
// una curva con `tratto` (oggi Monza). Il clic su un tratto o sul suo nome chiama scegliCurva (10-chat.js): imposta la
// curva e il tipo di curva; un secondo clic la toglie.

const SVG_NS = 'http://www.w3.org/2000/svg';
const percorsiPiste = {};   // url del tracciato → Promise di { d, vb } (letto una volta sola)

function curveConTratto(){
  const v = CURVE_PISTE && CURVE_PISTE.piste && CURVE_PISTE.piste[state.pista];
  return v ? (v.curve || []).filter(c => Array.isArray(c.tratto) && c.tratto.length === 2 && TIPO_CURVA_A_FASCIA[c.tipo]) : [];
}
function mappaCurveDisponibile(){
  const ui = (typeof INTERFACCE_PISTA !== 'undefined') && INTERFACCE_PISTA[state.pista];
  return !!(ui && ui.tracciato && curveConTratto().length);
}
function leggiPercorso(url){
  if(!percorsiPiste[url]){
    percorsiPiste[url] = fetch(url).then(r => r.text()).then(txt => {
      const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
      const p = doc.getElementById('percorso');
      const svg = doc.documentElement;
      if(!p) throw new Error('percorso mancante in ' + url);
      return { d: p.getAttribute('d'), vb: (svg.getAttribute('viewBox') || '0 0 100 100').split(/[\s,]+/).map(Number) };
    });
    percorsiPiste[url].catch(()=> delete percorsiPiste[url]);
  }
  return percorsiPiste[url];
}
function nodoSvg(tag, attr){
  const n = document.createElementNS(SVG_NS, tag);
  Object.entries(attr || {}).forEach(([k, v]) => n.setAttribute(k, v));
  return n;
}
// tratto del giro tra due frazioni, come polilinea (campioni ogni ~1,5 unità del disegno)
function dTratto(path, L, t0, t1){
  const a = t0 * L, b = t1 * L, n = Math.max(8, Math.ceil((b - a) / 1.5));
  let d = '';
  for(let i = 0; i <= n; i++){
    const q = path.getPointAtLength(a + (b - a) * i / n);
    d += (i ? 'L' : 'M') + q.x.toFixed(2) + ' ' + q.y.toFixed(2);
  }
  return d;
}
function etichettaCurva(c){
  return c.etichetta || c.nome.replace(/^Variante (del |della |di )?/i, '');
}

// Costruisce la mappa (una volta per pista); le classi di selezione si aggiornano a ogni render senza ricostruire
let mappaToken = 0;
function costruisciMappa(box, curve, ui){
  const token = ++mappaToken;
  box.innerHTML = '';
  box.classList.remove('pronta');
  return leggiPercorso(ui.tracciato).then(({ d, vb }) => {
    if(token !== mappaToken) return;
    const area = el('div', 'cm-area');
    const svg = nodoSvg('svg', { viewBox: vb.join(' '), class: 'cm-svg', 'aria-hidden': 'true' });
    svg.style.aspectRatio = vb[2] + ' / ' + vb[3];
    const giro = nodoSvg('path', { d, class: 'cm-giro', pathLength: '1' });
    svg.appendChild(giro);
    area.appendChild(svg);
    box.appendChild(area);
    const L = giro.getTotalLength();
    // baricentro del giro: i nomi vanno dalla parte esterna del tracciato
    let cx = 0, cy = 0;
    for(let i = 0; i < 60; i++){ const q = giro.getPointAtLength(L * i / 60); cx += q.x / 60; cy += q.y / 60; }
    box._campioni = Array.from({ length: 240 }, (_, i) => giro.getPointAtLength(L * i / 240));   // punti del giro per misurare lo spazio libero dei nomi
    curve.forEach((c, i) => {
      const [t0, t1] = c.tratto;
      const g = nodoSvg('g', { class: 'cm-curva', 'data-nome': c.nome });
      g.style.setProperty('--i', i);
      const dd = dTratto(giro, L, t0, t1);
      g.appendChild(nodoSvg('path', { d: dd, class: 'cm-alone' }));
      g.appendChild(nodoSvg('path', { d: dd, class: 'cm-tratto', pathLength: '1' }));
      g.appendChild(nodoSvg('path', { d: dd, class: 'cm-tocco' }));   // fascia larga e invisibile: facile da toccare col dito
      svg.appendChild(g);
      // punto medio e normale verso l'esterno, per il nome
      const tm = (t0 + t1) / 2 * L, m = giro.getPointAtLength(tm);
      const p1 = giro.getPointAtLength(Math.max(0, tm - 3)), p2 = giro.getPointAtLength(Math.min(L, tm + 3));
      let nx = -(p2.y - p1.y), ny = p2.x - p1.x;
      const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      if(nx * (m.x - cx) + ny * (m.y - cy) < 0){ nx = -nx; ny = -ny; }
      const b = el('button', 'cm-nome', etichettaCurva(c));
      b.type = 'button';
      b.dataset.nome = c.nome;
      b.title = c.nome;
      b.style.setProperty('--i', i);
      b._ancora = { x: m.x, y: m.y, nx, ny };
      area.appendChild(b);
    });
    const didascalia = el('div', 'cm-didascalia');
    box.appendChild(didascalia);
    box._vb = vb;
    collegaMappa(box, curve);
    posizionaNomi(box);
    if(!box._ro && 'ResizeObserver' in window){
      box._ro = new ResizeObserver(()=> posizionaNomi(box));
      box._ro.observe(box);
    }
    aggiornaMappa(box);
    box.classList.add('pronta');
    if(box._daAnimare) animaMappa(box);
  }).catch(()=>{ if(token === mappaToken) box.innerHTML = ''; });
}

// Nomi accanto al loro tratto, sempre dalla parte esterna del tracciato: il disegno si restringe (margini dell'area) quanto basta
// perché tutti i nomi stiano nel riquadro; poi i nomi che si sovrappongono si allontanano tra loro.
// Tutto è calcolato dalla sola larghezza dell'area, quindi il risultato non dipende dal disegno precedente.
function posizionaNomi(box){
  const area = box.querySelector('.cm-area'), svg = box.querySelector('.cm-svg');
  if(!area || !svg || !box._vb) return;
  const vb = box._vb, AW = area.offsetWidth;
  if(!AW) return;
  const nomi = [...area.querySelectorAll('.cm-nome')].map(b => ({ b, a: b._ancora, w: b.offsetWidth, h: b.offsetHeight }));
  const BASE = 6, MIN_SVG = AW * 0.55;
  // posizioni dei nomi per dei margini dati (m) dell'area attorno al disegno
  const calcola = m => {
    const W = Math.max(MIN_SVG, AW - m.l - m.r), k = W / vb[2];
    const px = q => m.l + (q.x - vb[0]) * k, py = q => m.t + (q.y - vb[1]) * k;
    // spazio libero attorno al nome: distanza minima tra il suo riquadro e la linea del giro
    const libero = (x, y, n) => Math.min(...box._campioni.map(q => Math.hypot(Math.max(0, Math.abs(px(q) - x) - n.w / 2), Math.max(0, Math.abs(py(q) - y) - n.h / 2))));
    return nomi.map(n => {
      const x0 = px(n.a), y0 = py(n.a);
      // otto direzioni attorno al centro del tratto, a due distanze: vince la posizione con più spazio libero dalla linea, con una preferenza per l'esterno
      let best = null;
      for(let d = 0; d < 16; d++){
        const ang = (d % 8) * Math.PI / 4, ux = Math.cos(ang), uy = Math.sin(ang), lontano = d >= 8;
        const dist = (lontano ? 20 : 9) + Math.abs(ux) * n.w / 2 + Math.abs(uy) * n.h / 2;
        const x = x0 + ux * dist, y = y0 + uy * dist, lib = libero(x, y, n);
        // un nome sopra la linea è da evitare; poi conta lo spazio, un po' l'esterno, e un po' la vicinanza alla sua curva
        const punti = Math.min(lib, 16) + 3 * (ux * n.a.nx + uy * n.a.ny) - (lib < 2 ? 60 : 0) - (lontano ? 4 : 0);
        if(!best || punti > best.punti) best = { x, y, punti };
      }
      return { ...n, x: best.x, y: best.y };
    });
  };
  // il disegno si restringe finché tutti i nomi stanno nel riquadro
  let m = { l: BASE, r: BASE, t: BASE, b: BASE };
  for(let giro = 0; giro < 6; giro++){
    const r = calcola(m);
    const W = Math.max(MIN_SVG, AW - m.l - m.r), H = m.t + vb[3] * W / vb[2] + m.b;
    const fuori = {
      l: Math.max(0, ...r.map(q => q.w / 2 + 2 - q.x)),
      r: Math.max(0, ...r.map(q => q.x + q.w / 2 + 2 - (m.l + W + m.r))),
      t: Math.max(0, ...r.map(q => q.h / 2 + 2 - q.y)),
      b: Math.max(0, ...r.map(q => q.y + q.h / 2 + 2 - H))
    };
    if(!fuori.l && !fuori.r && !fuori.t && !fuori.b) break;
    m = { l: m.l + fuori.l, r: m.r + fuori.r, t: m.t + fuori.t, b: m.b + fuori.b };
  }
  const r = calcola(m);
  const W = Math.max(MIN_SVG, AW - m.l - m.r), H = m.t + vb[3] * W / vb[2] + m.b;
  area.style.padding = m.t.toFixed(1) + 'px ' + m.r.toFixed(1) + 'px ' + m.b.toFixed(1) + 'px ' + m.l.toFixed(1) + 'px';
  for(let giro = 0; giro < 30; giro++){
    let mosso = false;
    for(let i = 0; i < r.length; i++) for(let j = i + 1; j < r.length; j++){
      const A = r[i], B = r[j];
      const sx = (A.w + B.w) / 2 + 4 - Math.abs(A.x - B.x), sy = (A.h + B.h) / 2 + 3 - Math.abs(A.y - B.y);
      if(sx > 0 && sy > 0){
        mosso = true;
        if(sx < sy){ const s = (A.x < B.x ? -1 : 1) * sx / 2; A.x += s; B.x -= s; }
        else { const s = (A.y < B.y ? -1 : 1) * sy / 2; A.y += s; B.y -= s; }
      }
    }
    r.forEach(q => { q.x = Math.min(AW - q.w / 2, Math.max(q.w / 2, q.x)); q.y = Math.min(H - q.h / 2, Math.max(q.h / 2, q.y)); });
    if(!mosso) break;
  }
  r.forEach(q => { q.b.style.left = q.x.toFixed(1) + 'px'; q.b.style.top = q.y.toFixed(1) + 'px'; });
}

function collegaMappa(box, curve){
  const trova = nome => curve.find(c => c.nome === nome);
  const scegli = nome => {
    const c = trova(nome);
    if(!c) return;
    scegliCurva(state.curva === c.nome && curvaScelta() ? null : c);
  };
  // passaggio del mouse: tratto e nome si accendono insieme
  const accendi = (nome, on) => box.querySelectorAll('[data-nome]').forEach(n => { if(n.dataset.nome === nome) n.classList.toggle('sopra', on); });
  box.querySelectorAll('.cm-curva, .cm-nome').forEach(n => {
    n.addEventListener('click', ()=> scegli(n.dataset.nome));
    n.addEventListener('pointerenter', ()=> accendi(n.dataset.nome, true));
    n.addEventListener('pointerleave', ()=> accendi(n.dataset.nome, false));
    if(n.tagName === 'BUTTON'){
      n.addEventListener('focus', ()=> accendi(n.dataset.nome, true));
      n.addEventListener('blur', ()=> accendi(n.dataset.nome, false));
    }
  });
}

// Selezione: curva scelta accesa, le altre attenuate; con un tipo di curva scelto ma nessuna curva, quelle di un altro tipo un po' spente
function aggiornaMappa(box){
  const sc = curvaScelta();
  box.classList.toggle('con-scelta', !!sc);
  box.querySelectorAll('[data-nome]').forEach(n => {
    const c = curveConTratto().find(x => x.nome === n.dataset.nome);
    n.classList.toggle('attiva', !!sc && sc.nome === n.dataset.nome);
    n.classList.toggle('altro-tipo', !sc && !!state.velocita_curva && !!c && TIPO_CURVA_A_FASCIA[c.tipo] !== state.velocita_curva);
    if(n.tagName === 'BUTTON') n.setAttribute('aria-pressed', sc && sc.nome === n.dataset.nome ? 'true' : 'false');
  });
  const dida = box.querySelector('.cm-didascalia');
  if(dida){
    let html;
    if(sc){
      const fase = sc.fase_critica && FASI.find(f => f.id === sc.fase_critica);
      html = '<b>' + escapeHtml(sc.nome) + '</b> · curva ' + escapeHtml(sc.tipo)
        + (fase ? ' · si perde tempo in ' + escapeHtml(fase.label.toLowerCase()) : '')
        + '<span class="cm-togli">tocca di nuovo per toglierla</span>';
    } else {
      html = 'Tocca la curva dove hai il problema: tra i consigli comparirà la tecnica di guida.';
    }
    if(dida.innerHTML !== html){
      dida.innerHTML = html;
      dida.classList.remove('cambia'); void dida.offsetWidth; dida.classList.add('cambia');
    }
  }
}

// Entrata: il giro si disegna, poi i tratti delle curve si accendono uno dopo l'altro e i nomi scendono a cascata
function animaMappa(box){
  box._daAnimare = false;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  box.classList.remove('entra'); void box.offsetWidth; box.classList.add('entra');
  clearTimeout(box._entraTimer);
  box._entraTimer = setTimeout(()=> box.classList.remove('entra'), 2600 * SLOW);
}

// La sezione è una tendina chiusa di base (occupa spazio e non è fondamentale): state.mappaCurveAperta, salvata con lo stato.
// Da chiusa l'intestazione mostra comunque la curva scelta.
function initTendinaCurve(){
  const testa = document.getElementById('curva-testa');
  if(!testa || testa._pronta) return;
  testa._pronta = true;
  testa.addEventListener('click', ()=>{
    state.mappaCurveAperta = !state.mappaCurveAperta;
    saveState();
    renderCurvaMappa();
  });
}
function renderCurvaMappa(){
  const step = document.getElementById('curva-step');
  const box = document.getElementById('curva-mappa');
  if(!step || !box) return;
  initTendinaCurve();
  const aperta = !!state.mappaCurveAperta;
  step.classList.toggle('cm-aperta', aperta);
  const testa = document.getElementById('curva-testa');
  if(testa) testa.setAttribute('aria-expanded', aperta ? 'true' : 'false');
  const scelta = document.getElementById('curva-testa-scelta');
  if(scelta){ const sc = curvaScelta(); scelta.textContent = sc ? sc.nome : ''; }
  const visibile = step.classList.contains('visible') && aperta;
  const ui = mappaCurveDisponibile() ? INTERFACCE_PISTA[state.pista] : null;
  const sig = ui ? state.pista : '';
  if(!ui){ box.innerHTML = ''; box.dataset.sig = ''; box._visibile = false; return; }
  const appena = visibile && !box._visibile;
  box._visibile = visibile;
  if(box.dataset.sig !== sig){
    box.dataset.sig = sig;
    box._daAnimare = visibile;
    costruisciMappa(box, curveConTratto(), ui);
    return;
  }
  if(!box.classList.contains('pronta')){ if(appena) box._daAnimare = true; return; }
  aggiornaMappa(box);
  if(appena){ posizionaNomi(box); animaMappa(box); }
}
