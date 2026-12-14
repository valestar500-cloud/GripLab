// GripLab · setup dell'utente: slider, caricamento e scarico del file di ACC, report, bottoni dei click
// (parte della logica, divisa dall'ex script.js: i file in js/ si caricano in ordine da index.html e condividono lo stesso ambito globale)

// ---- Setup attuale dell'utente (slider nel pannello sotto i consigli) ----
// state.setups["<auto>|<pista>"] = { "<parametro>": indice di click } salvato nel browser. Con il valore noto il consiglio diventa
// "da X a Y" e se il parametro è al limite del range lo dice. Solo per le auto con range compilato.
function chiaveSetup(){
  const info = getAutoInfo(state.auto);
  return (info && info.nome ? info.nome : '') + '|' + (state.pista || '');
}
function setupAttuale(par){
  const set = state.setups && state.setups[chiaveSetup()];
  const v = set ? set[par] : undefined;
  return (v === undefined || v === null || isNaN(Number(v))) ? null : Number(v);
}
// state.partenza["<auto>|<pista>"][parametro] = valore di partenza CONFERMATO (serve alla regola del 30% e alla domanda «vuoi considerarlo nel report?»).
// Un valore messo a mano su uno slider non impostato non è ancora la partenza: lo diventa solo con «Conferma i valori» (`confermaPartenze`) o con il caricamento di un file.
// modo: 'partenza' = il valore è la partenza (file); 'slider' = movimento di uno slider, la partenza non si tocca; senza modo (bottoni dei consigli) se manca
// si prende il valore che c'era prima di questa modifica.
function salvaSetupValore(par, idx, modo){
  const k = chiaveSetup();
  const prima = setupAttuale(par);
  if(!state.setups) state.setups = {};
  if(!state.setups[k]) state.setups[k] = {};
  state.setups[k][par] = idx;
  if(modo !== 'slider'){
    if(!state.partenza) state.partenza = {};
    if(!state.partenza[k]) state.partenza[k] = {};
    if(modo === 'partenza') state.partenza[k][par] = idx;
    else if(state.partenza[k][par] === undefined && prima !== null) state.partenza[k][par] = prima;
  }
  saveState();
}
// «Conferma i valori»: i valori messi finora diventano i valori di partenza (quelli già confermati restano com'erano)
function confermaPartenze(){
  const k = chiaveSetup(), set = state.setups && state.setups[k];
  if(!set) return;
  if(!state.partenza) state.partenza = {};
  if(!state.partenza[k]) state.partenza[k] = {};
  Object.keys(set).forEach(par => { if(state.partenza[k][par] === undefined) state.partenza[k][par] = set[par]; });
  saveState();
  aggiornaPartenzaSalvata();   // la «Partenza» nell'elenco dei setup salvati si crea o si completa con i valori appena confermati
}
function partenzaSetup(par){
  const p = state.partenza && state.partenza[chiaveSetup()];
  const v = p ? p[par] : undefined;
  return (v === undefined || v === null || isNaN(Number(v))) ? null : Number(v);
}
function valoreAIndice(p, idx){
  const n = p.indice_max - p.indice_min;
  return p.valore_a_indice_min + (idx - p.indice_min) * (p.valore_a_indice_max - p.valore_a_indice_min) / n;
}
function fmtNum(v, dec){
  return v.toLocaleString('it-IT', { minimumFractionDigits:0, maximumFractionDigits:dec });
}
function testoValore(p, idx){
  const v = valoreAIndice(p, idx);
  switch(p.unita){
    case 'N/m': return fmtNum(Math.round(v / 100) * 100, 0) + ' N/m';
    case 'gradi': return fmtNum(v, 2) + '°';
    case '%': return fmtNum(v, 1) + '%';
    case 'psi': return fmtNum(v, 1) + ' psi';
    case null: case undefined: return fmtNum(v, 0);
    default: return fmtNum(v, 0) + ' ' + p.unita;
  }
}
// valore calcolato in modo approssimato: passi irregolari (caster) o arrotondati (molle)
function valoreApprossimato(p){ return !!p.passo_variabile || p.unita === 'N/m'; }
// Valori minimi consigliati (dati: valori_minimi_consigliati): sotto un certo valore il parametro è anomalo. Ogni regola ha il minimo come valore fisico
// (`valore_min`, es. toe posteriore +0,05°) o come posizione nel range (`posizione_min`, es. 0,5 = metà range) e può valere solo per certe auto/categorie/piste
// (`escludi_auto`, `escludi_categorie`, `aero_livello_max`). `blocca_riduzione` (default sì): il consiglio di ridurre il parametro non lo porta sotto il minimo
// (se l'utente è già sotto, il consiglio resta fermo e compare la nota); `avviso_alla_conferma`: all'atto di confermare i valori compare la pillola con l'avviso.
function regolaMinimoApplicabile(r, auto){
  if(r.escludi_auto && r.escludi_auto.includes(auto.auto_app)) return false;
  if(r.escludi_categorie && r.escludi_categorie.includes(state.categoria)) return false;
  if(r.aero_livello_max != null){
    const pista = state.pista ? DATA.piste.find(x => x.nome === state.pista) : null;
    if(!pista || !pista.aero_livello || pista.aero_livello > r.aero_livello_max) return false;
  }
  return true;
}
// indice minimo di click della regola per quel parametro (null se non calcolabile)
function indiceMinimoRegola(r, p){
  if(p.indice_max == null || p.indice_min == null) return null;
  let idx = null;
  if(r.valore_min != null){
    if(p.valore_a_indice_min == null || p.valore_a_indice_max == null) return null;
    const passoReale = (p.valore_a_indice_max - p.valore_a_indice_min) / (p.indice_max - p.indice_min);
    if(!passoReale) return null;
    idx = p.indice_min + Math.ceil((r.valore_min - p.valore_a_indice_min) / passoReale - 1e-9);
  } else if(r.posizione_min != null){
    idx = p.indice_min + Math.ceil(r.posizione_min * (p.indice_max - p.indice_min) - 1e-9);
  }
  return idx === null ? null : Math.min(p.indice_max, Math.max(p.indice_min, idx));
}
// regola che ferma il consiglio di ridurre `par` (solo con blocca_riduzione), con il suo indice minimo; o null
function minimoRegola(par, p){
  const cfg = DATA.valori_minimi_consigliati, auto = getValoriAuto();
  if(!cfg || !auto) return null;
  const r = cfg.regole.find(x => x.parametro === par && x.blocca_riduzione !== false && regolaMinimoApplicabile(x, auto));
  if(!r) return null;
  const idx = indiceMinimoRegola(r, p);
  return idx === null ? null : { idx, regola:r };
}
// ---- Limiti per stile di guida (dati: limiti_stile, richiesta di Vale 14/12/2026) ----
// Lo stile scelto (Sicuro, Prudente, Grintoso, Aggressivo) mette limiti al consiglio su alcuni parametri (precarico, rake, bumpstop range, ARB): il consiglio
// non spinge il valore oltre il limite; se l'utente è già oltre, resta fermo e passa in «Già al limite». Solo in sotto e sovrasterzo in curva, solo con il
// valore impostato, non per le GT4. Il rake si misura in click (post − ant): per le auto con altezze di partenza diverse conta il click, non il valore fisico.
function limitiStileAttivi(){
  const cfg = DATA.limiti_stile;
  if(!cfg || !state.preferenza) return false;
  if(cfg.solo_problemi && !cfg.solo_problemi.includes(state.problema)) return false;
  if(cfg.escludi_categorie && cfg.escludi_categorie.includes(state.categoria)) return false;
  return true;
}
function pistaVeloce(){
  const cfg = DATA.limiti_stile;
  return !!(cfg && cfg.piste_veloci && state.pista && cfg.piste_veloci.includes(state.pista));
}
function regolaStileApplicabile(r){
  if(r.solo_piste_veloci && !pistaVeloce()) return false;
  if(r.escludi_piste_veloci && pistaVeloce()) return false;
  if(r.stili && !r.stili.includes(state.preferenza)) return false;
  if(r.escludi_layout){
    const info = getAutoInfo(state.auto);
    if(info && r.escludi_layout.includes(info.layout)) return false;
  }
  return true;
}
function nomeStile(){ const s = PREFERENZE.find(p => p.id === state.preferenza); return (s ? s.label : state.preferenza || '').toLowerCase(); }
// limiti (indici di click) che lo stile mette a `par`: { min, max, rMin, rMax (testo del limite) } o null; la regola più stretta vince
function limiteStileParametro(par, p){
  if(!limitiStileAttivi() || p.indice_max == null || p.indice_min == null) return null;
  const cfg = DATA.limiti_stile, T = cfg.testi, range = p.indice_max - p.indice_min;
  let min = null, max = null, tMin = '', tMax = '';
  cfg.regole.forEach(r=>{
    if(r.parametro !== par || !regolaStileApplicabile(r)) return;
    let lo = null, hi = null, tLo = '', tHi = '';
    if(r.tipo === 'rake'){
      const info = getAutoInfo(state.auto), z = info && r.zone[info.layout], ant = setupAttuale('ride_height_ant');
      if(!z || ant === null) return;
      lo = ant + z[0]; hi = ant + z[1];
      tLo = tHi = T.limite_rake.replace('{a}', z[0]).replace('{b}', z[1]);
    } else {
      if(r.posizione_min != null){ lo = p.indice_min + Math.ceil(r.posizione_min * range - 1e-9); tLo = T.limite_min.replace('{x}', Math.round(r.posizione_min * 100) + '%'); }
      if(r.posizione_max != null){ hi = p.indice_min + Math.floor(r.posizione_max * range + 1e-9); tHi = T.limite_max.replace('{x}', Math.round(r.posizione_max * 100) + '%'); }
    }
    if(lo !== null){ lo = Math.min(p.indice_max, Math.max(p.indice_min, lo)); if(min === null || lo > min){ min = lo; tMin = tLo; } }
    if(hi !== null){ hi = Math.min(p.indice_max, Math.max(p.indice_min, hi)); if(max === null || hi < max){ max = hi; tMax = tHi; } }
  });
  return (min === null && max === null) ? null : { min, max, tMin, tMax };
}
// testi dei limiti di stile (dati: limiti_stile.testi)
function testoLimiteStile(m){
  const T = DATA.limiti_stile.testi, s = m.stile;
  return (s.oltre ? T.oltre : T.al_limite).replace('{stile}', nomeStile()).replace('{valore}', m.da).replace('{limite}', s.testo);
}
function testoParzialeStile(m){
  return DATA.limiti_stile.testi.parziale.replace('{stile}', nomeStile()).replace('{limite}', m.stile.testo).replace('{a}', m.a);
}
// testo di «già al limite» (o di valore anomalo, se il limite viene da una regola dei valori minimi)
function testoLimite(m){
  if(m.stile) return testoLimiteStile(m);
  if(m.regola) return (m.sottoMinimo ? m.regola.nota : (m.regola.nota_al_minimo || m.regola.nota)).replace('{valore}', m.da);   // sotto il minimo = valore anomalo; esattamente al minimo = solo «già al minimo»
  return 'il tuo valore (' + m.da + ') è già al ' + (m.pratico != null ? 'minimo consigliato per questa auto (sotto ' + m.pratico + ' è inguidabile)' : m.verso + ' del range');
}
// Movimento del consiglio a partire dal valore attuale dell'utente (null se non impostato)
function movimento(p, par, segno, richiesto){
  const cur = setupAttuale(par);
  if(cur === null || !segno) return null;
  // limite_pratico_min (dati): sotto questo valore l'auto non è guidabile, il consiglio di ridurre non lo supera
  let minimo = p.limite_pratico_min != null ? Math.max(p.indice_min, Math.min(p.limite_pratico_min, cur)) : p.indice_min;
  // valori_minimi_consigliati: stessa cosa, con un valore fisico (se l'utente è già sotto il minimo, il consiglio resta fermo e compare la nota)
  const mr = segno < 0 ? minimoRegola(par, p) : null;
  const vincoloRegola = mr ? Math.min(mr.idx, cur) : null;
  if(mr) minimo = Math.max(minimo, vincoloRegola);
  const senzaStile = Math.min(p.indice_max, Math.max(minimo, cur + segno * richiesto));
  // limiti dello stile di guida: valgono nella direzione in cui spingono; se il valore è già oltre il limite, il consiglio che lo spinge ancora resta fermo
  let nuovo = senzaStile, stile = null;
  const ls = limiteStileParametro(par, p);
  if(ls){
    let lo = minimo, hi = p.indice_max;
    if(segno < 0 && ls.min !== null) lo = Math.max(minimo, Math.min(ls.min, cur));
    if(segno > 0 && ls.max !== null) hi = Math.min(p.indice_max, Math.max(ls.max, cur));
    nuovo = Math.min(hi, Math.max(lo, cur + segno * richiesto));
    if(nuovo !== senzaStile){
      const limite = segno < 0 ? ls.min : ls.max;
      stile = { testo: segno < 0 ? ls.tMin : ls.tMax, oltre: segno < 0 ? cur < limite : cur > limite };
    }
  }
  const applicato = Math.abs(nuovo - cur);
  return {
    stile,
    regola: !stile && mr && nuovo === minimo && vincoloRegola === minimo ? mr.regola : null, sottoMinimo: !!mr && cur < mr.idx,
    par, cur, nuovo, richiesto, applicato, pratico: segno < 0 && p.limite_pratico_min != null && nuovo === minimo && minimo > p.indice_min ? p.limite_pratico_min : null,
    bloccato: applicato === 0, parziale: applicato > 0 && applicato < richiesto,
    verso: segno > 0 ? 'massimo' : 'minimo',
    da: testoValore(p, cur), a: testoValore(p, nuovo), approx: valoreApprossimato(p)
  };
}
// Note "valore troppo alto/basso per questa pista" (dati: valori_attesi_pista): servono i valori impostati dall'utente
function noteValoriPista(a){
  const cfg = DATA.valori_attesi_pista;
  const pista = state.pista ? DATA.piste.find(x => x.nome === state.pista) : null;
  const auto = getValoriAuto();
  if(!cfg || !pista || !auto || a.senza_percentuale) return [];
  if(cfg.escludi_categorie && cfg.escludi_categorie.includes(state.categoria)) return [];   // GT4: nessuna regola su altezza, molle e ARB per tipo di pista
  const m = a.parametro.match(/^(.*?)(?:_(ant|post))?$/);
  const base = m[1], assoProprio = m[2] || null;
  const note = [];
  cfg.regole.forEach(r=>{
    if(r.parametro_base !== base || (r.superficie && pista.superficie !== r.superficie)) return;
    if(r.escludi_auto && r.escludi_auto.includes(auto.auto_app)) return;
    const assi = (r.assi === 'entrambi' || !assoProprio) ? ['ant', 'post'] : [assoProprio];
    const valori = [], obiettivi = [], daApplicare = [];
    assi.forEach(ax=>{
      const par = base + '_' + ax;
      const q = auto.parametri[par];
      const cur = setupAttuale(par);
      if(!q || !q.compilato || q.non_disponibile || q.incongruenza || q.indice_max == null || cur === null) return;
      const range = q.indice_max - q.indice_min;
      const pos = (cur - q.indice_min) / range;
      let target = null;
      if(r.verso === 'basso' && pos <= r.soglia + 1e-9) target = Math.min(q.indice_max, q.indice_min + Math.floor(r.soglia * range + 1e-9) + 1);
      if(r.verso === 'alto' && pos >= 1 - r.soglia - 1e-9) target = Math.max(q.indice_min, q.indice_min + Math.ceil((1 - r.soglia) * range - 1e-9) - 1);
      if(target === null) return;
      const nomeAsse = ax === 'ant' ? 'anteriore' : 'posteriore';
      valori.push(nomeAsse + ' ' + testoValore(q, cur));
      obiettivi.push(testoValore(q, target) + (ax === 'ant' ? ' davanti' : ' dietro'));
      daApplicare.push({ par, q, cur, target });
    });
    if(!valori.length) return;
    // bottone: porta i valori a quello consigliato; per le altezze (mantieni_rake) la stessa variazione va anche all'altro asse,
    // così il rake (altezza posteriore - anteriore) resta invariato e poi si può applicare il consiglio sul rake
    let cambi = daApplicare.map(d => ({ par: d.par, nuovo: d.target, q: d.q }));
    if(r.mantieni_rake){
      const delta = Math.max(...daApplicare.map(d => Math.abs(d.target - d.cur)));
      const dir = r.verso === 'basso' ? 1 : -1;
      cambi = ['ant', 'post'].map(ax=>{
        const par = base + '_' + ax, q = auto.parametri[par], cur = setupAttuale(par);
        if(!q || cur === null) return null;
        return { par, q, nuovo: Math.min(q.indice_max, Math.max(q.indice_min, cur + dir * delta)) };
      }).filter(Boolean);
    }
    const testoBtn = (r.verso === 'basso' ? 'Alza a ' : 'Porta a ') + cambi.map(c => testoValore(c.q, c.nuovo) + (/_ant$/.test(c.par) ? ' davanti' : ' dietro')).join(' e ') + (r.mantieni_rake ? ' (rake invariato)' : '');
    note.push({
      testo: r.nota.replace('{valori}', valori.join(', ')).replace('{obiettivi}', obiettivi.join(' e ')),
      bottone: { testo: testoBtn, cambi: cambi.map(c => c.par + ':' + c.nuovo).join(';') }
    });
  });
  return note;
}
// Click del consiglio: con il valore attuale noto diventa un bottone che porta lo slider a quel valore
function htmlQuantita(cls, testo, m, pref){
  if(pref) cls += ' perc-pref';   // quantità spostata dalla preferenza di guida (ha accanto il vecchio valore barrato): colore dello stile scelto
  if(m && !m.bloccato){
    return '<button type="button" class="perc-btn '+cls+'" data-par="'+m.par+'" data-nuovo="'+m.nuovo+'" title="Applica al tuo setup">'+testo+'</button>';
  }
  return '<span class="'+cls+'">'+testo+'</span>';
}
function chiaveAzione(a){ return a.parametro + '|' + a.direzione; }
function testoDaA(m){ return (m.approx ? 'circa: ' : '') + 'da ' + m.da + ' a ' + m.a; }

