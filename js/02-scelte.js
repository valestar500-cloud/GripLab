// GripLab · bottoni e tendine di scelta: problema, fase, condizioni, gomme, slider di livello e stile, pista e auto
// (parte della logica, divisa dall'ex script.js: i file in js/ si caricano in ordine da index.html e condividono lo stesso ambito globale)

// Il bagliore del bottone attivo è un elemento unico per gruppo: resta nel contenitore tra un render e l'altro
// e scivola da un bottone all'altro (i bottoni invece vengono ricreati a ogni render).
function getGlow(container){
  if(!container._glow){
    container._glow = el('div','choice-glow');
    container._glow.setAttribute('aria-hidden','true');
  }
  return container._glow;
}
function placeGlow(container, animate){
  const glow = container._glow;
  const active = container.querySelector('.choice-btn.active');
  if(!glow) return;
  if(!active){ glow.classList.remove('on'); return; }
  const wasOn = glow.classList.contains('on');
  // la prima volta (o dopo un ridimensionamento) niente scivolamento: il bagliore parte direttamente dal bottone
  const instant = !animate || !wasOn;
  if(instant) glow.classList.add('no-anim');
  glow.style.left = active.offsetLeft + 'px';
  glow.style.top = active.offsetTop + 'px';
  glow.style.width = active.offsetWidth + 'px';
  glow.style.height = active.offsetHeight + 'px';
  glow.style.setProperty('--i', active.style.getPropertyValue('--i') || 0);
  // colore proprio del bottone (Slick giallo, Wet azzurro); senza, vale --luce
  if(active.dataset.glow) glow.style.setProperty('--glow-c', active.dataset.glow);
  else glow.style.removeProperty('--glow-c');
  glow.classList.toggle('colore-chat', !active.dataset.glow);   // senza colore proprio: la sfumatura viola della chat
  if(instant){ void glow.offsetWidth; glow.classList.remove('no-anim'); }
  glow.classList.add('on');
}
function renderChoices(container, items, selectedId, onPick){
  const glow = getGlow(container);
  Array.from(container.children).forEach(c=>{ if(c !== glow) c.remove(); });
  if(glow.parentNode !== container) container.appendChild(glow);
  items.forEach((item, i)=>{
    const b = el('button','choice-btn'+(item.cls?' '+item.cls:'')+(item.id===selectedId?' active':''), item.label);
    b.type = 'button';
    if(item.sub){
      b.textContent = '';
      b.appendChild(el('span','choice-main', item.label));
      b.appendChild(el('span','choice-sub', item.sub));
    }
    if(item.glow) b.dataset.glow = item.glow;
    b.style.setProperty('--i', i);
    b.addEventListener('click', ()=> onPick(item.id));
    if(item.info){
      // iconcina «i» dentro al bottone: apre le informazioni di quella scelta (non è un secondo bottone annidato per il layout, ma si comporta come tale)
      const ic = el('span', 'info-i', 'i');
      ic.setAttribute('role', 'button'); ic.tabIndex = 0;
      ic.setAttribute('aria-label', item.info.etichetta);
      ic.setAttribute('aria-expanded', item.info.aperta ? 'true' : 'false');
      if(item.info.aperta) ic.classList.add('aperta');
      const apri = e=>{ e.stopPropagation(); item.info.onClick(item.id); };
      ic.addEventListener('click', apri);
      ic.addEventListener('keydown', e=>{ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); apri(e); } });
      b.appendChild(ic);
    }
    container.appendChild(b);
  });
  placeGlow(container, true);
}
function repositionGlows(){
  document.querySelectorAll('.choices').forEach(c=> placeGlow(c, false));
  document.querySelectorAll('.wheel-buttons').forEach(placeWheelGlow);
}
window.addEventListener('resize', repositionGlows);
if(document.fonts && document.fonts.ready) document.fonts.ready.then(repositionGlows);

