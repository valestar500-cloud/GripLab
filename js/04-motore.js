// GripLab · motore dei consigli: priorità, quantità, regole di pista, auto e valori reali
// (parte della logica, divisa dall'ex script.js: i file in js/ si caricano in ordine da index.html e condividono lo stesso ambito globale)

function getAutoInfo(value){
  if(!value) return null;
  if(value.indexOf('__layout_')===0){
    const layout = value.replace('__layout_','').replace(/__$/,'');
    return { layout, nome:null };
  }
  const entry = DATA.auto.note_specifiche.find(a=>a.auto===value);
  if(entry) return { layout:entry.layout, nome:entry.auto, nota:entry.nota, aspirazione:entry.aspirazione, categoria:entry.categoria };
  return null;
}

function isNaturalTendency(fase, sintomo, layout){
  if(layout==='anteriore'){
    return (sintomo==='sottosterzo') || (fase==='uscita' && sintomo==='sovrasterzo');
  }
  if(layout==='posteriore'){
    return (fase==='ingresso' && sintomo==='sovrasterzo') || (fase==='uscita' && sintomo==='sottosterzo');
  }
  return false;
}

// Carico aerodinamico indicato per la pista (= a quanto tenere l'ala), da aero_livello (1-5): 1-2 basso, 3 medio, 4-5 alto
function getProfiloAero(pista){
  const n = pista && pista.aero_livello;
  if(!n) return 'medio';
  return n <= 2 ? 'basso' : (n >= 4 ? 'alto' : 'medio');
}

function getParametriNonDisponibili(){
  const result = new Set();
  const catDefaults = DATA.auto.non_disponibili_categoria && DATA.auto.non_disponibili_categoria[state.categoria];
  if(catDefaults) catDefaults.forEach(p=>result.add(p));
  const autoInfo = getAutoInfo(state.auto);
  if(autoInfo && autoInfo.nome){
    const entry = DATA.auto.note_specifiche.find(a=>a.auto===autoInfo.nome);
    if(entry && entry.parametri_non_disponibili) entry.parametri_non_disponibili.forEach(p=>result.add(p));
  }
  return result;
}

function getBaseAzioni(){
  const def = PROBLEMI.find(p=>p.id===state.problema);
  if(!def) return { azioni:[], sintomo:null };
  const nonDisponibili = getParametriNonDisponibili();
  const filtra = list => nonDisponibili.size ? list.filter(a=> !nonDisponibili.has(a.parametro)) : list;
  if(def.sottocasi){
    if(!state.sottocaso) return { azioni:[], sintomo:null };
    const caso = DATA.sottocasi[def.sottocasi][state.sottocaso];
    if(caso.redirect) return { azioni:[], sintomo:null, redirect: caso.redirect };
    return { azioni: filtra(caso.azioni), sintomo:null, prioritaParametri: caso.priorita_parametri || null,
             tecnicaGuida: caso.tecnica_guida || null, spiegazione: caso.spiegazione || null };
  }
  const faseObj = DATA.fasi_curva.find(f=>f.fase===state.fase);
  if(!faseObj) return { azioni:[], sintomo:def.sintomo };
  const probObj = faseObj.problemi.find(p=>p.sintomo===def.sintomo);
  if(!probObj) return { azioni:[], sintomo: def.sintomo, prioritaParametri: null };
  let elenco = probObj.azioni;
  const extra = probObj.azioni_extra_velocita && probObj.azioni_extra_velocita[state.velocita_curva];
  if(extra) elenco = elenco.concat(extra);
  return { azioni: filtra(elenco), sintomo: def.sintomo, prioritaParametri: probObj.priorita_parametri || null };
}