const NOMI_PARAMETRI = {
  arb:'Barra antirollio', molle:'Molle', bump_stop:'Bumpstop (durezza)', bump_stop_range:'Bumpstop range',
  bump_lento:'Compressione lenta', bump_veloce:'Compressione veloce', rebound_lento:'Estensione lenta', rebound_veloce:'Estensione veloce',
  ride_height:'Altezza da terra', camber:'Camber', toe:'Toe', caster:'Caster', ala:'Ala posteriore', brake_bias:'Brake bias',
  precarico_differenziale:'Precarico differenziale', abs:'ABS', tc1:'Controllo trazione', tc2:'Controllo trazione 2',
  splitter:'Splitter', brake_duct:'Brake duct'
};
function nomeParametro(par){
  const m = par.match(/^(.*)_(ant|post)$/);
  const base = m ? m[1] : par;
  const nome = NOMI_PARAMETRI[base] || base.replace(/_/g, ' ');
  if(!m || base === 'ala') return nome;
  return nome + (m[2] === 'ant' ? ' anteriore' : ' posteriore');
}
// Parametri mostrati nel pannello: quelli dei consigli visibili, solo se il range dell'auto è compilato e coerente
function parametriPannello(azioni, autoOpt){
  const auto = autoOpt || getValoriAuto();
  if(!auto) return [];
  const out = [];
  const aggiungi = n => {
    const q = auto.parametri[n];
    if(q && q.compilato && !q.non_disponibile && !q.incongruenza && q.indice_max != null && q.passo && !out.includes(n)) out.push(n);
  };
  azioni.forEach(a=>{
    if(a.senza_percentuale) return;
    if(a.parametro === 'abs') return;   // situazionale: non si imposta
    if(/_(ant|post)$/.test(a.parametro) || auto.parametri[a.parametro]) aggiungi(a.parametro);   // anche parametri unici (brake bias, precarico...)
    else { aggiungi(a.parametro + '_ant'); aggiungi(a.parametro + '_post'); }
    if(a.parametro === 'ride_height_post') aggiungi('ride_height_ant');   // rake = altezza posteriore - anteriore
  });
  return out;
}
function etichettaSlider(q, idx){
  const t = testoValore(q, idx);
  return q.unita ? (valoreApprossimato(q) ? 'circa ' : '') + t + ' · click ' + idx : t;
}
// Il pannello (dietro al bottone "Imposta il tuo setup") si ricrea solo quando cambiano auto, pista o elenco dei parametri:
// così uno slider non si rompe mentre lo si trascina.
function contaSetupImpostati(){
  const set = state.setups && state.setups[chiaveSetup()];
  return set ? Object.keys(set).length : 0;
}
function testoToggleSetup(){
  const n = contaSetupImpostati();
  return 'Imposta il tuo setup' + (n ? ' · ' + n + (n === 1 ? ' valore' : ' valori') : '');
}
function aggiornaToggleSetup(){
  const t = document.querySelector('#setup-panel .setup-toggle');
  if(t) t.textContent = testoToggleSetup();
}
// porta lo slider (e la sua etichetta) al valore salvato: serve quando il valore cambia dal bottone di un consiglio
function aggiornaSliderSetup(par){
  const sl = document.getElementById('setup-' + par);
  const v = setupAttuale(par);
  if(!sl || v === null) return;
  sl.value = v;
  const riga = sl.closest('.setup-riga');
  if(riga){ riga.classList.remove('vuoto'); if(riga._aggiorna) riga._aggiorna(); if(riga._setFermo) riga._setFermo(v); }
  aggiornaToggleSetup();
}
// Dopo "Conferma i valori" le righe che prima non c'erano (note, bottoni, consigli) si aprono con un'animazione a discesa.
// La chiave di una riga ignora i numeri del testo: una nota che cambia solo valore non conta come nuova.
const SELETTORE_RIGHE = '.azione, .azione-note li, .azione-note-pista li, .nota-btn, .tier-note, .tier-note-pista, .avviso-auto';
function chiaveRiga(e){
  if(e.classList.contains('azione')) return 'A|' + e.dataset.chiave;
  const az = e.closest('.azione');
  return (az ? az.dataset.chiave : 'T') + '|' + e.className + '|' + e.textContent.trim().replace(/[\d.,−+-]+/g, '#');
}
function firmeRisultati(root){
  const out = new Set();
  root.querySelectorAll(SELETTORE_RIGHE).forEach(e => out.add(chiaveRiga(e)));
  return out;
}
function animaNuoveRighe(root, prima){
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const nuove = Array.from(root.querySelectorAll(SELETTORE_RIGHE)).filter(e => !prima.has(chiaveRiga(e)));
  nuove.forEach(e=>{
    if(nuove.some(p => p !== e && p.contains(e))) return;   // le righe dentro a un consiglio nuovo si aprono con lui
    const h = e.getBoundingClientRect().height;
    e.style.overflow = 'hidden';
    const anim = e.animate([
      { maxHeight:'0px', opacity:0, paddingTop:'0px', paddingBottom:'0px', marginTop:'0px', marginBottom:'0px' },
      { maxHeight:h + 'px', opacity:1 }
    ], { duration:DURATA_NUOVE_RIGHE * SLOW, easing:'ease', fill:'backwards' });
    anim.onfinish = ()=>{ e.style.overflow = ''; };
  });
}
const DURATA_NUOVE_RIGHE = 450;   // ms (poi moltiplicata per SLOW)

