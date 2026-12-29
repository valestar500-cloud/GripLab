// GripLab · passi che compaiono, render generale, cascate di entrata e uscita
// (parte della logica, divisa dall'ex script.js: i file in js/ si caricano in ordine da index.html e condividono lo stesso ambito globale)

const SLOW = 1.25; // stesso moltiplicatore di --slow in style.css
// Fa partire la cascata d'ingresso dei bottoni di un passo e la toglie a fine animazione
function markEntering(step, delayMs){
  step.style.setProperty('--d', delayMs + 'ms');
  step.classList.add('entering');
  clearTimeout(step._enteringTimer);
  step._enteringTimer = setTimeout(()=> step.classList.remove('entering'), (delayMs + 1300) * SLOW);
}

// Mostra/nasconde un passo con animazione; `entering` serve solo a far entrare i bottoni a cascata alla prima comparsa
function setStepVisible(step, on){
  const was = step.classList.contains('visible');
  if(on === was) return;
  if(on){
    markEntering(step, 0);
  } else {
    step.classList.remove('entering');
  }
  step.classList.toggle('visible', on);
}

// Con la casella «Descrivilo con parole tue» in uso (modalitaTesto) i bottoni spariscono: tornano, con la stessa animazione degli altri
// passi, solo per ciò che il testo non ha detto (problema non capito, fase o domanda mancanti). Il tipo di curva resta nascosto.
// Di base c'è solo la barra della chat: i bottoni compaiono se l'utente preme «Oppure scegli con i bottoni» (bottoniAperti)
// o se riprende una scelta già salvata.
let bottoniAperti = false;
function bottoniVisibili(){
  if(!modalitaTesto) return bottoniAperti ? { problema:true, fase:true, velocita:true, sottocaso:true } : { problema:false, fase:false, velocita:false, sottocaso:false };
  if(!esitoTesto) return { problema:false, fase:false, velocita:false, sottocaso:false };
  if(ORDINE_FASE_PRIMA){
    // prima la fase: se il testo non ha detto il problema tornano i due livelli; se il problema è una curva e manca la fase, solo la fase
    const def = PROBLEMI.find(p=>p.id===state.problema);
    const nonCapito = esitoTesto.tipo === 'nonCapito';
    return { problema:nonCapito, fase: nonCapito || !!(def && def.needsFase && !state.fase), velocita:false, sottocaso: !state.sottocaso };
  }
  return { problema: esitoTesto.tipo === 'nonCapito' || (esitoTesto.tipo !== 'candidati' && !state.problema),
           fase: !state.fase, velocita:false, sottocaso: !state.sottocaso };
}
function updateFaseVisibility(){
  const def = PROBLEMI.find(p=>p.id===state.problema);
  const needsFase = !!(def && def.needsFase);
  const vis = bottoniVisibili();
  if(ORDINE_FASE_PRIMA){
    const g = gruppoAttivo();
    setStepVisible(document.getElementById('fase-step'), vis.fase);
    setStepVisible(document.getElementById('problema-step'), vis.problema && !!g && g !== 'frenata');
  } else {
    setStepVisible(document.getElementById('problema-step'), vis.problema);
    setStepVisible(document.getElementById('fase-step'), needsFase && vis.fase);
  }
  setStepVisible(document.getElementById('curva-step'), needsFase && !!state.fase && vis.velocita && mappaCurveDisponibile());   // mappa delle curve (10b-curve.js), solo per le piste con i tratti
  setStepVisible(document.getElementById('velocita-step'), needsFase && !!state.fase && vis.velocita);
  if(!needsFase) state.velocita_curva = '';
  setStepVisible(document.getElementById('gomme-step'), !!(def && def.temperatura));
  setStepVisible(document.getElementById('sottocaso-step'), !!(def && def.sottocasi) && vis.sottocaso);
  const apri = document.getElementById('bottoni-apri');
  if(apri){
    const aperti = bottoniAperti && !modalitaTesto;
    apri.textContent = aperti ? 'Nascondi i bottoni' : 'Oppure scegli con i bottoni';
    apri.classList.toggle('aperto', aperti);
  }
  // il riquadro dei bottoni (blocco a sé sotto la chat) si apre in altezza quando dentro c'è almeno un livello visibile
  const wrap = document.getElementById('bottoni-wrap');
  if(wrap) wrap.classList.toggle('aperto', !!wrap.querySelector('.substep.visible'));
}

// Le schede delle gomme (e l'icona dell'auto) entrano a cascata quando compare la sezione e quando si passa
// da modifiche base ad avanzate; negli aggiornamenti dal vivo (tocco su Alta/Bassa) la griglia non si anima.
let gommeAnimKey = null;
function animaGriglia(){
  const def = PROBLEMI.find(p=>p.id===state.problema);
  const key = (def && def.temperatura) ? state.gommeModalita : null;
  if(key && key !== gommeAnimKey){
    const g = document.getElementById('wheel-grid');
    const q = s => g.querySelector(s);
    cascadeIn([q('.wheel-card.lf'), q('.wheel-card.rf'), q('.wheel-car'), q('.wheel-card.lr'), q('.wheel-card.rr')].filter(Boolean));
  }
  gommeAnimKey = key;
}