function getMeccanicoSubPriority(parametro){
  // dentro al bilanciamento meccanico, sospensione (molle/corsa/bump stop) e ARB sono le leve
  // di base (steady-state), i cambiamenti più percepibili; gli ammortizzatori (bump/rebound)
  // agiscono più sul transitorio e sono notoriamente più difficili da sentire: a parità di
  // punteggio, vanno mostrati dopo. Il rake resta neutro, non è oggetto di questa richiesta.
  if(/^(arb|molle|bump_stop)/.test(parametro)) return -0.05; // bump_stop copre durezza e range
  if(/^(bump_lento|bump_veloce|rebound)/.test(parametro)) return 0.05;
  return 0;
}

function getLayoutRule(azione, sintomo){
  // regole specifiche per layout motore (dati: auto.layout_motore.<layout>.priorita_azioni):
  // fissano la quantità consigliata di un parametro e, se indicata, la posizione in elenco
  // Una regola può essere legata a fase/sintomo/velocità (`quando`) oppure alla sola direzione dell'azione (`direzione`):
  // quest'ultima vale in qualsiasi problema, anche nei sottocasi, dove non ci sono fase né sintomo.
  const autoInfo = getAutoInfo(state.auto);
  if(!autoInfo) return null;
  const layoutData = DATA.auto.layout_motore[autoInfo.layout];
  if(!layoutData || !layoutData.priorita_azioni) return null;
  return layoutData.priorita_azioni.find(r =>
    r.parametro===azione.parametro &&
    (r.direzione ? r.direzione===azione.direzione
                 : !!sintomo && r.quando.some(q => q.fase===state.fase && q.sintomo===sintomo && (!q.velocita || q.velocita===state.velocita_curva)))
  ) || null;
}

function getScalaVelocita(sintomo){
  if(!sintomo || !state.velocita_curva) return null;
  const perSintomo = DATA.meta.priorita_velocita_curva && DATA.meta.priorita_velocita_curva[sintomo];
  const perFase = perSintomo && perSintomo[state.fase];
  return (perFase && perFase[state.velocita_curva]) || null;
}

function getVelocitaOverride(azione, sintomo){
  const livelli = getScalaVelocita(sintomo);
  if(!livelli) return null;
  for(const g of livelli){
    const m = g.parametri.find(p=>p.parametro===azione.parametro && p.percentuale);
    if(m) return m.percentuale;
  }
  return null;
}