// Gli slider salvano il valore ma non ricalcolano i consigli (la pagina scattava mentre si trascinava): li ricalcola il bottone
// "Conferma i valori" in fondo al pannello, che si evidenzia quando ci sono modifiche non ancora applicate.
function segnaModificheSetup(daConfermare){
  const b = document.getElementById('setup-conferma');
  if(!b) return;
  b.classList.toggle('da-confermare', !!daConfermare);
  b.textContent = daConfermare ? 'Conferma i valori' : 'Consigli aggiornati con i tuoi valori';
  b.disabled = !daConfermare;
}
function renderPannelloSetup(azioni){
  const box = document.getElementById('setup-panel');
  if(!box) return;
  const lista = parametriPannello(azioni);
  if(!lista.length){
    // auto vera senza valori compilati: lo si dice, altrimenti sembra che il pannello sia sparito per errore
    const info = VALORI_AUTO ? getAutoInfo(state.auto) : null;
    const conParametri = azioni.some(a => !a.senza_percentuale && a.parametro !== 'abs');
    if(info && info.nome && !getValoriAuto() && conParametri){
      box.dataset.sig = '';
      box.innerHTML = '';
      box.appendChild(el('p', 'setup-avviso', 'Per questa auto i valori del setup non sono ancora disponibili: i consigli restano in lieve/media/decisa.'));
      box.style.display = '';
    } else box.style.display = 'none';
    return;
  }
  box.style.display = '';
  const chiave = chiaveSetup();
  const sig = chiave + '#' + lista.join(',');
  if(box.dataset.sig === sig){ aggiornaToggleSetup(); segnaModificheSetup(false); aggiornaScarico(); return; }
  box.dataset.sig = sig;
  box.innerHTML = '';
  const auto = getValoriAuto();
  const toggle = el('button', 'setup-toggle link-sez', testoToggleSetup());
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', pannelloSetupAperto ? 'true' : 'false');
  const corpo = el('div', 'sez-corpo setup-corpo' + (pannelloSetupAperto ? ' aperto' : ''));
  const clip = el('div', 'sez-clip'), blocco = el('div', 'blocco');
  toggle.addEventListener('click', ()=>{
    pannelloSetupAperto = !pannelloSetupAperto;
    corpo.classList.toggle('aperto', pannelloSetupAperto);
    toggle.setAttribute('aria-expanded', pannelloSetupAperto ? 'true' : 'false');
  });
  const inner = el('div', 'tier');
  inner.appendChild(el('h3', 'tier-title', 'Il tuo setup attuale'));
  inner.appendChild(el('p', 'tier-desc', 'Imposta i valori che hai ora in gioco. Si salva per questa auto e questa pista.'));
  lista.forEach(par=>{
    const q = auto.parametri[par];
    const salvato = setupAttuale(par);
    const riga = el('div', 'setup-riga' + (salvato === null ? ' vuoto' : ''));
    const nome = el('label', 'setup-nome', nomeParametro(par));
    const slider = document.createElement('input');
    slider.type = 'range'; slider.id = 'setup-' + par;
    slider.min = q.indice_min; slider.max = q.indice_max; slider.step = 1;
    slider.value = salvato !== null ? salvato : Math.round((q.indice_min + q.indice_max) / 2);
    nome.htmlFor = slider.id;
    const val = el('span', 'setup-valore');
    const aggiorna = ()=>{ val.textContent = riga.classList.contains('vuoto') ? 'non impostato' : etichettaSlider(q, Number(slider.value)); };
    riga._aggiorna = aggiorna;
    // valore a cui lo slider era fermo l'ultima volta (null = non impostato): serve per «Annulla» e per sapere da dove parte una modifica
    let fermo = salvato;
    riga._setFermo = v => { fermo = v; };
    slider.addEventListener('change', ()=>{
      const nuovo = Number(slider.value);
      // finché il valore non è stato confermato con «Conferma i valori» (o letto da un file) è provvisorio: si può ritoccare senza domande
      if(fermo === null || partenzaSetup(par) === null){ fermo = nuovo; suggerisciSalvataggio(); return; }
      if(nuovo === fermo) return;
      chiediReport({ par, prima:fermo, nuovo, riga, slider, aggiorna, setFermo:v => { fermo = v; } });
    });
    slider.addEventListener('input', ()=>{
      riga.classList.remove('vuoto');
      salvaSetupValore(par, Number(slider.value), 'slider');
      aggiorna();
      aggiornaToggleSetup();
      aggiornaScarico();
      segnaModificheSetup(true);   // i consigli non si ricalcolano mentre si trascina: serve il bottone di conferma
    });
    aggiorna();
    riga.appendChild(nome); riga.appendChild(slider); riga.appendChild(val);
    inner.appendChild(riga);
  });
  const conferma = el('button', 'setup-conferma', 'Consigli aggiornati con i tuoi valori');
  conferma.type = 'button'; conferma.id = 'setup-conferma'; conferma.disabled = true;
  conferma.addEventListener('click', ()=>{
    confermaPartenze();
    const content = document.getElementById('results-content');
    const prima = firmeRisultati(content);
    renderResults();
    animaNuoveRighe(content, prima);
    segnaModificheSetup(false);
    mostraAvvisiSetup();   // se un valore confermato è anomalo (es. toe posteriore sotto +0,05°) compare la pillola con «Va bene»
    // porta in vista l'inizio dei consigli (il pannello degli slider sta sotto la lista, su telefono sarebbe fuori schermo)
    const risultati = document.getElementById('results');
    if(risultati) risultati.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start' });
  });
  inner.appendChild(conferma);
  const reset = el('button', 'setup-azzera', 'Azzera i valori');
  reset.type = 'button';
  reset.addEventListener('click', ()=>{
    chiudiPartenzaSalvata();   // la vecchia «Partenza» resta tra i setup salvati ma non è più quella da completare
    if(state.setups) delete state.setups[chiave];
    if(state.registro) delete state.registro[chiave];
    if(state.partenza) delete state.partenza[chiave];
    saveState();
    box.dataset.sig = '';
    renderResults();
  });
  inner.appendChild(reset);
  const scarica = el('button', 'setup-scarica', 'Scarica il setup modificato');
  scarica.type = 'button'; scarica.id = 'setup-scarica'; scarica.hidden = true;
  scarica.addEventListener('click', scaricaSetupModificato);
  inner.appendChild(scarica);
  const notaScarico = el('p', 'setup-scarica-nota', 'Il file si crea nel tuo browser, non viene inviato da nessuna parte. Salvalo nella stessa cartella del file originale (Documenti\\Assetto Corsa Competizione\\Setups\\…) e in gioco ricarica la lista dei setup.');
  notaScarico.id = 'setup-scarica-nota'; notaScarico.hidden = true;
  inner.appendChild(notaScarico);
  blocco.appendChild(inner); clip.appendChild(blocco); corpo.appendChild(clip);
  box.appendChild(toggle);
  box.appendChild(corpo);
  aggiornaScarico();
}