// Gruppo (fase della guida) attivo: se c'è già un problema si ricava da quello (curva: dalla fase; frenata; altro), altrimenti è quello toccato per primo
function gruppoAttivo(){
  const def = PROBLEMI.find(p=>p.id===state.problema);
  if(def){
    if(def.needsFase) return state.fase || '';
    return def.id === 'instabilita_frenata' ? 'frenata' : 'altro';
  }
  return state.gruppo || '';
}
function scegliGruppo(id){
  if(gruppoAttivo() === id) return;
  const def = PROBLEMI.find(p=>p.id===state.problema);
  if(['ingresso','apex','uscita'].includes(id) && def && def.needsFase){
    state.fase = id;   // stesso problema (sotto o sovrasterzo), un'altra fase: resta tutto il resto
  } else {
    state.gruppo = id; state.problema = null; state.fase = null; state.sottocaso = null; state.velocita_curva = ''; state.curva = '';
    if(PROBLEMI_PER_GRUPPO[id].length === 1) state.problema = PROBLEMI_PER_GRUPPO[id][0];   // Frenata: un solo problema
    if(esitoTesto) esitoTesto = { tipo:'ok' };
  }
  saveState(); render();
}
function renderProblemaChoices(){
  if(ORDINE_FASE_PRIMA){
    const g = gruppoAttivo();
    const items = PROBLEMI.filter(p => (PROBLEMI_PER_GRUPPO[g] || []).includes(p.id));
    renderChoices(document.getElementById('problema-choices'), items, state.problema, id=>{
      const def = PROBLEMI.find(p=>p.id===id);
      state.fase = def.needsFase ? g : (def.fase || null);
      state.problema = id; state.gruppo = '';
      state.sottocaso = null; state.velocita_curva = ''; state.curva = '';
      if(esitoTesto) esitoTesto = { tipo:'ok' };
      saveState(); render();
    });
    return;
  }
  renderChoices(document.getElementById('problema-choices'), PROBLEMI, state.problema, id=>{
    state.problema = id;
    const def = PROBLEMI.find(p=>p.id===id);
    if(!def.needsFase) state.fase = def.fase || null;
    else state.fase = null;
    state.sottocaso = null;
    state.velocita_curva = '';
    state.curva = '';
    if(esitoTesto) esitoTesto = { tipo:'ok' };   // scelto a mano dopo che il testo non era chiaro: da qui si prosegue dallo stato
    saveState(); render();
  });
}
function renderSottocasoChoices(){
  const def = PROBLEMI.find(p=>p.id===state.problema);
  if(!def || !def.sottocasi) return;
  document.getElementById('sottocaso-domanda').textContent = def.domandaSottocaso || 'Quando si manifesta?';
  const casi = DATA.sottocasi[def.sottocasi];
  const items = Object.keys(casi).map(k=>({ id:k, label:casi[k].label }));
  renderChoices(document.getElementById('sottocaso-choices'), items, state.sottocaso, id=>{
    state.sottocaso = id; saveState(); render();
  });
}
function renderFaseChoices(){
  if(ORDINE_FASE_PRIMA){
    document.getElementById('fase-choices').classList.add('fase-gruppi');
    renderChoices(document.getElementById('fase-choices'), GRUPPI_FASE, gruppoAttivo(), scegliGruppo);
    return;
  }
  renderChoices(document.getElementById('fase-choices'), FASI, state.fase, id=>{
    state.fase = id; saveState(); render();
  });
}
function renderVelocitaChoices(){
  renderChoices(document.getElementById('velocita-choices'), VELOCITA_CURVA, state.velocita_curva, id=>{
    state.velocita_curva = (state.velocita_curva===id) ? '' : id; state.curva = ''; saveState(); render();
  });
}
const WHEEL_LABELS = { ant_sx:'Ant. SX', ant_dx:'Ant. DX', post_sx:'Post. SX', post_dx:'Post. DX' };
const WHEEL_LABELS_LUNGHI = { ant_sx:'Anteriore sinistra', ant_dx:'Anteriore destra', post_sx:'Posteriore sinistra', post_dx:'Posteriore destra' };