function computeAdjusted(azione, sintomo){
  const pista = state.pista ? DATA.piste.find(p=>p.nome===state.pista) : null;
  const autoInfo = getAutoInfo(state.auto);
  const layoutRule = getLayoutRule(azione, sintomo);
  const velocitaOverride = getVelocitaOverride(azione, sintomo);
  let livelloBase = layoutRule ? layoutRule.percentuale : (velocitaOverride || azione.percentuale_regolazione);
  // dati: quantita_range.base_media: con range abbastanza ampio (>= 8 click) il livello base 'lieve' parte da 'media'
  const bm = DATA.quantita_range && DATA.quantita_range.base_media;
  if(bm && !layoutRule && livelloBase === 'lieve' && bm.parametri.includes(azione.parametro)){
    const r = rangeClickParametro(azione.parametro);
    if(r != null && r >= bm.range_minimo_click) livelloBase = 'media';
  }
  let score = azione.priorita;
  if(azione.regime==='meccanico'){ score += getMeccanicoSubPriority(azione.parametro); }
  let levelShift = 0;
  const notes = [];

  if(state.velocita_curva){
    // la velocità della curva, quando indicata, è più specifica del profilo aerodinamico generale
    // della pista: sostituisce quel calcolo invece di sommarsi, per non generare messaggi contraddittori
    if(state.velocita_curva==='alta' && azione.regime==='aero'){
      score -= 0.4;   // il messaggio "curva veloce" non sta più sulle singole azioni: compare in cima, vicino alla Priorità 1
    }
    if(state.velocita_curva==='bassa'){
      if(azione.regime==='meccanico'){ score -= 0.3; }
      if(azione.regime==='aero'){ score += 0.5; notes.push({text:'curva lenta: leva aerodinamica secondaria qui', tipo:'pista-secondaria'}); }
    }
  } else if(pista){
    if(azione.regime==='aero'){
      if(getProfiloAero(pista)==='alto'){ score -= 0.4; notes.push({text:'pista ad alto carico aerodinamico: leva prioritaria qui', tipo:'pista'}); }
      if(getProfiloAero(pista)==='basso'){ score += 0.6; notes.push({text:'carico aerodinamico basso: leva secondaria su questa pista', tipo:'pista-secondaria'}); }
    }
    if(azione.regime==='meccanico'){
      if(getProfiloAero(pista)==='basso'){ score -= 0.2; }
    }
  }
  if(pista && azione.regime==='meccanico' && superficieEffettiva(pista)==='cordoli_aggressivi' && /bump/.test(azione.parametro)){
    score -= 0.4; notes.push({text:'pista con cordoli aggressivi: sospensione prioritaria', tipo:'pista'});
  }
  if(pista && azione.regime==='meccanico' && /arb/.test(azione.parametro)){
    // la nota compare solo se dice la stessa cosa del consiglio (morbide con "riduci", rigide con "aumenta")
    if(superficieEffettiva(pista)==='cordoli_aggressivi'){
      score -= 0.3;
      if(azione.direzione==='riduci') notes.push({text:'pista con cordoli aggressivi: barre più morbide aiutano la compliance', tipo:'pista'});
    } else if(superficieEffettiva(pista)==='liscia'){
      score -= 0.2;
      if(azione.direzione==='aumenta') notes.push({text:'pista liscia: barre più rigide aiutano la stabilità', tipo:'pista'});
    }
  }
  if(pista && /ride_height/.test(azione.parametro)){
    if(superficieEffettiva(pista)==='cordoli_aggressivi' && azione.direzione==='aumenta'){
      notes.push({text:'pista sconnessa: ride height aumentata', tipo:'pista', sostituibile:true});   // sparisce se compare la nota personalizzata (noteValoriPista)
    } else if(superficieEffettiva(pista)==='liscia' && azione.direzione==='riduci'){
      notes.push({text:'pista piatta: ride height bassa', tipo:'pista'});
    }
  }

  if(autoInfo && sintomo && (sintomo==='sottosterzo' || sintomo==='sovrasterzo')){
    if(isNaturalTendency(state.fase, sintomo, autoInfo.layout)){
      // se c'è una regola specifica per il layout, la quantità è già quella giusta per quel layout
      if(!layoutRule && !velocitaOverride && !azione.quantita_fissa){ levelShift -= 1; }
    }
  }

  const prefStile = PREFERENZE.find(p=>p.id===state.preferenza);
  if(STILE_SPOSTA_QUANTITA && prefStile && prefStile.verso !== 0 && sintomo && (sintomo==='sottosterzo' || sintomo==='sovrasterzo')){
    // sicuro/prudente = auto stabile (più sottosterzo), grintoso/aggressivo = auto che ruota (più sovrasterzo); le posizioni estreme spostano di 2 livelli, le intermedie di 1
    const vuoleSovrasterzo = prefStile.verso > 0, n = Math.abs(prefStile.verso);
    if(sintomo==='sottosterzo'){
      if(vuoleSovrasterzo){ levelShift += n; notes.push({text:'spinge verso la tua preferenza di guida', tipo:'preferenza'}); }
      else { levelShift -= n; notes.push({text:'in linea con la tua preferenza di guida', tipo:'preferenza'}); }
    } else {
      if(vuoleSovrasterzo){ levelShift -= n; notes.push({text:'in linea con la tua preferenza di guida', tipo:'preferenza'}); }
      else { levelShift += n; notes.push({text:'spinge verso la tua preferenza di guida', tipo:'preferenza'}); }
    }
  }

  const baseIdx = LIVELLI.indexOf(livelloBase);
  const rawIdx = baseIdx + levelShift;
  const newIdx = Math.min(2, Math.max(0, rawIdx));
  const facoltativa = rawIdx < 0;

  return {
    score,
    percentuale: LIVELLI[newIdx],
    percentualeOriginale: LIVELLI[baseIdx],
    cambiata: newIdx !== baseIdx,
    facoltativa,
    notes,
    layoutRule
  };
}