// Caricamento del setup di ACC (Documents\Assetto Corsa Competizione\Setups\<auto>\<pista>\*.json): si legge nel browser, non viene
// inviato da nessuna parte. Il file contiene carName ma non la pista (resta quella scelta nell'app). I valori vanno in state.setups
// come indici di click, gli stessi degli slider; dove stanno nel file lo dice meta.campi_setup_acc nel file dei valori.
function leggiCampoSetup(d, def){
  let o = d;
  for(let i = 0; i < 3; i++){ if(o == null) return null; o = o[def[i]]; }
  if(Array.isArray(o)) o = def[3] === null ? o[0] : o[def[3]];
  return typeof o === 'number' && isFinite(o) ? o : null;
}
// Scrive nello stato i valori letti dal file per l'auto e la pista correnti (indici di click, come gli slider)
function scriviSetupAcc(d, voce){
  chiudiPartenzaSalvata();   // nuovi valori di partenza: la «Partenza» salvata prima non è più quella corrente
  if(state.registro) delete state.registro[chiaveSetup()];   // nuovi valori di partenza: il report ricomincia
  if(state.partenza) delete state.partenza[chiaveSetup()];
  const campi = VALORI_AUTO.meta.campi_setup_acc;
  let n = 0, fuori = 0;
  Object.keys(campi).forEach(par=>{
    if(par === 'descrizione') return;
    const q = voce.parametri[par];
    if(!q || !q.compilato || q.non_disponibile || q.incongruenza || q.indice_max == null) return;
    const v = leggiCampoSetup(d, campi[par]);
    if(v === null) return;
    if(v < q.indice_min || v > q.indice_max){ fuori++; return; }
    salvaSetupValore(par, v, 'partenza'); aggiornaSliderSetup(par); n++;
  });
  setupOriginale = { d, chiave:chiaveSetup(), auto:voce.auto_app, nome:nomeFileSetup };
  aggiornaPartenzaSalvata();
  return { n, fuori };
}

