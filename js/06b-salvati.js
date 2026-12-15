// GripLab · setup salvati (tappa 1: tutto nel browser, nessun server)
// state.salvati = [ { id, nome, auto, pista, tipo:'slick'|'wet', valori:{ parametro: indice di click }, data:ISO, partenza?:true } ]
// Il setup si salva dalla pillola «Salva setup» che compare in basso dopo una modifica (bottoni dei consigli, bottone delle altezze, slider già confermati):
// «Vuoi salvarlo con un nome?» Sì/No, senza nome si chiama v1, v2, v3… (numerazione per auto e pista). La «Partenza» è il setup di quando l'utente conferma i
// valori (o carica un file, o fa la prima modifica con i bottoni): si crea da sola e si completa se poi imposta altri slider. «Carica» rimette i valori salvati;
// se l'utente stava modificando e quei valori non sono salvati, prima compare l'avviso (Salva e carica / Non salvare / Annulla).
// La sezione è la pillola «Setup salvati» accanto a «Carica il setup dal tuo PC» (index.html: #setup-salvati-btn, #salvati-corpo, #salvati-lista).
const DURATA_PILLOLA_SALVA = 12000;   // ms: dopo tanto la pillola «Salva setup» sparisce da sola (si rinnova a ogni modifica)
let salvatiAperto = false;

function nomeAutoCorrente(){
  const info = getAutoInfo(state.auto);
  return info && info.nome ? info.nome : '';
}
function listaSalvati(){
  if(!Array.isArray(state.salvati)) state.salvati = [];
  return state.salvati;
}
function setCorrente(){
  const set = state.setups && state.setups[chiaveSetup()];
  return set ? Object.assign({}, set) : {};
}
function setUguali(a, b){
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every(p => Number(a[p]) === Number(b[p]));
}
const stessaChiaveSalvato = e => e.auto === nomeAutoCorrente() && e.pista === (state.pista || '');
// ci sono valori impostati che nessun setup salvato (di questa auto e pista) contiene identici
function modificheNonSalvate(){
  const set = setCorrente();
  return Object.keys(set).length > 0 && !listaSalvati().some(e => stessaChiaveSalvato(e) && setUguali(e.valori, set));
}
function prossimoNomeSalvato(){
  let max = 0;
  listaSalvati().forEach(e => { const m = stessaChiaveSalvato(e) && /^v(\d+)$/.exec(e.nome); if(m) max = Math.max(max, Number(m[1])); });
  return 'v' + (max + 1);
}
function nuovoSalvato(nome, valori, extra){
  const e = Object.assign({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    nome, auto:nomeAutoCorrente(), pista:state.pista || '', tipo:state.gommeTipo === 'wet' ? 'wet' : 'slick',
    valori:Object.assign({}, valori), data:new Date().toISOString()
  }, extra || {});
  listaSalvati().push(e);
  saveState();
  return e;
}
function salvaCorrente(nome){
  const e = nuovoSalvato((nome || '').trim().slice(0, 40) || prossimoNomeSalvato(), setCorrente());
  aggiornaSezioneSalvati();
  return e;
}
// La «Partenza»: si crea con i valori di adesso se non c'è ancora e, se c'è, si completa con i parametri impostati e confermati dopo
function aggiornaPartenzaSalvata(){
  const set = setCorrente();
  if(!Object.keys(set).length) return;
  const e = listaSalvati().find(x => x.partenza && stessaChiaveSalvato(x));
  if(!e) nuovoSalvato('Partenza', set, { partenza:true });
  else { Object.keys(set).forEach(p => { if(e.valori[p] === undefined) e.valori[p] = set[p]; }); saveState(); }
  aggiornaSezioneSalvati();
}
// «Azzera i valori» o un nuovo file: la vecchia partenza resta nell'elenco ma non è più quella da completare
function chiudiPartenzaSalvata(){
  listaSalvati().forEach(e => { if(e.partenza && stessaChiaveSalvato(e)){ delete e.partenza; e.nome = 'Partenza precedente'; } });
  saveState(); aggiornaSezioneSalvati();
}