function getAvvertenze(sintomo){
  const autoInfo = getAutoInfo(state.auto);
  const result = { evita:{}, verificaPrima:[], enfatizza:{}, facoltativa:{} };
  if(!autoInfo || !autoInfo.nome) return result;
  const entry = DATA.auto.note_specifiche.find(a=>a.auto===autoInfo.nome);
  if(!entry || !entry.avvertenze) return result;
  entry.avvertenze.forEach(av=>{
    const match = av.quando.some(q => {
      if(q.problema && q.problema !== state.problema) return false;
      if(q.fase && q.fase !== state.fase) return false;
      if(q.sintomo && q.sintomo !== sintomo) return false;
      if(q.velocita && q.velocita !== state.velocita_curva) return false;
      return !!(q.problema || q.fase || q.sintomo || q.velocita);
    });
    if(!match) return;
    if(av.tipo==='evita'){
      av.parametri.forEach(p=> result.evita[p] = av.testo);
    } else if(av.tipo==='verifica_prima'){
      result.verificaPrima.push(av.testo);
    } else if(av.tipo==='enfatizza'){
      av.parametri.forEach(p=> result.enfatizza[p] = av.testo);
    } else if(av.tipo==='facoltativa'){
      av.parametri.forEach(p=> result.facoltativa[p] = { percentuale: av.percentuale, testo: av.testo });
    }
  });
  return result;
}

let TIER_INFO = null;

function iconaPriorita(livello){
  return '<span class="prio prio-'+livello+'" role="img" aria-label="Priorità '+livello+'" title="Priorità '+livello+'">' +
         '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 2.5 23 21.5H1Z M11 9h2v6h-2Z M11 16.5h2v2h-2Z"/></svg></span>';
}

// Pista a basso/alto carico (dati: regola_aero_pista): l'azione sull'ala che aggiunge carico scende di livello sulle piste
// a basso carico, quella che ne toglie scende sulle piste ad alto carico. Un'azione già in priorità 4 resta lì.
function applicaRegolaAeroPista(a){
  const r = DATA.regola_aero_pista;
  const pista = state.pista ? DATA.piste.find(p=>p.nome===state.pista) : null;
  if(!r || !pista || !pista.aero_livello || !r.parametri.includes(a.parametro)) return;
  const n = pista.aero_livello;
  let nota = null;
  if(a.direzione==='aumenta' && n <= r.livello_basso_max) nota = r.nota_basso;
  else if(a.direzione==='riduci' && n >= r.livello_alto_min) nota = r.nota_alto;
  if(!nota) return;
  a.livello = Math.min(4, a.livello + r.spostamento);
  a.notes.push({ text:nota, tipo:'pista' });
}

// Toe (dati: regola_toe_velocita_punta): solo sulle piste elencate (Monza) il toe-out anteriore scende di un livello, perché
// fa strisciare le gomme e costa velocità di punta. Un'azione già in priorità 4 resta lì.
function applicaRegolaToePista(a){
  const r = DATA.regola_toe_velocita_punta;
  if(!r || !r.piste.includes(state.pista) || a.livello >= 4) return;
  if(!r.azioni.some(x => x.parametro === a.parametro && x.direzione === a.direzione)) return;
  a.livello = Math.min(4, a.livello + r.spostamento);
  a.notes.push({ text:r.nota, tipo:'pista' });
}