// Scarico del setup modificato: si parte dal file caricato (tenuto solo in memoria) e si cambiano soltanto i parametri che
// l'utente ha portato a un valore diverso da quello del file; tutto il resto (carburante, gomme, strategia…) resta com'era.
// Il file originale si legge dalla ruota sinistra: il cambio si applica a ogni ruota dell'asse come differenza, così un'eventuale
// asimmetria sinistra/destra resta. La pista non è nel file: il bottone vale solo finché auto e pista sono quelle del caricamento.
let setupOriginale = null;
let nomeFileSetup = '';
function modificheSetupFile(){
  if(!setupOriginale || setupOriginale.chiave !== chiaveSetup()) return [];
  const voce = getValoriAuto();
  if(!voce || voce.auto_app !== setupOriginale.auto) return [];
  const campi = VALORI_AUTO.meta.campi_setup_acc;
  const out = [];
  Object.keys(campi).forEach(par=>{
    if(par === 'descrizione') return;
    const q = voce.parametri[par];
    if(!q || !q.compilato || q.non_disponibile || q.incongruenza || q.indice_max == null) return;
    const vecchio = leggiCampoSetup(setupOriginale.d, campi[par]);
    const nuovo = setupAttuale(par);
    if(vecchio === null || nuovo === null || nuovo === vecchio) return;
    out.push({ par, def:campi[par], q, vecchio, nuovo });
  });
  return out;
}
function scriviCampoSetup(copia, m){
  const [sez, gruppo, campo, pos] = m.def;
  const g = copia[sez][gruppo];
  const limita = v => Math.max(m.q.indice_min, Math.min(m.q.indice_max, v));
  const delta = m.nuovo - m.vecchio;
  if(pos === null){
    g[campo] = m.nuovo;
    if(campo === 'casterLF' && typeof g.casterRF === 'number') g.casterRF = limita(g.casterRF + delta);   // caster: due campi, uno per lato
    return;
  }
  const ruote = m.par.indexOf('brake_duct') === 0 ? [pos] : [pos, pos + 1];   // asse = due ruote; brake duct = un valore per asse
  ruote.forEach(i=>{ if(typeof g[campo][i] === 'number') g[campo][i] = limita(g[campo][i] + delta); });
}
function aggiornaScarico(){
  const b = document.getElementById('setup-scarica'), nota = document.getElementById('setup-scarica-nota');
  if(!b) return;
  const attivo = !!setupOriginale && setupOriginale.chiave === chiaveSetup();
  b.hidden = !attivo; if(nota) nota.hidden = !attivo;
  if(!attivo) return;
  const n = modificheSetupFile().length;
  b.disabled = n === 0;
  b.textContent = n ? 'Scarica il setup modificato · ' + n + (n === 1 ? ' valore cambiato' : ' valori cambiati') : 'Nessuna modifica rispetto al file caricato';
}
function scaricaSetupModificato(){
  const mod = modificheSetupFile();
  if(!mod.length) return;
  const copia = JSON.parse(JSON.stringify(setupOriginale.d));
  mod.forEach(m => scriviCampoSetup(copia, m));
  const testo = JSON.stringify(copia, null, '\t').replace(/\n/g, '\r\n');   // stesso stile dei file di ACC (tab, a capo Windows)
  const base = (setupOriginale.nome || 'setup').replace(/\.json$/i, '');
  const url = URL.createObjectURL(new Blob([testo], { type:'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = base + ' (modificato).json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=> URL.revokeObjectURL(url), 1000);
}
function cambiaAutoDaFile(nome){
  const info = DATA.auto.note_specifiche.find(a => a.auto === nome);
  if(!info) return;
  state.categoria = info.categoria; state.auto = nome; saveState();
  renderCategoriaChoices(); renderAutoSelect();
}
function cambiaPistaDaFile(nome){
  state.pista = nome; saveState();
  document.getElementById('pista-select').value = nome;
  renderPistaInfo(); renderPistaHint();
}
// Esito dell'ultimo caricamento, mostrato accanto al bottone (e con i bottoni delle piste se il file non basta a riconoscerla)
let esitoSetup = null;
function disegnaEsito(box){
  if(!box) return;
  box.innerHTML = '';
  if(!esitoSetup || (esitoSetup.chiave !== chiaveSetup() && !esitoSetup.scelta)) return;
  box.classList.toggle('errore', !!esitoSetup.errore);
  box.appendChild(document.createTextNode(esitoSetup.testo));
  (esitoSetup.scelta || []).forEach(pista=>{
    const b = el('button', 'setup-pista-btn', pista);
    b.type = 'button';
    b.addEventListener('click', ()=>{
      const file = esitoSetup.file;
      cambiaPistaDaFile(pista);
      render();
      const r = scriviSetupAcc(file, esitoSetup.voce);
      esitoSetup = { testo:'Letti ' + r.n + ' valori da ' + esitoSetup.voce.auto_app + ' su ' + pista + '.', chiave:chiaveSetup() };
      render();
      disegnaEsito(document.getElementById('setup-esito'));
    });
    box.appendChild(b);
  });
}
// Il file dice l'auto (carName) e un numero di gruppo BoP (trackBopType) che indica la pista o poche candidate: l'auto viene
// selezionata, la pista se è una sola, altrimenti si chiede quale (se la pista già scelta è tra le candidate resta quella).
function applicaSetupAcc(d){
  const car = d && d.carName;
  if(!car || !VALORI_AUTO || !d.basicSetup || !d.advancedSetup) return { testo:'Il file non sembra un setup di ACC.', errore:true };
  const voce = VALORI_AUTO.auto[car];
  if(!voce) return { testo:'Auto del file (' + car + ') non presente nel dataset.', errore:true };
  if(!voce.compilata) return { testo:'Per ' + voce.auto_app + ' i range non sono ancora compilati: non posso leggere il setup.', errore:true };
  const corrente = getValoriAuto();
  if(!corrente || corrente.auto_app !== voce.auto_app) cambiaAutoDaFile(voce.auto_app);
  const candidate = (VALORI_AUTO.meta.piste_da_track_bop || {})[String(d.trackBopType)] || [];
  let scelta = null, nota = '';
  if(candidate.length === 1) cambiaPistaDaFile(candidate[0]);
  else if(candidate.length > 1 && !candidate.includes(state.pista)){ scelta = candidate; nota = ' Pista non univoca, quale è?'; }
  else if(!candidate.length) nota = state.pista ? '' : ' Il file non indica la pista: sceglila tu.';
  render();
  if(scelta){
    esitoSetup = { testo:'Setup di ' + voce.auto_app + ' letto. Il file vale per ' + scelta.join(' o ') + ': quale pista?', chiave:chiaveSetup(), scelta, file:d, voce };
    disegnaEsito(document.getElementById('setup-esito'));
    return esitoSetup;
  }
  const r = scriviSetupAcc(d, voce);
  esitoSetup = { testo:'Letti ' + r.n + ' valori da ' + voce.auto_app + (state.pista ? ' su ' + state.pista : '') + (r.fuori ? ' (' + r.fuori + ' fuori dal range, ignorati)' : '') + '.' + nota,
    chiave:chiaveSetup() };
  disegnaEsito(document.getElementById('setup-esito'));
  return esitoSetup;
}
function caricaSetupDaFile(file){
  nomeFileSetup = file.name || '';
  const reader = new FileReader();
  reader.onload = ()=>{
    try{ applicaSetupAcc(JSON.parse(String(reader.result).replace(/^\uFEFF/, ''))); }
    catch(e){ esitoSetup = { testo:'Non riesco a leggere il file: non è un JSON valido.', errore:true, chiave:chiaveSetup() }; }
    disegnaEsito(document.getElementById('setup-esito'));
  };
  reader.onerror = ()=>{ esitoSetup = { testo:'Non riesco a leggere il file.', errore:true, chiave:chiaveSetup() }; disegnaEsito(document.getElementById('setup-esito')); };
  reader.readAsText(file);
}

// Report delle modifiche: ogni cambio fatto con i bottoni dei click (o con quello delle altezze) viene registrato per auto e pista
// ({ par, da, a, perche }) e salvato con lo stato. Il report mostra, per ogni parametro, dal valore di partenza a quello attuale
// (se alla fine è tornato uguale non compare) con i motivi; si copia come testo.
function descrizioneProblema(){
  const def = PROBLEMI.find(p => p.id === state.problema);
  if(!def) return '';
  const parti = [def.label];
  if(state.fase && def.needsFase){ const f = FASI.find(x => x.id === state.fase); if(f) parti.push(f.label); }
  if(state.velocita_curva) parti.push('curva ' + NOME_VELOCITA[state.velocita_curva]);
  if(state.sottocaso && def.sottocasi){ const sc = DATA.sottocasi[def.sottocasi][state.sottocaso]; if(sc) parti.push(sc.label); }
  return parti.join(' · ');
}
function registraModifica(par, da, a){
  if(da === null || da === a) return;
  const k = chiaveSetup();
  if(!state.registro) state.registro = {};
  if(!state.registro[k]) state.registro[k] = [];
  state.registro[k].push({ par, da, a, perche:descrizioneProblema() });
  saveState();
}
function righeReport(){
  const reg = state.registro && state.registro[chiaveSetup()];
  const auto = getValoriAuto();
  if(!reg || !reg.length || !auto) return [];
  const per = {}, ordine = [];
  reg.forEach(e => {
    if(!per[e.par]){ per[e.par] = { par:e.par, da:e.da, motivi:[] }; ordine.push(e.par); }
    if(e.perche && !per[e.par].motivi.includes(e.perche)) per[e.par].motivi.push(e.perche);
  });
  return ordine.map(par => per[par]).filter(r => {
    const q = auto.parametri[r.par], a = setupAttuale(r.par);
    return q && a !== null && a !== r.da;
  }).map(r => {
    const q = auto.parametri[r.par];
    return { nome:nomeParametro(r.par), da:etichettaSlider(q, r.da), a:etichettaSlider(q, setupAttuale(r.par)), motivi:r.motivi };
  });
}
function testoReport(righe){
  const info = getAutoInfo(state.auto);
  const righeTesto = righe.map(r => '• ' + r.nome + ': da ' + r.da + ' a ' + r.a + (r.motivi.length ? ' (' + r.motivi.join('; ') + ')' : ''));
  return ['GripLab · modifiche al setup', (info && info.nome ? info.nome : '') + (state.pista ? ' · ' + state.pista : '')].concat(righeTesto).join('\n');
}
function htmlReport(){
  const righe = righeReport();
  if(!righe.length) return '';
  let h = '<div class="blocco tier tier-facolt tier-report' + (reportAperto ? ' aperto' : '') + '"><button type="button" class="facolt-testa" aria-expanded="' + (reportAperto ? 'true' : 'false') + '">'
        + '<b>Report delle modifiche</b><span class="facolt-n">' + righe.length + '</span><svg viewBox="0 0 12 8" width="11" height="8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5 6 6l4.5-4.5"/></svg></button>'
        + '<div class="facolt-corpo"><div class="facolt-corpo-in"><p class="tier-desc">I valori che hai cambiato con i bottoni dei consigli, per questa auto e questa pista. Si salva nel browser.</p><ul class="report-lista">';
  righe.forEach(r => {
    h += '<li><b>' + escapeHtml(r.nome) + '</b>: da ' + escapeHtml(r.da) + ' a ' + escapeHtml(r.a)
       + (r.motivi.length ? '<small>' + escapeHtml(r.motivi.join(' · ')) + '</small>' : '') + '</li>';
  });
  h += '</ul><div class="report-azioni"><button type="button" class="report-btn report-copia">Copia il report</button><button type="button" class="report-btn report-svuota">Svuota il report</button></div></div></div></div>';
  return h;
}
function copiaTesto(testo){
  if(navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(testo);
  return new Promise((ok, no) => {
    const t = document.createElement('textarea');
    t.value = testo; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    try{ document.execCommand('copy') ? ok() : no(); }catch(e){ no(e); }
    t.remove();
  });
}

// Bottone dei click di un consiglio: porta il valore dello slider a quello consigliato e il consiglio esce di scena con
// un'animazione (l'utente l'ha seguito). "Il problema si ripresenta" rimette in lista i consigli già applicati: ripartono dal
// valore nuovo, quindi si ripete la stessa variazione sopra a quella già fatta.
function applicaConsiglio(btn){
  const par = btn.dataset.par, nuovo = Number(btn.dataset.nuovo);
  const card = btn.closest('.azione');
  const chiave = card ? card.dataset.chiave : null;
  btn.disabled = true;
  aggiornaPartenzaSalvata();   // prima della modifica: i valori di adesso sono il punto a cui poter tornare
  const prima = setupAttuale(par);
  registraModifica(par, prima, nuovo);
  salvaSetupValore(par, nuovo);
  aggiornaSliderSetup(par);
  { const sl = document.getElementById('setup-' + par); controllaSpostamento(par, prima, nuovo, sl ? sl.closest('.setup-riga') : null); }   // regola del 30% anche con i bottoni dei consigli
  suggerisciSalvataggio();
  let fatto = false;
  const fine = ()=>{ if(fatto) return; fatto = true; if(chiave) seguiti.add(chiave); renderResults(); };
  if(!card || window.matchMedia('(prefers-reduced-motion: reduce)').matches){ fine(); return; }
  const h = card.offsetHeight;
  card.style.overflow = 'hidden';
  const anim = card.animate([
    { opacity:1, transform:'translateX(0)', maxHeight:h + 'px' },
    { opacity:0, transform:'translateX(32px)', maxHeight:'0px', paddingTop:'0px', paddingBottom:'0px' }
  ], { duration:420 * SLOW, easing:'ease', fill:'forwards' });
  anim.onfinish = fine;
  setTimeout(fine, 420 * SLOW + 100);   // rete di sicurezza se l'evento di fine animazione non arriva (scheda in secondo piano)
}