// ---- Pillola «Salva setup» in basso ----
let timerSalva = 0;
function chiudiPillSalva(subito){
  clearTimeout(timerSalva);
  const p = document.getElementById('salva-pill');
  if(!p || p.dataset.chiuso) return;
  p.dataset.chiuso = '1';
  p.id = '';
  if(subito || stileRidotto() || !p.animate){ p.remove(); return; }
  const a = p.animate([{ transform:'translateY(0) scale(1)', opacity:1 }, { transform:'translateY(18px) scale(.94)', opacity:0 }], { duration:280 * SLOW, easing:'cubic-bezier(.4,0,.6,1)', fill:'forwards' });
  a.onfinish = ()=> p.remove();
  setTimeout(()=> p.remove(), 280 * SLOW + 400);
}
function bottonePill(testo, primario, azione){
  const b = el('button', primario ? 'salva-ok' : 'salva-sec', testo);
  b.type = 'button'; b.addEventListener('click', azione);
  return b;
}
// stato: 'invito' (Salva setup), 'nome' (Vuoi salvarlo con un nome?), 'campo' (scrivi il nome), 'fatto' (Salvato come…)
function disegnaPillSalva(stato, testoFatto){
  let p = document.getElementById('salva-pill');
  const nuova = !p;
  if(!p){
    p = el('div', 'salva-pill'); p.id = 'salva-pill'; p.setAttribute('role', 'status');
    document.body.appendChild(p);
    if(!stileRidotto() && p.animate) p.animate([{ transform:'translateY(26px) scale(.92)', opacity:0 }, { transform:'translateY(0) scale(1)', opacity:1 }], { duration:560 * SLOW, easing:'cubic-bezier(.32,.72,0,1)' });
  }
  p.dataset.chiave = chiaveSetup();
  p.dataset.stato = stato;
  clearTimeout(timerSalva);
  const prima = nuova ? null : p.getBoundingClientRect();   // misura prima del cambio, per animare la larghezza
  p.innerHTML = '';
  if(stato === 'invito'){
    p.appendChild(el('span', 'salva-testo', 'Setup modificato'));
    p.appendChild(bottonePill('Salva setup', true, ()=> disegnaPillSalva('nome')));
    const x = el('button', 'salva-chiudi', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Chiudi'); x.addEventListener('click', ()=> chiudiPillSalva());
    p.appendChild(x);
    timerSalva = setTimeout(()=> chiudiPillSalva(), DURATA_PILLOLA_SALVA);
  } else if(stato === 'nome'){
    p.appendChild(el('span', 'salva-testo', 'Vuoi salvarlo con un nome?'));
    p.appendChild(bottonePill('Sì', true, ()=> disegnaPillSalva('campo')));
    p.appendChild(bottonePill('No', false, ()=> finisciSalva('')));
  } else if(stato === 'campo'){
    const inp = el('input', 'salva-input'); inp.type = 'text'; inp.maxLength = 40; inp.placeholder = 'Nome (es. Setup gara)';
    inp.setAttribute('aria-label', 'Nome del setup');
    inp.addEventListener('keydown', e=>{ if(e.key === 'Enter'){ e.preventDefault(); finisciSalva(inp.value); } else if(e.key === 'Escape'){ e.preventDefault(); disegnaPillSalva('nome'); } });
    p.appendChild(inp);
    p.appendChild(bottonePill('Salva', true, ()=> finisciSalva(inp.value)));
    p.appendChild(bottonePill('Indietro', false, ()=> disegnaPillSalva('nome')));
    inp.focus({ preventScroll:true });   // subito, dentro il tocco: su iPhone solo così si apre la tastiera
  } else {
    p.appendChild(el('span', 'salva-testo', testoFatto || 'Salvato'));
    timerSalva = setTimeout(()=> chiudiPillSalva(), 2300);
  }
  if(prima) animaCambioPill(p, prima);
}
// Il cambio di stato della pillola: la larghezza passa dalla misura di prima a quella di dopo (resta centrata) e il contenuto nuovo entra a cascata con la solita
// curva di apertura (Web Animations; nessuna animazione con «riduci animazioni»)
function animaCambioPill(p, prima){
  if(stileRidotto() || !p.animate) return;
  const dopo = p.getBoundingClientRect(), ease = 'cubic-bezier(.32,.72,0,1)';
  if(Math.abs(prima.width - dopo.width) > 1){
    p.style.overflow = 'hidden';
    const fine = ()=>{ p.style.overflow = ''; };
    const a = p.animate([{ width:prima.width + 'px' }, { width:dopo.width + 'px' }], { duration:420 * SLOW, easing:ease });
    a.onfinish = fine; setTimeout(fine, 420 * SLOW + 150);
  }
  Array.from(p.children).forEach((c, i)=>{
    c.animate([{ opacity:0, transform:'translateY(8px) scale(.96)' }, { opacity:1, transform:'none' }], { duration:340 * SLOW, delay:(70 + i * 55) * SLOW, easing:ease, fill:'backwards' });
  });
}
function finisciSalva(nome){
  const p = document.getElementById('salva-pill');
  if(p && p.dataset.chiave !== chiaveSetup()){ chiudiPillSalva(true); return; }   // nel frattempo è cambiata auto o pista
  const e = salvaCorrente(nome);
  disegnaPillSalva('fatto', 'Salvato come «' + e.nome + '»');
}
// Da chiamare dopo ogni modifica (bottoni dei consigli, bottone delle altezze, slider): se ci sono valori non ancora salvati compare la pillola
function suggerisciSalvataggio(){
  rendiElencoSalvati();   // il badge «attuale» dell'elenco segue le modifiche
  if(!modificheNonSalvate()) return;
  if(!listaSalvati().some(e => e.partenza && stessaChiaveSalvato(e))) return;   // finché non c'è una partenza (valori non confermati) non si disturba
  const p = document.getElementById('salva-pill');
  if(p && p.dataset.stato && p.dataset.stato !== 'invito' && p.dataset.stato !== 'fatto') return;   // sta rispondendo: non si interrompe
  disegnaPillSalva('invito');
}

// Al cambio di selezione (render): la pillola vale per un'auto e una pista, se sono cambiate sparisce; l'elenco si ridisegna (badge «attuale», ordine)
function controllaPillSalva(){
  const p = document.getElementById('salva-pill');
  if(p && p.dataset.chiave !== chiaveSetup()) chiudiPillSalva(true);
  aggiornaSezioneSalvati();
}

// ---- Carica un setup salvato ----
function applicaSalvato(e){
  const cambiaAuto = e.auto !== nomeAutoCorrente(), cambiaPista = e.pista !== (state.pista || '');
  const tipo = e.tipo === 'wet' ? 'wet' : 'slick';
  if(cambiaAuto || cambiaPista || tipo !== (state.gommeTipo === 'wet' ? 'wet' : 'slick')){
    if(cambiaAuto) cambiaAutoDaFile(e.auto);
    if(cambiaPista) cambiaPistaDaFile(e.pista);
    state.gommeTipo = tipo; saveState();
    render();   // la selezione cambia: i consigli si rimostrano con «Mostra i consigli»
  }
  const k = chiaveSetup();
  if(!state.setups) state.setups = {};
  state.setups[k] = Object.assign({}, e.valori);
  if(!state.partenza) state.partenza = {};
  if(!state.partenza[k]) state.partenza[k] = {};
  Object.keys(e.valori).forEach(p => { if(state.partenza[k][p] === undefined) state.partenza[k][p] = e.valori[p]; });   // valori messi da un setup salvato: contano come confermati
  saveState();
  chiudiPillSalva(true);
  const pannello = document.getElementById('setup-panel'); if(pannello) pannello.dataset.sig = '';
  if(showResults) renderResults();
  aggiornaSezioneSalvati();
}
function caricaSalvato(id){
  const e = listaSalvati().find(x => x.id === id);
  if(!e) return;
  if(!modificheNonSalvate()){ applicaSalvato(e); return; }
  const html = '<p>Stai modificando il setup attuale e non l\'hai salvato.</p><p>Vuoi salvarlo prima di caricare <b>' + escapeHtml(e.nome) + '</b>? Se scegli «Non salvare» i valori di adesso andranno persi.</p>';
  let wrap = null;
  const chiudi = (esito)=>{
    togliPillolaTop(wrap);
    if(esito === 'salva') salvaCorrente('');
    if(esito === 'salva' || esito === 'no') applicaSalvato(e);
  };
  wrap = creaPillolaTop('conferma-carica-wrap', html, [
    { testo:'Salva e carica', primario:true, azione:()=> chiudi('salva') },
    { testo:'Non salvare', azione:()=> chiudi('no') },
    { testo:'Annulla', azione:()=> chiudi('annulla') }
  ]);
}

// ---- Elenco «Setup salvati» ----
function valoriPerNomeAuto(nome){
  if(!VALORI_AUTO || !nome) return null;
  const id = Object.keys(VALORI_AUTO.auto).find(k => VALORI_AUTO.auto[k].compilata && VALORI_AUTO.auto[k].auto_app === nome);
  return id ? VALORI_AUTO.auto[id] : null;
}
// parametri per i quali l'app dà consigli (tutti i `parametro` delle azioni del dataset), come nomi con asse
let azioniDelDataset = null;
function tutteLeAzioni(){
  if(azioniDelDataset) return azioniDelDataset;
  const viste = new Map();
  const visita = o => {
    if(!o || typeof o !== 'object') return;
    if(Array.isArray(o)){ o.forEach(visita); return; }
    if(typeof o.parametro === 'string' && typeof o.direzione === 'string' && !viste.has(o.parametro)) viste.set(o.parametro, { parametro:o.parametro, senza_percentuale:!!o.senza_percentuale });
    Object.keys(o).forEach(k => visita(o[k]));
  };
  visita(DATA);
  azioniDelDataset = Array.from(viste.values()).filter(a => !a.parametro.startsWith('__'));
  return azioniDelDataset;
}
function parametriMancanti(e){
  const auto = valoriPerNomeAuto(e.auto);
  if(!auto) return [];
  return parametriPannello(tutteLeAzioni(), auto).filter(p => e.valori[p] === undefined || e.valori[p] === null);
}
function dataBreve(iso){
  try{ return new Date(iso).toLocaleString('it-IT', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }); }catch(x){ return ''; }
}
function aggiornaBottoneSalvati(){
  const b = document.getElementById('setup-salvati-btn');
  if(!b) return;
  const n = listaSalvati().length;
  b.textContent = 'Setup salvati' + (n ? ' · ' + n : '');
  b.setAttribute('aria-expanded', salvatiAperto ? 'true' : 'false');
}
function rendiElencoSalvati(){
  const box = document.getElementById('salvati-lista');
  if(!box) return;
  box.innerHTML = '';
  const tutti = listaSalvati().slice().sort((a, b) => (stessaChiaveSalvato(b) - stessaChiaveSalvato(a)) || (b.data < a.data ? -1 : 1));
  if(!tutti.length){
    box.appendChild(el('p', 'salvati-vuoto', 'Ancora nessun setup salvato. Dopo aver cambiato un parametro compare «Salva setup»: qui ritrovi le versioni per tornare indietro.'));
    return;
  }
  const set = setCorrente();
  tutti.forEach(e => {
    const riga = el('div', 'salvato' + (stessaChiaveSalvato(e) && setUguali(e.valori, set) ? ' attuale' : ''));
    const testa = el('div', 'salvato-testa');
    const nome = el('b', 'salvato-nome', e.nome);
    testa.appendChild(nome);
    if(riga.classList.contains('attuale')) testa.appendChild(el('span', 'salvato-badge', 'attuale'));
    testa.appendChild(el('span', 'salvato-data', dataBreve(e.data)));
    riga.appendChild(testa);
    const n = Object.keys(e.valori).length;
    riga.appendChild(el('div', 'salvato-meta', [e.auto, e.pista, e.tipo === 'wet' ? 'Bagnato' : 'Asciutto', n + (n === 1 ? ' valore' : ' valori')].filter(Boolean).join(' · ')));
    const manca = parametriMancanti(e);
    if(manca.length){
      // tanti parametri: se ne vedono pochi e il resto si apre con «mostra tutti»
      const nomi = manca.map(p => nomeParametro(p).toLowerCase()), POCHI = 5;
      const box = el('div', 'salvato-mancano');
      const testo = el('span', '', '');
      const completa = ' Completali per ritrovarlo identico.';
      const mostra = tutti => { testo.textContent = 'Setup incompleto: mancano ' + (tutti ? nomi : nomi.slice(0, POCHI)).join(', ') + (!tutti && nomi.length > POCHI ? ' e altri ' + (nomi.length - POCHI) : '') + '.' + completa; };
      mostra(nomi.length <= POCHI);
      box.appendChild(testo);
      if(nomi.length > POCHI){
        const t = el('button', 'salvato-tutti', 'mostra tutti'); t.type = 'button';
        let tutti = false;
        t.addEventListener('click', ()=>{ tutti = !tutti; mostra(tutti); t.textContent = tutti ? 'mostra meno' : 'mostra tutti'; });
        box.appendChild(document.createTextNode(' ')); box.appendChild(t);
      }
      riga.appendChild(box);
    }
    const az = el('div', 'salvato-azioni');
    const carica = el('button', 'salvato-btn', 'Carica'); carica.type = 'button';
    carica.addEventListener('click', ()=> caricaSalvato(e.id));
    const rinomina = el('button', 'salvato-btn', 'Rinomina'); rinomina.type = 'button';
    rinomina.addEventListener('click', ()=>{
      const inp = el('input', 'salva-input salvato-input'); inp.type = 'text'; inp.maxLength = 40; inp.value = e.nome; inp.setAttribute('aria-label', 'Nuovo nome');
      nome.replaceWith(inp); inp.focus(); inp.select();
      let fatto = false;
      const ok = salva => { if(fatto) return; fatto = true; if(salva && inp.value.trim()){ e.nome = inp.value.trim().slice(0, 40); saveState(); } rendiElencoSalvati(); };
      inp.addEventListener('keydown', ev=>{ if(ev.key === 'Enter'){ ev.preventDefault(); ok(true); } else if(ev.key === 'Escape'){ ev.preventDefault(); ok(false); } });
      inp.addEventListener('blur', ()=> ok(true));
    });
    const elimina = el('button', 'salvato-btn salvato-elimina', 'Elimina'); elimina.type = 'button';
    let timer = 0;
    elimina.addEventListener('click', ()=>{
      if(elimina.dataset.conferma){
        clearTimeout(timer);
        state.salvati = listaSalvati().filter(x => x.id !== e.id); saveState(); aggiornaSezioneSalvati();
        return;
      }
      elimina.dataset.conferma = '1'; elimina.textContent = 'Confermi?';
      timer = setTimeout(()=>{ delete elimina.dataset.conferma; elimina.textContent = 'Elimina'; }, 3000);
    });
    az.appendChild(carica); az.appendChild(rinomina); az.appendChild(elimina);
    riga.appendChild(az);
    box.appendChild(riga);
  });
}
function aggiornaSezioneSalvati(){
  aggiornaBottoneSalvati();
  rendiElencoSalvati();
}
function initSalvati(){
  const b = document.getElementById('setup-salvati-btn'), corpo = document.getElementById('salvati-corpo');
  if(!b || !corpo) return;
  b.addEventListener('click', ()=>{
    salvatiAperto = !salvatiAperto;
    corpo.classList.toggle('aperto', salvatiAperto);
    rendiElencoSalvati(); aggiornaBottoneSalvati();
  });
  aggiornaSezioneSalvati();
}