// Pista a basso carico (dati: regola_bumpstop_range_post_aero): con l'ala scarica il bumpstop range posteriore serve alla
// stabilità. Sovrasterzo: l'azione che lo aumenta sale di una priorità (minimo 1). Sottosterzo: l'azione che lo riduce non
// può stare sopra la priorità 2. Solo per i layout abilitati nei dati; senza auto scelta non si applica. Cambia solo la priorità.
function applicaRegolaBumpstopAero(a, sintomo){
  const r = DATA.regola_bumpstop_range_post_aero;
  const pista = state.pista ? DATA.piste.find(p=>p.nome===state.pista) : null;
  if(!r || !pista || !pista.aero_livello || pista.aero_livello > r.livello_pista_max) return;
  if(a.parametro !== r.parametro || !r.fasi.includes(state.fase)) return;
  const autoInfo = getAutoInfo(state.auto);
  if(!autoInfo || !r.layout[autoInfo.layout]) return;
  const regola = r[sintomo];
  if(!regola || a.direzione !== regola.direzione) return;
  if(regola.spostamento) a.livello = Math.max(1, a.livello - regola.spostamento);
  if(regola.livello_minimo) a.livello = Math.max(a.livello, regola.livello_minimo);
  a.notes.push({ text:regola.nota, tipo:'pista' });
}

// Quantità fissa in unità reali, uguale per tutte le auto (dati: quantita_fisse; oggi solo ride_height_post: 2/4/6 mm per
// lieve/media/decisa, il livello lo sceglie il motore come per qualsiasi azione). Ha la precedenza sulla quantità in click.
function quantitaFissa(a){
  const q = DATA.quantita_fisse && DATA.quantita_fisse[a.parametro];
  if(!q || a.senza_percentuale || q[a.percentuale] == null) return null;
  const sg = a.direzione === 'aumenta' ? 1 : (a.direzione === 'riduci' ? -1 : 0);
  const segno = sg > 0 ? '+' : (sg < 0 ? '−' : '');
  const fmt = lv => segno + q[lv] + (q.unita === '%' ? '%' : ' ' + q.unita);
  // per le auto con range compilato, se l'unità coincide con quella del parametro, sotto compaiono anche i click (arrotondati)
  const auto = getValoriAuto();
  const pv = auto && auto.parametri[a.parametro];
  let click = null, mov = null;
  if(pv && pv.compilato && !pv.incongruenza && pv.passo && pv.unita === q.unita){
    const n = Math.max(1, Math.round(q[a.percentuale] / pv.passo + 1e-9));
    click = segno + n + ' click';
    mov = movimento(pv, a.parametro, sg, n);
  }
  return {
    click, mov,
    testo: fmt(a.percentuale),
    vecchio: (a.cambiata && q[a.percentualeOriginale] != null && q[a.percentualeOriginale] !== q[a.percentuale]) ? fmt(a.percentualeOriginale) : null
  };
}

// Parametri senza suffisso asse (molle, ride_height, camber, bump_stop, bump_stop_range, bump_veloce, brake_duct...): i dati dicono
// "sull'asse coinvolto". Per le auto con range compilato si danno due righe, anteriore e posteriore, così l'utente vede quanto
// cambiare sull'asse che gli interessa. Definita dopo quantitaReale.
function quantitaAssi(a){
  if(/_(ant|post)$/.test(a.parametro) || !getValoriAuto()) return null;
  const res = [];
  [['ant','Anteriore'], ['post','Posteriore']].forEach(([ax, label])=>{
    const q = quantitaReale(Object.assign({}, a, { parametro: a.parametro + '_' + ax }));
    if(q) res.push(Object.assign({ label }, q));
  });
  return res.length === 2 ? res : null;
}

// Ampiezza del range in click di un parametro sull'auto scelta (solo auto compilate); per i parametri senza suffisso asse
// il più ampio dei due assi. null se non nota.
function rangeClickParametro(par){
  const auto = getValoriAuto();
  if(!auto) return null;
  const get = n => {
    const p = auto.parametri[n];
    return p && p.compilato && !p.non_disponibile && p.indice_max != null ? p.indice_max - p.indice_min : null;
  };
  const diretto = get(par);
  if(diretto != null) return diretto;
  const assi = [get(par + '_ant'), get(par + '_post')].filter(x => x != null);
  return assi.length ? Math.max(...assi) : null;
}