function buildOmiInputs(key){
  const wrap = el('div','omi-inputs');
  // le ruote di destra hanno l'interno verso l'auto, cioè a sinistra: si leggono I-M-O (le sinistre O-M-I)
  const ordine = /_dx$/.test(key) ? ['i','m','o'] : ['o','m','i'];
  ordine.forEach(zona=>{
    const box = el('div','omi-box');
    box.appendChild(el('div','omi-letter', zona.toUpperCase()));
    const input = document.createElement('input');
    input.type = 'number'; input.className = 'omi-input'; input.placeholder = '—';
    input.value = state.gommeAvanzate[key][zona];
    input.addEventListener('input', ()=>{
      state.gommeAvanzate[key][zona] = input.value;
      saveState(); renderResults();
    });
    box.appendChild(input);
    wrap.appendChild(box);
  });
  return wrap;
}

function renderGommeModalitaChoices(){
  const items = [{id:'base', label:'Modifiche base'}, {id:'avanzate', label:'Modifiche avanzate'}];
  renderChoices(document.getElementById('gomme-modalita-choices'), items, state.gommeModalita, id=>{
    state.gommeModalita = id; saveState(); render();
  });
}
// Condizioni della pista (Asciutto / Bagnato): prima scelta dell'utente, vale per tutti i problemi.
// Lo stato resta in state.gommeTipo ('slick' | 'wet'). Sotto ai bottoni, una breve descrizione della finestra ideale delle gomme.
const CONDIZIONI = [
  { id:'slick', label:'Asciutto', cls:'tipo-btn tipo-slick', glow:'#FFC83D' },
  { id:'wet',   label:'Bagnato',  cls:'tipo-btn tipo-wet',   glow:'#4FB4F2' }
];
const SFONDI_CONDIZIONI = { slick:'assets/sfondi-gomme/Asciutto.jpg', wet:'assets/sfondi-gomme/Bagnato.jpg' };
// La descrizione sotto ai bottoni sta chiusa: si apre a tendina (dal bottone scelto) solo con l'iconcina «i» di Asciutto/Bagnato.
// Quando si sceglie una condizione l'iconcina fa un piccolo ingrandimento per far capire che c'è altro da leggere.
let condizioniInfoAperta = false;
let pulsaIconaCondizione = null;
function renderCondizioniChoices(){
  const items = CONDIZIONI.map(c => Object.assign({}, c, { info:{
    etichetta:'Informazioni su ' + c.label.toLowerCase(),
    aperta: condizioniInfoAperta && state.gommeTipo === c.id,
    onClick: id=>{
      if(id !== state.gommeTipo){ state.gommeTipo = id; condizioniInfoAperta = true; saveState(); render(); }
      else { condizioniInfoAperta = !condizioniInfoAperta; renderCondizioniChoices(); }
    }
  }}));
  renderChoices(document.getElementById('condizioni-choices'), items, state.gommeTipo, id=>{
    if(id !== state.gommeTipo) condizioniInfoAperta = false;   // cambiando condizione la descrizione si richiude: va riaperta con la «i»
    pulsaIconaCondizione = id;
    state.gommeTipo = id; saveState(); render();
  });
  if(pulsaIconaCondizione){
    const attivo = document.querySelector('#condizioni-choices .choice-btn.active .info-i');
    if(attivo) attivo.classList.add('pulsa');
    pulsaIconaCondizione = null;
  }
  renderCondizioniInfo();
}
function renderCondizioniInfo(){
  const box = document.getElementById('condizioni-info');
  const wrap = document.getElementById('condizioni-wrap');
  const c = DATA.condizioni && DATA.condizioni[state.gommeTipo];
  if(!c){ box.classList.remove('visible'); box.innerHTML = ''; wrap.classList.remove('open'); return; }
  // la tendina nasce sotto il bottone della condizione scelta (origine orizzontale dell'animazione)
  const idx = Math.max(0, CONDIZIONI.findIndex(x => x.id === state.gommeTipo));
  wrap.style.setProperty('--cond-ox', ((idx + 0.5) / CONDIZIONI.length * 100) + '%');
  const costruisci = ()=>{
    box.classList.remove('dv-out'); box.style.removeProperty('--i');
    const c = DATA.condizioni[state.gommeTipo];
    box.style.setProperty('--cond-sfondo', "url('" + encodeURI(SFONDI_CONDIZIONI[state.gommeTipo]) + "')");
    // la pressione è la leva principale (prima e in evidenza); la temperatura è la finestra di lavoro, con l'ideale quando c'è
    // due righe una sotto l'altra: la pressione, poi la temperatura generale con l'ideale tra parentesi
    box.innerHTML = '<div class="cond-valori"><span class="cond-dato cond-dato-pressione"><b>Pressione:</b> ' + escapeHtml(c.pressione) + '</span>'
                  + '<span class="cond-dato"><b>Temperatura:</b> ' + escapeHtml(c.temperatura) + (c.temperatura_ideale ? ' (ideale ' + escapeHtml(c.temperatura_ideale) + ')' : '') + '</span></div>'
                  + (Array.isArray(c.perche)
                      ? '<ul class="cond-perche cond-lista">' + c.perche.map(t => '<li>' + escapeHtml(t) + '</li>').join('') + '</ul>'   // più punti: elenco puntato
                      : '<p class="cond-perche">' + escapeHtml(c.perche) + '</p>');
    box.classList.add('visible');
    if(wrap.classList.contains('open')) cascadeIn([box].concat(Array.from(box.querySelectorAll('.cond-dato, .cond-perche'))));   // stessa cascata con rimbalzo delle altre schede
  };
  const eraAperta = wrap.classList.contains('open');
  if(box.dataset.cond !== state.gommeTipo){
    box.dataset.cond = state.gommeTipo;
    if(eraAperta && condizioniInfoAperta) uscitaInfo(['condizioni-info'], costruisci);   // prima esce la condizione precedente
    else if(eraAperta) setTimeout(costruisci, 260 * SLOW);                                // si sta richiudendo: il testo cambia a tendina chiusa
    else costruisci();
  }
  if(condizioniInfoAperta === eraAperta) return;
  wrap.classList.toggle('open', condizioniInfoAperta);
  if(condizioniInfoAperta){
    box.classList.add('tendina');
    setTimeout(()=> box.classList.remove('tendina'), 700 * SLOW);
    cascadeIn(Array.from(box.querySelectorAll('.cond-dato, .cond-perche')));
  }
}