function render(){
  showResults = false;
  if(typeof controllaPillSalva === 'function') controllaPillSalva();
  renderCondizioniChoices();
  renderProblemaChoices();
  updateFaseVisibility();
  renderFaseChoices();
  renderSottocasoChoices();
  renderVelocitaChoices();
  renderCurvaMappa();
  renderGommeModalitaChoices();
  renderWheelGrid();
  animaGriglia();
  renderCategoriaChoices();
  renderPreferenzaChoices();
  renderCarattereNaturale();
  renderResults();
  disegnaEsito(document.getElementById('setup-esito'));
  aggiornaBarreAero();
  aggiornaHintPista();
  aggiornaEsitoTesto();
  syncResultsGlow();
}

// Descrizioni sotto pista e auto: chip e testi scendono a cascata dopo la selezione
function revealInfo(ids){
  const targets = [];
  ids.forEach(id=>{
    const box = document.getElementById(id);
    if(!box || !box.classList.contains('visible')) return;
    box.querySelectorAll('.info-box-tags .chip, .info-note, .hint-text, .context-chips .chip, .pista-card, .pc-el').forEach(t=>{ if(!t.dataset.morph) targets.push(t); });
  });
  cascadeIn(targets);
}
// Cascata con rimbalzo su un elenco di elementi (classe .dv, tolta a fine animazione)
function cascadeIn(targets){
  targets.forEach((t, i)=>{ t.style.setProperty('--i', i); t.classList.add('dv'); });
  setTimeout(()=> targets.forEach(t=>{ t.classList.remove('dv'); t.style.removeProperty('--i'); }),
             (60 + targets.length * 65 + 800) * SLOW);
}

// Uscita: l'animazione opposta a quella di comparsa (rvIn). Quando si sceglie un'altra pista, auto o condizione, ciò che era
// mostrato esce a cascata in ordine inverso (stesso rimbalzo, al contrario) e solo dopo compare il nuovo, con la sua cascata.
// Una richiesta nuova annulla quella ancora in corso (conta l'ultima).
let uscitaToken = 0;
function bersagliUscita(box){
  if(box.id === 'condizioni-info') return [box].concat(Array.from(box.querySelectorAll('.cond-dato, .cond-perche')));
  return Array.from(box.querySelectorAll('.info-box-tags .chip, .info-note, .hint-text, .context-chips .chip, .pista-card, .pc-el'));
}
function uscitaInfo(ids, dopo){
  const mio = ++uscitaToken;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const targets = [];
  ids.forEach(id=>{
    const box = document.getElementById(id);
    if(box && box.classList.contains('visible') && box.innerHTML.trim()) targets.push(...bersagliUscita(box));
  });
  if(reduce || !targets.length){ dopo(); return; }
  targets.reverse().forEach((t, i)=>{ t.classList.remove('dv'); t.style.setProperty('--i', i); t.classList.add('dv-out'); });
  setTimeout(()=>{ if(mio === uscitaToken) dopo(); }, (targets.length * 15 + 200) * SLOW);
}

// Stato dei consigli mostrati: al primo «Mostra i consigli» i blocchi entrano a cascata (revealResults) e il bottone diventa di vetro (.sent);
// quando i consigli si nascondono (render) il bottone torna com'era. (Prima c'era anche una luce viola che viaggiava dal bottone al pannello: tolta.)
let consigliMostrati = false;
// consigli che entrano a cascata con rimbalzo: solo alla prima comparsa, non negli aggiornamenti dal vivo
function revealResults(){
  const content = document.getElementById('results-content');
  const empty = document.getElementById('results-empty');
  const targets = [];
  if(empty.style.display !== 'none') targets.push(empty);
  Array.from(content.children).forEach(c=> targets.push(c));   // un elemento per blocco: i blocchi entrano uno dopo l'altro
  targets.forEach((t, i)=>{ t.style.setProperty('--i', Math.min(i, 14)); t.classList.add('rv'); });
  // durata totale della cascata: ritardo dell'ultimo elemento (max 14 passi) + durata della sua animazione
  const total = (80 + Math.min(Math.max(targets.length - 1, 0), 14) * 65 + 800) * SLOW;
  // i messaggi (Per questa auto, Tecnica di guida, avvisi) si accendono con il loro colore appena il loro blocco è entrato
  const carte = Array.from(content.querySelectorAll('.principio, .tecnica-guida'));
  carte.forEach(c=>{
    const b = c.closest('#results-content > *'), k = Math.min(Math.max(targets.indexOf(b), 0), 14);
    c.style.setProperty('--gd', (80 + k * 65 + 420) + 'ms'); c.classList.add('glow-entra');
  });
  setTimeout(()=> targets.forEach(t=>{ t.classList.remove('rv'); t.style.removeProperty('--i'); }), total);
  setTimeout(()=> carte.forEach(c=>{ c.classList.remove('glow-entra'); c.style.removeProperty('--gd'); }), total + 1400 * SLOW);
  // la pillola degli avvisi fa tre lampeggi di luce appena i consigli sono comparsi
  const pill = document.getElementById('avvisi-pill');
  if(pill) setTimeout(()=>{
    pill.classList.add('lampeggia');
    setTimeout(()=> pill.classList.remove('lampeggia'), 3 * 800 * SLOW + 200);
  }, total - 300 * SLOW);
  return total;
}
function syncResultsGlow(){
  if(showResults === consigliMostrati) return;
  consigliMostrati = showResults;
  const btn = document.getElementById('show-btn');
  if(showResults){ btn.classList.add('sent'); revealResults(); }
  else btn.classList.remove('sent');
}