// Quantità reale per le auto con range compilato in data/acc-auto-valori.json (compilata:true): al posto di lieve/media/decisa si
// mostrano i click e, sotto in piccolo, di quanto cambia il valore (con segno: + più alto, − più basso). Il livello calcolato dal
// motore diventa una percentuale del range del parametro (dati: quantita_range, oggi 10%/20%/28%), arrotondata al click intero più
// vicino (da .5 in su per eccesso), con minimo `click_minimo` del parametro (default 1; precarico 2 = 20 Nm). Parametri senza
// suffisso asse, non compilati o con incongruenza segnalata restano con la parola (lieve/media/decisa).
let VALORI_AUTO = null;
let CURVE_PISTE = null;   // data/acc-curve-piste.json (facoltativo)
function getValoriAuto(){
  if(!VALORI_AUTO) return null;
  const info = getAutoInfo(state.auto);
  if(!info || !info.nome) return null;
  const id = Object.keys(VALORI_AUTO.auto).find(k => VALORI_AUTO.auto[k].compilata && VALORI_AUTO.auto[k].auto_app === info.nome);
  return id ? VALORI_AUTO.auto[id] : null;
}
function numIt(x){
  const r = Math.abs(x) < 10 ? Math.round(x*100)/100 : Math.round(x);
  return r.toLocaleString('it-IT', { maximumFractionDigits:2 });
}
function quantitaReale(a){
  const scala = DATA.quantita_range;
  if(a.senza_percentuale || !scala || !scala[a.percentuale]) return null;
  const auto = getValoriAuto();
  const p = auto && auto.parametri[a.parametro];
  if(!p || !p.compilato || p.non_disponibile || p.incongruenza || p.indice_max == null || !p.passo) return null;
  const range = p.range_utile ? p.range_utile.click : p.indice_max - p.indice_min;   // range_utile: uso reale (toe), le percentuali valgono su quello
  let fisso = scala.click_fissi && scala.click_fissi[a.parametro];
  if(fisso && typeof fisso === 'object') fisso = fisso[a.direzione] || 0;   // { riduci: 1 }: il numero fisso vale solo per quella direzione (ala posteriore)
  // click_minimo_sintomo (dati): con range ampio, il sintomo indicato e il valore impostato dall'utente in una certa zona del range,
  // il parametro si muove di almeno N click (es. barre in sottosterzo: posteriore nel primo 15%, anteriore oltre il 50%)
  const cm = scala.click_minimo_sintomo;
  const defP = PROBLEMI.find(x => x.id === state.problema);
  let minSintomo = 0;
  if(cm && defP && defP.sintomo === cm.sintomo && range > cm.range_minimo_click && cm.parametri[a.parametro]){
    const cur = setupAttuale(a.parametro);
    if(cur !== null){
      const pos = (cur - p.indice_min) / (range + 1);          // posizione nel range (le posizioni sono range+1)
      const z = cm.parametri[a.parametro];
      if((z.posizione_max != null && pos < z.posizione_max) || (z.posizione_min != null && pos >= z.posizione_min)) minSintomo = cm.click;
    }
  }
  const clickDi = lv => fisso || Math.max(p.click_minimo || 1, minSintomo, Math.round(scala[lv] * range + 1e-9));
  const click = clickDi(a.percentuale);
  // segno sul valore fisico: 'aumenta' = valore più alto, tranne il camber (aumenta = più negativo)
  let segno = a.direzione === 'aumenta' ? 1 : (a.direzione === 'riduci' ? -1 : 0);
  if(/^camber/.test(a.parametro)) segno = -segno;
  let valore = null;
  if(p.unita && segno){
    valore = (segno > 0 ? '+' : '−') + numIt(click * p.passo) + (p.unita === '%' ? '%' : (p.unita === 'gradi' ? '°' : ' ' + p.unita));
  }
  // stesso segno per click e valore (+ = valore più alto, − = più basso; camber: aumenta = più negativo = −)
  const mov = movimento(p, a.parametro, segno, click);
  return { click, mov, clickOriginale: clickDi(a.percentualeOriginale), segno: segno > 0 ? '+' : (segno < 0 ? '−' : ''), valore };
}