// Bottoni Alta/Bassa delle gomme: la griglia viene ricreata a ogni render, quindi lo scivolamento
// del bagliore si fa con le Web Animations, partendo dalla posizione memorizzata al render precedente.
let wheelGlowPrev = {};
function wheelGlowGeom(active){
  return { left:active.offsetLeft, top:active.offsetTop, width:active.offsetWidth, height:active.offsetHeight };
}
function placeWheelGlow(container){
  const glow = container.querySelector('.wheel-glow');
  const active = container.querySelector('.wheel-btn[class*="active-"]');
  if(!glow || !active) return;
  const g = wheelGlowGeom(active);
  glow.style.left = g.left+'px'; glow.style.top = g.top+'px';
  glow.style.width = g.width+'px'; glow.style.height = g.height+'px';
}
function renderWheelGlows(){
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const next = {};
  if(state.gommeModalita !== 'avanzate'){
    ['ant_sx','ant_dx','post_sx','post_dx'].forEach(key=>{
      const container = document.querySelector('#wheel-grid .wheel-card[data-wheel="'+key+'"] .wheel-buttons');
      const active = container && container.querySelector('.wheel-btn[class*="active-"]');
      if(!active) return;
      const tone = active.classList.contains('active-alta') ? 'alta' : 'bassa';
      const glow = el('div','wheel-glow '+tone);
      glow.setAttribute('aria-hidden','true');
      const idx = Array.prototype.indexOf.call(container.querySelectorAll('.wheel-btn'), active);
      glow.style.setProperty('--i', idx);
      container.insertBefore(glow, container.firstChild);
      placeWheelGlow(container);
      const g = wheelGlowGeom(active);
      const cs = getComputedStyle(glow);
      const cur = Object.assign({}, g, { color:cs.backgroundColor, shadow:cs.boxShadow });
      const prev = wheelGlowPrev[key];
      if(!reduce && glow.animate){
        const px = o => ({ left:o.left+'px', top:o.top+'px', width:o.width+'px', height:o.height+'px',
                            backgroundColor:o.color, boxShadow:o.shadow });
        if(prev){
          glow.animate([px(prev), px(cur)], { duration:500 * SLOW, easing:'cubic-bezier(.34,1.3,.5,1)' });
        } else if(!container.closest('.entering')){
          glow.animate([{ opacity:0, transform:'scale(.85)' }, { opacity:1, transform:'none' }],
                       { duration:300 * SLOW, easing:'ease-out' });
        }
      }
      next[key] = cur;
    });
  }
  wheelGlowPrev = next;
}

