// GripLab · «Descrivilo con parole tue»: interprete del testo, curve proposte e chat
// (parte della logica, divisa dall'ex script.js: i file in js/ si caricano in ordine da index.html e condividono lo stesso ambito globale)

// ---- Casella «Descrivi il problema» ----
// Interprete a regole, senza server né AI: cerca nel testo le frasi di DATA.interprete_testo (nel JSON) e riempie gli stessi
// bottoni che l'utente userebbe a mano (problema, fase, tipo di curva, domanda dei sottocasi). I consigli li dà sempre il motore.
// Se due problemi sono quasi alla pari chiede quale; se non trova niente lo dice e restano i bottoni.
function normalizzaTesto(t){
  return String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9*]+/g, ' ').trim();
}
function fraseToken(frase){
  return normalizzaTesto(frase).split(' ').filter(Boolean).map(w => w.endsWith('*') ? { p:w.slice(0, -1), pre:true } : { p:w });
}
function parolaCorrisponde(tok, w){ return tok.pre ? w.startsWith(tok.p) : w === tok.p; }
// le parole della frase devono comparire in ordine, con al massimo 3 parole in mezzo
function fraseTrovata(tok, parole){
  for(let i = 0; i < parole.length; i++){
    if(!parolaCorrisponde(tok[0], parole[i])) continue;
    let j = i, ok = true;
    for(let k = 1; k < tok.length && ok; k++){
      let t = -1;
      for(let x = j + 1; x <= j + 4 && x < parole.length; x++){ if(parolaCorrisponde(tok[k], parole[x])){ t = x; break; } }
      if(t < 0) ok = false; else j = t;
    }
    if(ok) return true;
  }
  return false;
}
function punteggioFrasi(frasi, parole){
  let s = 0;
  (frasi || []).forEach(f => { const tok = fraseToken(f); if(tok.length && fraseTrovata(tok, parole)) s += 1 + tok.length; });
  return s;
}
function classificaTesto(gruppo, parole){
  return Object.keys(gruppo || {}).map(id => ({ id, s:punteggioFrasi(gruppo[id], parole) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
}
// Nomi e sinonimi delle curve (acc-curve-piste.json) come frasi del tipo di curva: «alla Roggia», «in Parabolica» valgono «curva lenta/media/veloce»
const TIPO_CURVA_A_FASCIA = { lenta:'bassa', media:'media', veloce:'alta' };
function frasiNomiCurve(){
  const out = { bassa:[], media:[], alta:[] };
  if(!CURVE_PISTE || !CURVE_PISTE.piste) return out;
  Object.values(CURVE_PISTE.piste).forEach(pista => (pista.curve || []).forEach(c => {
    const fascia = TIPO_CURVA_A_FASCIA[c.tipo];
    if(!fascia || !(c.tecnica_guida && c.tecnica_guida.length)) return;   // solo le piste già compilate: le bozze di Imola e Misano hanno sinonimi ambigui (es. «misano», «prima variante»)
    [c.nome].concat(c.sinonimi || []).forEach(n => { if(n) out[fascia].push(n); });
  }));
  return out;
}
// Curve della pista scelta con la tecnica scritta (acc-curve-piste.json): la chat le propone dopo aver capito il problema
function curveDellaPista(){
  const v = CURVE_PISTE && CURVE_PISTE.piste && CURVE_PISTE.piste[state.pista];
  return v ? (v.curve || []).filter(c => TIPO_CURVA_A_FASCIA[c.tipo] && ((c.tecnica_guida && c.tecnica_guida.length) || Array.isArray(c.tratto))) : [];   // con il testo o sulla mappa delle curve
}
// la curva scelta vale solo se il problema è di curva e se il tipo coincide con la velocità impostata
function curvaScelta(){
  const def = PROBLEMI.find(p => p.id === state.problema);
  if(!state.curva || !def || !def.needsFase) return null;
  const c = curveDellaPista().find(x => x.nome === state.curva);
  return c && TIPO_CURVA_A_FASCIA[c.tipo] === state.velocita_curva ? c : null;
}
// proposte: se il tipo è noto solo le curve di quel tipo; senza tipo tutte, ma solo se non sono troppe
const MAX_CURVE_SENZA_TIPO = 8;
function curveProposte(){
  const tutte = curveDellaPista();
  if(state.velocita_curva) return tutte.filter(c => TIPO_CURVA_A_FASCIA[c.tipo] === state.velocita_curva);
  return tutte.length <= MAX_CURVE_SENZA_TIPO ? tutte : [];
}
function curvaDaChiedere(){
  const def = PROBLEMI.find(p => p.id === state.problema);
  return !!(def && def.needsFase && !curvaScelta() && curveProposte().length);
}
// curva nominata nel testo («alla Roggia»): solo tra quelle della pista scelta, e solo se una sola prevale
function curvaNominata(parole){
  const p = curveDellaPista().map(c => ({ c, s:punteggioFrasi([c.nome].concat(c.sinonimi || []), parole) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  return p.length && (p.length === 1 || p[0].s > p[1].s) ? p[0].c : null;
}
// forzato = problema scelto dall'utente tra i candidati
function interpretaTesto(testo, forzato){
  const R = DATA.interprete_testo;
  const out = { problema:null, candidati:[], fase:null, fasiMultiple:false, velocita:'', curva:'', sottocaso:null };
  const parole = normalizzaTesto(testo).split(' ').filter(Boolean);
  if(!R || !parole.length) return out;
  const pt = classificaTesto(R.problemi, parole);
  if(forzato) out.problema = forzato;
  else if(pt.length === 1 || (pt.length > 1 && pt[0].s - pt[1].s >= 2)) out.problema = pt[0].id;
  else if(pt.length > 1) out.candidati = pt.filter(x => x.s >= pt[0].s - 1).slice(0, 3).map(x => x.id);
  if(!out.problema) return out;
  const def = PROBLEMI.find(p => p.id === out.problema);
  if(def.needsFase){
    const f = classificaTesto(R.fasi, parole);
    if(f.length === 1 || (f.length > 1 && f[0].s - f[1].s >= 2)) out.fase = f[0].id;
    else if(f.length > 1) out.fasiMultiple = true;
    // tre fasce: si imposta quella con più punti se le altre non hanno trovato niente o ne hanno almeno 2 in meno
    const nomiCurve = frasiNomiCurve();
    const vp = ['bassa', 'media', 'alta'].map(id => ({ id, s:punteggioFrasi((R.velocita[id] || []).concat(nomiCurve[id] || []), parole) })).filter(x => x.s > 0).sort((x, y) => y.s - x.s);
    if(vp.length === 1 || (vp.length > 1 && vp[0].s - vp[1].s >= 2)) out.velocita = vp[0].id;
    const cn = curvaNominata(parole);
    if(cn){ out.curva = cn.nome; out.velocita = TIPO_CURVA_A_FASCIA[cn.tipo]; }
  }
  if(def.sottocasi){
    const sc = classificaTesto((R.sottocasi || {})[def.sottocasi], parole);
    if(sc.length === 1 || (sc.length > 1 && sc[0].s - sc[1].s >= 1)) out.sottocaso = sc[0].id;
  }
  return out;
}
function applicaInterpretazione(r){
  const def = PROBLEMI.find(p => p.id === r.problema);
  state.problema = r.problema; state.gruppo = '';
  state.fase = def.needsFase ? r.fase : (def.fase || null);
  state.sottocaso = def.sottocasi ? r.sottocaso : null;
  state.velocita_curva = (def.needsFase && (r.fase || r.curva)) ? r.velocita : '';
  state.curva = def.needsFase ? (r.curva || '') : '';
  saveState();
}
// Esito della descrizione: { tipo:'ok' | 'candidati' | 'nonCapito', candidati, testo, fasiMultiple }. Con 'ok' il riepilogo si ricostruisce
// dallo stato a ogni render, così segue anche le scelte fatte con i bottoni ricomparsi per le informazioni mancanti.
// L'esito compare nella finestra della chat (con i bottoni dei candidati) e, solo per 'ok', anche sotto la barra nella pagina.
let modalitaTesto = false;
let esitoTesto = null;
let chat = null, chatTimer = null;
function riempiEsito(box, nelModale){
  if(!box) return;
  box.innerHTML = '';
  const tipo = esitoTesto && esitoTesto.tipo;
  if(!modalitaTesto || !esitoTesto || (tipo === 'ok' && !state.problema) || (!nelModale && tipo !== 'ok')){ box.hidden = true; return; }
  box.hidden = false;
  if(tipo === 'candidati'){
    box.appendChild(document.createTextNode('Non è chiaro quale problema intendi, quale è?'));
    box.appendChild(document.createElement('br'));
    esitoTesto.candidati.forEach(id => {
      const b = el('button', 'setup-pista-btn', PROBLEMI.find(p => p.id === id).label);
      b.type = 'button';
      b.addEventListener('click', () => {
        const r2 = interpretaTesto(esitoTesto.testo, id);
        applicaInterpretazione(r2);
        esitoTesto = { tipo:'ok', fasiMultiple:r2.fasiMultiple };
        render();
        if(curvaDaChiedere()) clearTimeout(chatTimer); else chiudiChatDopoPoco();
      });
      box.appendChild(b);
    });
    return;
  }
  if(tipo === 'nonCapito'){
    const es = ((DATA.interprete_testo || {}).esempi || []).slice(0, 2).map(t => '«' + t + '»').join(' oppure ');
    box.appendChild(document.createTextNode('Non ho capito il problema. Scrivi cosa fa l\'auto e, se puoi, dove' + (es ? ', per esempio ' + es : '') + '. Oppure chiudi e scegli con i bottoni.'));
    return;
  }
  const def = PROBLEMI.find(p => p.id === state.problema);
  const parti = [def.label];
  if(state.fase && def.needsFase) parti.push(FASI.find(f => f.id === state.fase).label);
  if(state.velocita_curva) parti.push('Curva ' + NOME_VELOCITA[state.velocita_curva]);
  if(curvaScelta()) parti.push(curvaScelta().nome);
  if(state.sottocaso && def.sottocasi) parti.push(DATA.sottocasi[def.sottocasi][state.sottocaso].label);
  box.appendChild(el('b', '', 'Ho capito: '));
  box.appendChild(document.createTextNode(parti.join(' · ')));
  let resto;
  if(def.needsFase && !state.fase) resto = esitoTesto.fasiMultiple ? 'Ho trovato più fasi della curva: scegli quale qui sotto.' : 'Scegli la fase della curva qui sotto.';
  else if(def.sottocasi && !state.sottocaso) resto = 'Rispondi alla domanda qui sotto.';
  else if(def.temperatura) resto = 'Scegli le gomme qui sotto.';
  else resto = 'Premi «Mostra i consigli».' + (def.needsFase && !state.velocita_curva ? ' Per consigli più precisi scrivi anche se la curva è lenta, media o veloce.' : '');
  box.appendChild(el('span', 'testo-nota', resto));
  aggiungiProposteCurve(box, def, nelModale);
}
// «In quale curva?»: i nomi delle curve della pista scelta (filtrati per tipo se il testo lo diceva); la scelta porta la tecnica di guida tra i consigli
function scegliCurva(c){
  state.curva = c ? c.nome : '';
  if(c) state.velocita_curva = TIPO_CURVA_A_FASCIA[c.tipo];
  saveState();
  const visibili = showResults;
  render();
  if(visibili){ showResults = true; renderResults(); }
  if(chat && chat.aperta()) chiudiChatDopoPoco();
}
// Chip di una curva: icona della direzione, nome, e sotto la velocità (tre barrette) con la fase in cui si perde più tempo
const ICONE_CURVA = {
  destra:'<path d="M3.5 13V8.5a4.5 4.5 0 0 1 4.5-4.5h4.5M9.5 1.2 12.5 4 9.5 6.8"/>',
  sinistra:'<g transform="translate(16 0) scale(-1 1)"><path d="M3.5 13V8.5a4.5 4.5 0 0 1 4.5-4.5h4.5M9.5 1.2 12.5 4 9.5 6.8"/></g>',
  chicane:'<path d="M4 13v-2.5a3 3 0 0 1 3-3 3 3 0 0 0 3-3V1.5M7.8 3.6 10 1.2l2.2 2.4"/>'
};
const LIVELLO_VELOCITA = { lenta:1, media:2, veloce:3 };
function chipCurva(c, attivo){
  const b = el('button', 'curva-chip' + (attivo ? ' attivo' : ''));
  b.type = 'button';
  b.dataset.nome = c.nome;
  const liv = LIVELLO_VELOCITA[c.tipo] || 0;
  const fase = c.fase_critica && FASI.find(f => f.id === c.fase_critica);
  b.innerHTML = '<span class="cc-ico"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + (ICONE_CURVA[c.direzione] || ICONE_CURVA.chicane) + '</svg></span>'
    + '<span class="cc-testo"><span class="cc-nome">' + escapeHtml(c.nome) + '</span>'
    + '<span class="cc-meta"><span class="cc-vel" aria-hidden="true">' + [1, 2, 3].map(n => '<i' + (n <= liv ? ' class="on"' : '') + '></i>').join('') + '</span>'
    + escapeHtml(c.tipo) + (fase ? ' · si perde tempo in ' + escapeHtml(fase.label.toLowerCase()) : '') + '</span></span>';
  return b;
}
function aggiungiProposteCurve(box, def, nelModale){
  if(!def.needsFase || !state.pista) return;
  const tutte = curveDellaPista();
  if(!tutte.length) return;
  const blocco = el('div', 'testo-curve');
  const prop = curveProposte();
  if(!prop.length){
    blocco.appendChild(el('span', 'testo-nota', 'Su questa pista conosco ' + tutte.length + ' curve: scrivi se è lenta, media o veloce e ti propongo quelle giuste.'));
  } else {
    blocco.appendChild(el('span', 'testo-nota', 'Vuoi la tecnica di guida per una curva? Scegli:'));
    const scelta = curvaScelta();
    const lista = el('div', 'curva-chip-lista');
    prop.forEach(c => {
      const b = chipCurva(c, scelta && scelta.nome === c.nome);
      b.addEventListener('click', () => scegliCurva(scelta && scelta.nome === c.nome ? null : c));
      lista.appendChild(b);
    });
    blocco.appendChild(lista);
    if(nelModale && !scelta){
      const salta = el('button', 'setup-pista-btn', 'Nessuna in particolare');
      salta.type = 'button';
      salta.addEventListener('click', () => chiudiChatDopoPoco());
      lista.appendChild(salta);
    }
  }
  box.appendChild(blocco);
}
function aggiornaEsitoTesto(){
  riempiEsito(document.getElementById('testo-esito'), true);
  riempiEsito(document.getElementById('testo-riepilogo'), false);
}
function esciDaModalitaTesto(){
  modalitaTesto = false; esitoTesto = null; bottoniAperti = true;
  clearTimeout(chatTimer);
  if(chat && chat.aperta()) chat.chiudi();
  updateFaseVisibility(); aggiornaEsitoTesto();
}
// capito qualcosa: la finestra rientra subito nella barra (con la sua animazione); «Ho capito…» resta sotto la barra
function chiudiChatDopoPoco(){
  clearTimeout(chatTimer);
  chatTimer = setTimeout(()=>{
    if(!(chat && chat.aperta())) return;
    chat.chiudi();
    // a finestra rientrata nella barra i consigli partono da soli, come se si premesse «Mostra i consigli»
    const ridotto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    chatTimer = setTimeout(mostraConsigliDaChat, ridotto ? 0 : 620 * 0.85 * SLOW + 80);
  }, 0);
}
// Se il testo ha dato tutto quello che serve (problema, e fase o domanda dei sottocasi se il problema le chiede) mostra i consigli
// e porta la pagina in vista; altrimenti restano i bottoni per ciò che manca. Le gomme chiedono i valori O/M/I: lì non parte da solo.
function mostraConsigliDaChat(){
  if(!modalitaTesto || !state.problema || (chat && chat.aperta())) return;
  const def = PROBLEMI.find(p => p.id === state.problema);
  if(!def || def.temperatura) return;
  if(def.needsFase && !state.fase) return;
  if(def.sottocasi && !state.sottocaso) return;
  showResults = true; renderResults(); syncResultsGlow();
  const risultati = document.getElementById('results');
  if(risultati) risultati.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start' });
}
// Anteprima mentre scrivi (non cambia lo stato): cosa sta capendo l'interprete e, sopra il campo, le curve della pista da completare o scegliere.
// Il testo resta la fonte: un chip scrive il nome della curva nel campo e l'interprete la riconosce come all'invio.
function paroleNormalizzate(t){ return normalizzaTesto(t).split(' ').filter(Boolean); }
function curveDaCompletare(testo, r){
  const tutte = curveDellaPista();
  if(!tutte.length) return { lista:[], completa:false, nota:'' };
  const parole = paroleNormalizzate(testo);
  const ultima = /\s$/.test(testo) ? '' : (parole[parole.length - 1] || '');
  if(ultima.length >= 2){
    const trovate = tutte.filter(c => [c.nome].concat(c.sinonimi || []).some(n => paroleNormalizzate(n).some(w => w.startsWith(ultima) && w !== ultima)));
    if(trovate.length) return { lista:trovate, completa:true, nota:'' };
  }
  if(!r.problema || r.curva) return { lista:[], completa:false, nota:'' };
  const def = PROBLEMI.find(p => p.id === r.problema);
  if(!def || !def.needsFase) return { lista:[], completa:false, nota:'' };
  const fascia = r.velocita;
  const lista = fascia ? tutte.filter(c => TIPO_CURVA_A_FASCIA[c.tipo] === fascia) : (tutte.length <= MAX_CURVE_SENZA_TIPO ? tutte : []);
  return { lista, completa:false, nota: lista.length ? '' : 'Scrivi se la curva è lenta, media o veloce e ti propongo quelle di ' + state.pista + '.' };
}
// L'anteprima non si ricostruisce a ogni tasto: il riquadro si apre e si chiude in altezza, il testo cambia sul posto
// e i chip delle curve entrano o escono uno per uno (solo quelli che compaiono o spariscono), così non lampeggia.
let anteprimaCtx = { testo:'', completa:false };
let anteprimaChiusuraTimer = null;
function parteAnteprima(box, cls){
  let p = box.querySelector('.' + cls);
  if(!p){ p = el('div', cls); box.appendChild(p); }
  return p;
}
function testoSulPosto(nodo, testo){
  if(nodo.dataset.t === testo) return;
  const primo = nodo.dataset.t === undefined;
  nodo.dataset.t = testo;
  nodo.textContent = '';
  if(nodo.classList.contains('testo-live-riga') && testo){ nodo.appendChild(el('span', 'testo-live-k', 'Sto capendo: ')); nodo.appendChild(document.createTextNode(testo)); }
  else nodo.textContent = testo;
  nodo.hidden = !testo;
  if(!primo && testo && nodo.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    nodo.animate([{ opacity:.35, transform:'translateY(3px)' }, { opacity:1, transform:'none' }], { duration:260 * SLOW, easing:'cubic-bezier(.22,1,.36,1)' });
}
function sincronizzaChipCurve(contenitore, lista){
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const voluti = new Set(lista.map(c => c.nome));
  Array.from(contenitore.children).forEach(ch => {
    if(voluti.has(ch.dataset.nome) || ch.classList.contains('esce')) return;
    if(reduce){ ch.remove(); return; }
    ch.classList.add('esce');
    setTimeout(() => ch.remove(), 220 * SLOW);
  });
  const esiste = c => Array.from(contenitore.children).some(x => x.dataset.nome === c.nome && !x.classList.contains('esce'));
  let nuovi = lista.filter(c => !esiste(c)).length;   // ordine della cascata: dal primo all'ultimo dei nuovi
  let prossimo = null;   // si scorre al contrario per inserire i nuovi prima del chip che li segue
  for(let n = lista.length - 1; n >= 0; n--){
    const c = lista[n];
    let ch = Array.from(contenitore.children).find(x => x.dataset.nome === c.nome && !x.classList.contains('esce'));
    if(!ch){
      ch = chipCurva(c, false);
      ch.addEventListener('mousedown', e => e.preventDefault());   // il campo non perde il cursore
      ch.addEventListener('click', () => {
        const input = document.getElementById('testo-input');
        const testo = anteprimaCtx.testo;
        const parole = testo.replace(/\s+$/, '').split(/\s+/);
        // se si sta completando una parola, quella parola viene sostituita dal nome; altrimenti il nome si aggiunge in coda
        const base = anteprimaCtx.completa ? parole.slice(0, -1).join(' ') : testo.replace(/\s+$/, '');
        input.value = (base ? base + ' ' : '') + c.nome + ' ';
        input.dispatchEvent(new Event('input', { bubbles:true }));
        input.focus();
      });
      contenitore.insertBefore(ch, prossimo);
      if(!reduce){
        ch.style.setProperty('--i', --nuovi);
        ch.classList.add('dv');
        setTimeout(() => { ch.classList.remove('dv'); ch.style.removeProperty('--i'); }, (800 + lista.length * 65) * SLOW);
      }
    }
    prossimo = ch;
  }
}
function aggiornaAnteprima(){
  const box = document.getElementById('testo-live'), input = document.getElementById('testo-input');
  if(!box || !input) return;
  let dentro = box.querySelector('.testo-live-in');
  if(!dentro){ dentro = el('div', 'testo-live-in'); box.appendChild(dentro); }
  const riga = parteAnteprima(dentro, 'testo-live-riga'), nota = parteAnteprima(dentro, 'testo-live-nota'), chip = parteAnteprima(dentro, 'curva-chip-lista');
  const testo = input.value;
  const r = testo.trim() ? interpretaTesto(testo) : null;
  const parti = [];
  if(r && r.problema){
    const def = PROBLEMI.find(p => p.id === r.problema);
    parti.push(def.label);
    if(r.fase) parti.push(FASI.find(f => f.id === r.fase).label);
    if(r.velocita) parti.push('Curva ' + NOME_VELOCITA[r.velocita]);
    if(r.curva) parti.push(r.curva);
    if(r.sottocaso && def.sottocasi) parti.push(DATA.sottocasi[def.sottocasi][r.sottocaso].label);
  } else if(r && r.candidati.length){
    parti.push('forse ' + r.candidati.map(id => PROBLEMI.find(p => p.id === id).label).join(' o '));
  }
  const cc = r ? curveDaCompletare(testo, r) : { lista:[], completa:false, nota:'' };
  anteprimaCtx = { testo, completa:cc.completa };
  const aperto = parti.length > 0 || cc.lista.length > 0;
  clearTimeout(anteprimaChiusuraTimer);
  if(aperto){
    testoSulPosto(riga, parti.join(' · '));
    testoSulPosto(nota, cc.nota);
    sincronizzaChipCurve(chip, cc.lista);
  } else {
    // si chiude in altezza e solo dopo si svuota
    sincronizzaChipCurve(chip, []);
    anteprimaChiusuraTimer = setTimeout(() => { delete riga.dataset.t; delete nota.dataset.t; riga.textContent = ''; nota.textContent = ''; chip.textContent = ''; }, 520 * SLOW);
  }
  box.classList.toggle('aperto', aperto);
}
function initTestoProblema(){
  const form = document.getElementById('testo-form');
  const input = document.getElementById('testo-input');
  if(!form || !input) return;
  chat = creaFinestra({
    btn:document.getElementById('testo-apri'), overlay:document.getElementById('chat-overlay'),
    modal:document.getElementById('chat-modal'), fondo:document.getElementById('chat-fondo'),
    chiudi:[document.getElementById('chat-chiudi')], focus:() => input, nonUniforme:true, sulPosto:true
  });
  // «Oppure scegli con i bottoni»: scritta piccola sotto il riquadro della chat; dopo una descrizione esce dalla modalità testo
  document.getElementById('bottoni-apri').addEventListener('click', () => {
    if(modalitaTesto){ esciDaModalitaTesto(); return; }
    bottoniAperti = !bottoniAperti; updateFaseVisibility();
  });
  document.getElementById('testo-apri').addEventListener('click', ()=> clearTimeout(chatTimer));
  // la scheda è un div con role=button: Invio e Spazio la aprono come un bottone
  document.getElementById('testo-apri').addEventListener('keydown', e=>{ if((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget){ e.preventDefault(); e.currentTarget.click(); } });
  input.addEventListener('input', ()=> clearTimeout(chatTimer));   // se ricomincia a scrivere, la finestra non si chiude da sola
  const adatta = ()=>{ input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 220) + 'px'; };
  input.addEventListener('input', adatta);
  let anteprimaTimer = null;
  input.addEventListener('input', ()=>{ clearTimeout(anteprimaTimer); anteprimaTimer = setTimeout(aggiornaAnteprima, 150); });
  input.addEventListener('keydown', e=>{
    if(e.key === 'Enter' && !e.shiftKey && !e.isComposing){ e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable:true })); }
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const testo = input.value.trim();
    if(!testo) return;
    modalitaTesto = true;
    clearTimeout(anteprimaTimer);
    { const live = document.getElementById('testo-live'); if(live) live.classList.remove('aperto'); }
    const r = interpretaTesto(testo);
    if(r.problema){ applicaInterpretazione(r); esitoTesto = { tipo:'ok', fasiMultiple:r.fasiMultiple }; }
    else esitoTesto = r.candidati.length ? { tipo:'candidati', candidati:r.candidati, testo } : { tipo:'nonCapito' };
    render();
    if(r.problema && !curvaDaChiedere()) chiudiChatDopoPoco(); else clearTimeout(chatTimer);
  });
}