function renderWheelGrid(){
  document.getElementById('gomme-step-label').textContent =
    state.gommeModalita==='avanzate' ? 'Inserisci le temperature rilevate (O, M, I)' : 'Quali gomme? (tocca per selezionare)';
  const grid = document.getElementById('wheel-grid');
  grid.innerHTML = '';
  const order = [['ant_sx','lf',true],['ant_dx','rf',true],['post_sx','lr',false],['post_dx','rr',false]];
  order.forEach(([key,cls,isFront])=>{
    const card = el('div','wheel-card '+cls);
    card.dataset.wheel = key;
    if(state.gommeModalita==='avanzate'){
      if(isFront) card.appendChild(buildOmiInputs(key));
      card.appendChild(el('div','wheel-label', WHEEL_LABELS[key]));
      if(!isFront) card.appendChild(buildOmiInputs(key));
    } else {
      card.appendChild(el('div','wheel-label', WHEEL_LABELS[key]));
      const btns = el('div','wheel-buttons');
      ['alta','bassa'].forEach(v=>{
        const b = el('button','wheel-btn'+(state.gomme[key]===v?' active-'+v:''), v==='alta'?'Alta':'Bassa');
        b.type = 'button';
        b.addEventListener('click', ()=>{
          state.gomme[key] = (state.gomme[key]===v) ? '' : v;
          saveState(); render();
        });
        btns.appendChild(b);
      });
      card.appendChild(btns);
    }
    grid.appendChild(card);
  });
  const carIcon = el('div','wheel-car');
  carIcon.innerHTML = '<svg viewBox="0 0 80 120" xmlns="http://www.w3.org/2000/svg">'
    + '<rect class="car-rail" x="10" y="10" width="60" height="8" rx="4"/>'
    + '<rect class="car-rail" x="10" y="102" width="60" height="8" rx="4"/>'
    + '<rect class="car-rail" x="36" y="14" width="8" height="92" rx="4"/>'
    + '<circle class="car-hub" cx="40" cy="60" r="5"/>'
    + '<rect class="car-wheel" x="2" y="2" width="16" height="30" rx="5"/>'
    + '<rect class="car-wheel" x="62" y="2" width="16" height="30" rx="5"/>'
    + '<rect class="car-wheel" x="2" y="88" width="16" height="30" rx="5"/>'
    + '<rect class="car-wheel" x="62" y="88" width="16" height="30" rx="5"/>'
    + '</svg>';
  grid.appendChild(carIcon);
  renderWheelGlows();
}
// Slider a pillola con posizioni fisse ma binario liscio (usato per lo stile di guida, 5 posizioni, e per il livello di pilota, 4). Il pallino è un elemento
// nostro (non il cursore nativo) mosso da una molla: segue il dito in modo morbido e al rilascio si assesta sulla posizione più vicina con un piccolo
// rimbalzo; il colore passa da una posizione all'altra in modo continuo (`--v` = posizione con decimali, `--ca`/`--cb`/`--t` = colori delle due posizioni
// vicine e quanto mescolarli, `--n` = numero di intervalli, `--k` = intensità del bagliore).
// Dietro la pillola c'è un bagliore di luce del colore della posizione, fisso: niente animazione (fumo e «gonfiarsi» del bagliore sono stati provati e
// scartati da Vale: «brutta»).
// cfg: { boxId, pistaId, opzioni:[{label, colore, desc}], indice:()=>posizione attuale, intensita:v=>0-1, dimensione?:v=>moltiplicatore della larghezza del bagliore (1 = normale), scelta:i=>applica la scelta }
const STILE_W = 42, STILE_R = STILE_W / 2;   // pallino a pillola (come il cursore degli slider del setup, ma più piatto); il binario lascia mezza pillola ai lati
const stileRidotto = ()=> window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function creaSliderPillola(cfg){
  const op = cfg.opzioni, N = op.length - 1;
  const S = { v:0, vel:0, target:0, drag:false, raf:0, ultimo:0, idx:-1, iAB:-1 };
  const getBox = ()=> document.getElementById(cfg.boxId);
  function disegna(){
    const box = getBox(); if(!box) return;
    const v = Math.min(N, Math.max(0, S.v)), i = Math.min(N - 1, Math.floor(v));
    if(i !== S.iAB){
      S.iAB = i;
      box.style.setProperty('--ca', op[i].colore);
      box.style.setProperty('--cb', op[i + 1].colore);
    }
    box.style.setProperty('--t', ((v - i) * 100).toFixed(1) + '%');
    box.style.setProperty('--v', v.toFixed(4));
    box.style.setProperty('--k', cfg.intensita(v).toFixed(3));
    if(cfg.dimensione) box.style.setProperty('--ka', cfg.dimensione(v).toFixed(3));
  }
  function passo(t){
    const dt = Math.min(.032, ((t - S.ultimo) / 1000) || .016); S.ultimo = t;
    // trascinando la molla è rigida (il pallino segue il dito con un po' di ritardo); al rilascio è più morbida e rimbalza appena
    const k = S.drag ? 420 : 200, c = S.drag ? 40 : 19;
    const a = -k * (S.v - S.target) - c * S.vel;
    S.vel += a * dt; S.v += S.vel * dt;
    if(Math.abs(S.v - S.target) < .002 && Math.abs(S.vel) < .02){ S.v = S.target; S.vel = 0; S.raf = 0; disegna(); return; }
    disegna();
    S.raf = requestAnimationFrame(passo);
  }
  function muovi(target, subito){
    S.target = target;
    if(subito || stileRidotto()){ S.v = target; S.vel = 0; disegna(); return; }
    if(!S.raf){ S.ultimo = performance.now(); S.raf = requestAnimationFrame(passo); }
  }
  // nome e frase sotto il binario: cambiano con una piccola dissolvenza
  function testo(i, animato){
    const box = getBox(); if(!box) return;
    const p = op[i], nome = box.querySelector('.stile-nome'), desc = box.querySelector('.stile-desc');
    box.querySelector('.stile-lato-sx').classList.toggle('nascosto', i === 0);   // agli estremi il nome è già al centro: la scritta del lato non si ripete
    box.querySelector('.stile-lato-dx').classList.toggle('nascosto', i === N);
    const sl = document.getElementById(cfg.pistaId);
    sl.setAttribute('aria-valuenow', i); sl.setAttribute('aria-valuetext', p.label);
    if(S.idx === i && nome.textContent === p.label) return;
    S.idx = i;
    nome.textContent = p.label; desc.textContent = p.desc;
    if(animato && !stileRidotto() && nome.animate){
      nome.animate([{ opacity:0, transform:'translateY(4px)' }, { opacity:1, transform:'none' }], { duration:260 * SLOW, easing:'ease-out' });
      desc.animate([{ opacity:0 }, { opacity:1 }], { duration:320 * SLOW, easing:'ease-out' });
    }
  }
  function render(){
    const box = getBox(); if(!box) return;
    const i = cfg.indice();
    const pista = document.getElementById(cfg.pistaId);
    if(!box.dataset.pronto){
      box.dataset.pronto = '1';
      const valoreDa = (e)=>{
        const r = pista.getBoundingClientRect(), R = STILE_R;
        return Math.min(N, Math.max(0, (e.clientX - r.left - R) / Math.max(1, r.width - 2 * R) * N));
      };
      pista.addEventListener('pointerdown', e=>{
        if(e.button > 0) return;
        S.drag = true; box.classList.add('premuto');
        try{ pista.setPointerCapture(e.pointerId); }catch(_){}
        muovi(valoreDa(e)); testo(Math.round(S.target), true);
        e.preventDefault();   // niente focus programmatico: farebbe comparire il segno di focus anche con il mouse o il dito
      });
      pista.addEventListener('pointermove', e=>{
        if(!S.drag) return;
        muovi(valoreDa(e)); testo(Math.round(S.target), true);
      });
      const fine = ()=>{
        if(!S.drag) return;
        S.drag = false; box.classList.remove('premuto');
        const k = Math.round(S.target);
        muovi(k); testo(k, true); cfg.scelta(k);
      };
      pista.addEventListener('pointerup', fine);
      pista.addEventListener('pointercancel', fine);
      pista.addEventListener('keydown', e=>{
        const k = { ArrowLeft:-1, ArrowDown:-1, ArrowRight:1, ArrowUp:1 }[e.key];
        let n = S.idx;
        if(k) n += k; else if(e.key === 'Home') n = 0; else if(e.key === 'End') n = N; else return;
        e.preventDefault();
        n = Math.min(N, Math.max(0, n));
        muovi(n); testo(n, true); cfg.scelta(n);
      });
      muovi(i, true); S.idx = -1; testo(i, false);   // primo disegno: nessuna animazione
      return;
    }
    if(!S.drag && S.idx !== i){ muovi(i); testo(i, true); }
  }
  return { render };
}
const sliderStile = creaSliderPillola({
  boxId:'stile-slider', pistaId:'stile-pista', opzioni:PREFERENZE,
  indice:()=>{ const i = PREFERENZE.findIndex(p=>p.id===state.preferenza); return i < 0 ? PREFERENZE.findIndex(p=>p.id===STILE_PREDEFINITO) : i; },
  intensita:v=> Math.min(1, Math.abs(v - 1.5) / 1.5),   // tenue al centro, piena agli estremi
  dimensione:v=>{ const G = [.6, .6, .6, .6], i = Math.min(G.length - 2, Math.max(0, Math.floor(v))); return G[i] + (G[i + 1] - G[i]) * (v - i); },
  scelta:i=>{ if(PREFERENZE[i].id === state.preferenza) return; state.preferenza = PREFERENZE[i].id; saveState(); render(); }
});
const sliderLivello = creaSliderPillola({
  boxId:'livello-slider', pistaId:'livello-pista', opzioni:LIVELLI_PILOTA,
  indice:()=>{ const i = LIVELLI_PILOTA.findIndex(p=>p.id===state.livello); return i < 0 ? LIVELLI_PILOTA.length - 1 : i; },
  // intensità del bagliore per livello (0-1), valori messi da Vale (il bagliore è debole fino a Esperto e pieno su Professionista)
  intensita:v=>{ const G = [1, 1, 1, 1], i = Math.min(G.length - 2, Math.max(0, Math.floor(v))); return G[i] + (G[i + 1] - G[i]) * (v - i); },
  // larghezza del bagliore (moltiplica i 26px/22px in più attorno alla pillola): Dilettante più stretto (era troppo largo), gli altri livelli come prima
  dimensione:v=>{ const G = [.6, .6, .6, .6], i = Math.min(G.length - 2, Math.max(0, Math.floor(v))); return G[i] + (G[i + 1] - G[i]) * (v - i); },
  scelta:i=>{ if(LIVELLI_PILOTA[i].id === state.livello) return; state.livello = LIVELLI_PILOTA[i].id; saveState(); render(); }
});
function renderPreferenzaChoices(){ sliderStile.render(); sliderLivello.render(); }
// Livello di pilota minimo (1-4) a cui compare un parametro, dai gruppi del JSON; i parametri senza suffisso d'asse (molle, ride_height, bump_stop…) valgono
// come il più basso tra anteriore e posteriore. Non elencati: ammortizzatori veloci = 3, TC = 2, altri = 4. Le voci di sola tecnica (__tecnica_…) sono sempre visibili.
function livelloMinimoParametro(par){
  if(String(par).startsWith('__')) return 1;
  const gruppi = DATA.profilo_stile && DATA.profilo_stile.livelli_professionismo && DATA.profilo_stile.livelli_professionismo.livelli;
  if(!gruppi) return 1;
  const trova = nome => { const g = gruppi.find(g => g.parametri.includes(nome)); return g ? g.livello : null; };
  let l = trova(par);
  if(l == null && !/_(ant|post)$/.test(par)) l = [trova(par + '_ant'), trova(par + '_post')].filter(x => x != null).sort()[0] || null;
  if(l != null) return l;
  if(/^(bump|rebound)_veloce/.test(par)) return 3;
  if(/^tc/.test(par)) return 2;
  return 4;
}
// posizione (0-3) del livello di pilota scelto
function indiceLivelloPilota(){ const i = LIVELLI_PILOTA.findIndex(p=>p.id===state.livello); return i < 0 ? LIVELLI_PILOTA.length - 1 : i; }
// Ordine alfabetico italiano per le tendine (gli accenti non contano, i numeri si confrontano come numeri: "718" prima di "911")
const COLLATORE = new Intl.Collator('it', { numeric:true, sensitivity:'base' });
function ordinaPerNome(lista, chiave){
  return lista.slice().sort((a, b)=> COLLATORE.compare(a[chiave], b[chiave]));
}

function renderPistaSelect(){
  const sel = document.getElementById('pista-select');
  sel.innerHTML = '';
  sel.appendChild(new Option('Altra pista (generica)',''));
  ordinaPerNome(DATA.piste, 'nome').forEach(p=> sel.appendChild(new Option(p.nome, p.nome)));
  sel.value = state.pista || '';
  sel.addEventListener('change', ()=>{
    state.pista = sel.value; saveState();
    uscitaInfo(['pista-info','pista-hint'], ()=>{ renderPistaInfo(); renderPistaHint(); render(); revealInfo(['pista-info','pista-hint']); });
  });
  renderPistaInfo();
  renderPistaHint();
}
function renderCategoriaChoices(){
  renderChoices(document.getElementById('categoria-choices'), CATEGORIE, state.categoria, id=>{
    if(state.categoria===id) return;
    state.categoria = id; state.auto = ''; saveState();
    renderCategoriaChoices(); renderAutoSelect(true);
    uscitaInfo(['car-info'], ()=>{ renderCarInfo(); render(); });
  });
}

function renderAutoSelect(senzaInfo){
  const sel = document.getElementById('auto-select');
  sel.innerHTML = '';
  sel.appendChild(new Option('Non specificata',''));
  const og1 = document.createElement('optgroup'); og1.label = 'Auto specifiche ' + state.categoria;
  const disponibili = ordinaPerNome(DATA.auto.note_specifiche.filter(a=> a.categoria===state.categoria), 'auto');
  if(disponibili.length){
    disponibili.forEach(a=> og1.appendChild(new Option(a.auto, a.auto)));
  } else {
    const opt = new Option('Nessuna auto ' + state.categoria + ' disponibile ancora', '');
    opt.disabled = true;
    og1.appendChild(opt);
  }
  sel.appendChild(og1);
  const og2 = document.createElement('optgroup'); og2.label = 'Solo layout (generico)';
  og2.appendChild(new Option('Motore anteriore (generico)', '__layout_anteriore__'));
  og2.appendChild(new Option('Motore centrale (generico)', '__layout_centrale__'));
  og2.appendChild(new Option('Motore posteriore (generico)', '__layout_posteriore__'));
  sel.appendChild(og2);
  sel.value = state.auto || '';
  // onchange e non addEventListener: renderAutoSelect gira a ogni cambio di categoria e i gestori si sommerebbero (ognuno farebbe
  // partire l'uscita sulla scheda appena comparsa)
  sel.onchange = ()=>{
    state.auto = sel.value; saveState();
    uscitaInfo(['car-info'], ()=>{ renderCarInfo(); render(); revealInfo(['car-info']); });
  };
  if(!senzaInfo) renderCarInfo();
}

