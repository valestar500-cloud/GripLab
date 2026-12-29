// GripLab · costruzione dei consigli (renderResults), gomme e banner
// (parte della logica, divisa dall'ex script.js: i file in js/ si caricano in ordine da index.html e condividono lo stesso ambito globale)

// Note sotto un'azione: una per riga, in elenco puntato (con una sola nota niente puntino)
function htmlElencoNote(cls, note){
  return '<ul class="'+cls+(note.length===1?' solo':'')+'">' + note.map(t=>'<li>'+escapeHtml(t)+'</li>').join('') + '</ul>';
}

// Quantità e movimenti (dal valore impostato dall'utente) di un'azione: fisso, click reali o per asse
function movimentiAzione(a){
  const fisso = a.senza_percentuale ? null : quantitaFissa(a);
  const reale = (a.senza_percentuale || fisso) ? null : quantitaReale(a);
  const assi = (a.senza_percentuale || fisso || reale) ? null : quantitaAssi(a);
  const movs = fisso ? [['', fisso.mov]] : (reale ? [['', reale.mov]] : (assi ? assi.map(q => [q.label + ': ', q.mov]) : []));
  return { fisso, reale, assi, movs };
}

// Ala posteriore consigliata per la pista (riquadro in cima ai consigli): il livello della pista (barrette 1-5, 0-5 per le GT4,
// con il minimo dell'auto se ne ha uno) diventa un valore del range dell'ala di quell'auto, arrotondato per eccesso:
// livello 4 su 5 con ala 0-10 = 8. Solo per le auto con il range compilato; per le altre resta il livello.
function htmlAlaConsigliata(){
  const pista = state.pista ? DATA.piste.find(p => p.nome === state.pista) : null;
  const livello = livelloAeroMostrato(pista);
  if(livello == null) return '';
  const boost = state.categoria === 'GT4' ? null : getBoostAero(pista);
  const livEff = boost ? boost.fino : Math.max(0, Math.min(5, Math.round(livello)));
  const autoV = getValoriAuto();
  const q = autoV && autoV.parametri.ala_post;
  const info = getAutoInfo(state.auto);
  let valore = '', nota = '';
  if(q && q.compilato && !q.non_disponibile && q.indice_max != null){
    const span = q.indice_max - q.indice_min;
    let idx = q.indice_min + Math.ceil(livEff / 5 * span - 1e-9);
    if(q.limite_pratico_min != null) idx = Math.max(idx, q.limite_pratico_min);
    idx = Math.min(q.indice_max, idx);
    // stile Sicuro (dati: limiti_stile.ala_consigliata_sicuro): qualche click di ala in più rispetto al livello della pista (circa il 10% del range)
    const cfgAla = DATA.limiti_stile && DATA.limiti_stile.ala_consigliata_sicuro;
    if(cfgAla && state.preferenza === 'sicuro' && limitiStileAttivi()){
      const piu = Math.min(q.indice_max, idx + Math.max(cfgAla.click_minimi, Math.round(cfgAla.quota_range * span))) - idx;
      if(piu > 0){ idx += piu; nota = cfgAla.nota.replace('{n}', piu); }
    }
    valore = '<div class="ala-valore"><b>' + escapeHtml(testoValore(q, idx)) + '</b><span>/ ' + escapeHtml(testoValore(q, q.indice_max)) + '</span></div>';
  } else if(info && info.nome){
    nota = 'Livello ' + livEff + ' su 5: il range dell\'ala di questa auto non è ancora disponibile, quindi niente valore in click.';
  } else {
    nota = 'Livello ' + livEff + ' su 5: scegli l\'auto per vederlo sul range della sua ala.';
  }
  if(boost && boost.nota) nota = (nota ? nota + ' ' : '') + boost.nota;
  return '<div class="ala-consigliata">'
    + '<div class="ala-testa"><span class="ala-titolo">Ala posteriore consigliata · ' + escapeHtml(pista.nome) + '</span>' + htmlBarreAero(livello, boost) + '</div>'
    + valore
    + (nota ? '<p class="ala-nota">' + escapeHtml(nota) + '</p>' : '') + '</div>';
}

function renderResults(){
  const empty = document.getElementById('results-empty');
  const content = document.getElementById('results-content');
  const pannelloSetup = document.getElementById('setup-panel');
  if(pannelloSetup) pannelloSetup.style.display = 'none';
  if(!state.problema){
    empty.style.display='block'; content.style.display='none';
    empty.textContent = 'Scegli almeno il problema da risolvere, poi premi "Mostra i consigli".';
    return;
  }
  if(!showResults){
    empty.style.display='block'; content.style.display='none';
    empty.textContent = 'Premi "Mostra i consigli" qui sotto per vedere i risultati.';
    return;
  }
  if(state.problema==='temperatura_gomme'){
    if(state.gommeModalita==='avanzate') renderResultsGommeAvanzate(empty, content);
    else renderResultsGomme(empty, content);
    return;
  }
  const defCorrenteEarly = PROBLEMI.find(p=>p.id===state.problema);
  if(defCorrenteEarly && defCorrenteEarly.sottocasi && !state.sottocaso){
    empty.style.display='block'; content.style.display='none';
    empty.textContent = 'Rispondi alla domanda qui sopra, poi premi "Mostra i consigli".';
    return;
  }
  if(defCorrenteEarly && defCorrenteEarly.needsFase && !state.fase){
    empty.style.display='block'; content.style.display='none';
    empty.textContent = 'Scegli la fase della curva qui sopra, poi premi "Mostra i consigli".';
    return;
  }
  const { azioni: azioniTutte, sintomo, prioritaParametri: prioritaFase, redirect, tecnicaGuida, spiegazione } = getBaseAzioni();
  // azioni che per questa auto e questa pista non si consigliano mai (dati: azioni_nascoste_pista), con la nota che spiega perché
  const notePerAuto = [];
  const nascostiLivello = [];
  const autoNascoste = (()=>{
    const ai = getAutoInfo(state.auto), pi = state.pista ? DATA.piste.find(p=>p.nome===state.pista) : null;
    const e = ai && ai.nome ? DATA.auto.note_specifiche.find(x=>x.auto===ai.nome) : null;
    return e && e.azioni_nascoste_pista && pi ? e.azioni_nascoste_pista.filter(r => (pi.aero_livello || 0) >= (r.aero_livello_min || 0)) : [];
  })();
  const azioni = azioniTutte.filter(a=>{
    const r = autoNascoste.find(x => x.parametro === a.parametro && (!x.direzione || x.direzione === a.direzione));
    if(r && !notePerAuto.includes(r.nota)) notePerAuto.push(r.nota);
    if(r) return false;
    // livello di pilota: nei consigli di sotto e sovrasterzo in curva i parametri di dettaglio compaiono solo dal livello giusto
    if((sintomo === 'sottosterzo' || sintomo === 'sovrasterzo') && livelloMinimoParametro(a.parametro) > indiceLivelloPilota() + 1){ nascostiLivello.push(a); return false; }
    return true;
  });
  if(redirect){
    empty.style.display='none'; content.style.display='block';
    let html = '<div class="principio">' + escapeHtml(redirect.testo) + '</div>';
    html += '<button type="button" class="cta redirect-btn" id="redirect-btn">' + escapeHtml(redirect.pulsante) + '</button>';
    content.innerHTML = '<div class="blocco">' + html + '</div>';
    document.getElementById('redirect-btn').addEventListener('click', ()=>{
      state.problema = redirect.problema; state.fase = redirect.fase; state.sottocaso = null;
      saveState();
      render();
      showResults = true;
      renderResults();
      syncResultsGlow();
    });
    return;
  }
  // la scala legata a curva lenta/veloce (se il sintomo la definisce per la velocità scelta)
  // ha precedenza su quella di fase, perché è un contesto più specifico
  const prioritaVelocita = getScalaVelocita(sintomo);
  const prioritaParametri = prioritaVelocita || prioritaFase;
  if(!azioni.length){
    empty.style.display='block'; content.style.display='none';
    empty.textContent = 'Nessun dato disponibile per questa combinazione. Prova un\'altra fase.';
    return;
  }
  empty.style.display='none'; content.style.display='block';

  const { evita, verificaPrima, enfatizza, facoltativa: facoltativeAuto } = getAvvertenze(sintomo);
  verificaPrima.push(...notePerAuto);

  const computed = azioni.map(a=>{
    const adj = computeAdjusted(a, sintomo);
    if(adj.layoutRule && adj.layoutRule.posizione){
      // regola per layout con posizione: passa davanti a qualsiasi altro segnale di contesto
      adj.score = -100 + adj.layoutRule.posizione;
    }
    if(a.facoltativa_default){
      adj.facoltativa = true;
      adj.facoltativaEccezione = true; // non farla sovrascrivere dal livello di priorità
      if(a.facoltativa_nota) adj.notes.push({ text: a.facoltativa_nota, tipo:'nota' });
    }
    if(a.nota_informativa){
      // nota grigia puramente informativa, non rende l'azione facoltativa
      adj.notes.push({ text: a.nota_informativa, tipo:'nota' });
    }
    const eccezione = facoltativeAuto[a.parametro];
    if(eccezione){
      // eccezione specifica per questa auto: ultimo consiglio del gruppo, mostrato come facoltativo
      adj.score = 100;
      adj.percentuale = eccezione.percentuale;
      adj.percentualeOriginale = eccezione.percentuale;
      adj.cambiata = false;
      adj.facoltativa = true;
      adj.facoltativaEccezione = true;
      if(eccezione.testo) adj.notes.push({ text: eccezione.testo, tipo:'auto' });
    }
    const sconsigliata = Object.prototype.hasOwnProperty.call(evita, a.parametro);
    if(sconsigliata) adj.score += 10;
    if(Object.prototype.hasOwnProperty.call(enfatizza, a.parametro)){
      adj.score -= 0.5;
      adj.notes.push({ text: enfatizza[a.parametro], tipo:'auto' });
    }
    return Object.assign({}, a, adj, { sconsigliata, avvertenzaTesto: sconsigliata ? evita[a.parametro] : null });
  });
  computed.sort((a,b)=> a.score - b.score);

  // Problemi con una scala di priorità propria (dati: priorita_parametri): il livello 1-4 decide il
  // gruppo, indipendentemente da auto, pista e categoria del parametro; dentro al livello vale l'ordine
  // della lista. Sconsigliate e eccezioni per singola auto restano in fondo al loro gruppo.
  const modoPriorita = !!(prioritaParametri && prioritaParametri.length);
  if(modoPriorita){
    const posizioni = {};
    let n = 0;
    prioritaParametri.forEach(g=> g.parametri.forEach(par=>{
      // la scala di fase (generale) usa stringhe semplici, quella di velocità usa oggetti
      // {parametro, percentuale}: qui si leggono entrambi i formati
      const nome = typeof par === 'string' ? par : par.parametro;
      posizioni[nome] = { livello:g.livello, ordine:n++, percentuale: typeof par === 'string' ? null : par.percentuale };
    }));
    computed.forEach(a=>{
      const m = posizioni[a.parametro];
      a.livello = m ? m.livello : 4;
      a.ordineLista = m ? m.ordine : 1000;
      applicaRegolaAeroPista(a);
      applicaRegolaBumpstopAero(a, sintomo);
      applicaRegolaToePista(a);
      // un parametro ad alta priorità non va presentato come "facoltativo" solo per il carattere
      // naturale del layout (resta ridotta la quantità); l'eccezione per singola auto resta
      if(a.livello <= 3 && !a.facoltativaEccezione) a.facoltativa = false;
    });
    computed.sort((x,y)=>{
      const fx = x.score >= 10 ? 1 : 0, fy = y.score >= 10 ? 1 : 0;
      if(fx !== fy) return fx - fy;
      if(x.ordineLista !== y.ordineLista) return x.ordineLista - y.ordineLista;
      return x.score - y.score;
    });
  }

  const tiers = {1:[],2:[],3:[],4:[]};
  const sigContesto = [state.problema, state.fase, state.velocita_curva, state.sottocaso, state.pista, state.auto, state.preferenza, state.livello].join('|');
  if(sigContesto !== seguitiSig){ seguiti.clear(); seguitiSig = sigContesto; facoltativiAperto = false; limiteAperto = false; avvisiEvidenziati = false; }
  computed.forEach(a=>{ if(!seguiti.has(chiaveAzione(a))) tiers[modoPriorita ? a.livello : a.priorita].push(a); });
  const tuttiSeguiti = seguiti.size > 0 && !tiers[1].length && !tiers[2].length && !tiers[3].length && !tiers[4].length;

  // stessa logica di precedenza usata nel punteggio: la velocità della curva,
  // se indicata, decide l'ordine; altrimenti il profilo aerodinamico della pista
  let netAero = 0;
  const pistaObj = state.pista ? DATA.piste.find(p=>p.nome===state.pista) : null;
  if(state.velocita_curva==='alta') netAero = 1;
  else if(state.velocita_curva==='bassa') netAero = -1;
  else if(state.velocita_curva==='media') netAero = 0;   // la media non sposta l'ordine dei gruppi
  else if(pistaObj){
    if(getProfiloAero(pistaObj)==='alto') netAero = 1;
    else if(getProfiloAero(pistaObj)==='basso') netAero = -1;
  }
  const ordineTier = (netAero > 0 && !modoPriorita) ? [2,1,3,4] : [1,2,3,4];

  let html = '';

  const chips = [];
  if(state.gommeTipo === 'wet') chips.push('<span class="chip">Bagnato</span>');
  if(state.velocita_curva){ chips.push('<span class="chip">'+escapeHtml('Curva ' + (v => (v.label + ' (' + v.sub + ')').toLowerCase())(VELOCITA_CURVA.find(v => v.id === state.velocita_curva)))+'</span>'); }
  if(state.pista) chips.push('<span class="chip">'+escapeHtml(state.pista)+'</span>');
  const autoInfo = getAutoInfo(state.auto);
  if(autoInfo) chips.push('<span class="chip">'+escapeHtml(autoInfo.nome || ('Motore ' + autoInfo.layout))+'</span>');
  if(nascostiLivello.length) chips.push('<span class="chip">Livello: ' + escapeHtml((LIVELLI_PILOTA[indiceLivelloPilota()] || {label:''}).label.toLowerCase()) + '</span>');
  if(limitiStileAttivi()) chips.push('<span class="chip">Preferenza: '+escapeHtml((PREFERENZE.find(p=>p.id===state.preferenza) || {label:state.preferenza}).label.toLowerCase())+'</span>');
  if(sintomo==='sottosterzo' || sintomo==='sovrasterzo'){
    chips.push('<span class="chip sym-'+sintomo+'">'+sintomo+'</span>');
  }
  if(chips.length){
    html += '<div class="context-chips">' + chips.join('') + '</div>';
  }
  html += htmlAlaConsigliata();

  // nota generale sulla categoria (dati: auto.note_categoria, oggi le GT4)
  const notaCat = DATA.auto.note_categoria && DATA.auto.note_categoria[state.categoria];
  if(notaCat){
    html += '<div class="principio avviso-auto"><b>' + escapeHtml(notaCat.titolo) + ':</b><ul class="avviso-auto-lista">' + notaCat.punti.map(t => '<li>' + escapeHtml(t) + '</li>').join('') + '</ul></div>';
  }

  // un solo riquadro "Per questa auto": con più note diventa un elenco
  if(verificaPrima.length){
    html += '<div class="principio avviso-auto"><b>Per questa auto:</b> ' + (verificaPrima.length === 1
      ? escapeHtml(verificaPrima[0])
      : '<ul class="avviso-auto-lista">' + verificaPrima.map(t => '<li>' + escapeHtml(t) + '</li>').join('') + '</ul>') + '</div>';
  }

  // avviso «controlla le pressioni» (dati: meta.avviso_pressioni): solo per i problemi elencati (sotto e sovrasterzo in curva)
  const avvP = DATA.meta.avviso_pressioni;
  if(avvP && avvP.problemi.includes(state.problema)){
    const cond = DATA.condizioni && DATA.condizioni[state.gommeTipo === 'wet' ? 'wet' : 'slick'];
    html += '<div class="principio avviso-auto"><b>' + escapeHtml(avvP.titolo) + ':</b> '
      + escapeHtml(avvP.testo.replace('{pressione}', cond && cond.pressione ? cond.pressione : 'di riferimento')) + '</div>';
  }

  const curvaSc = curvaScelta();
  if(curvaSc && curvaSc.tecnica_guida && curvaSc.tecnica_guida.length){
    html += '<div class="tecnica-guida"><h3 class="tecnica-guida-title">Tecnica di guida · ' + escapeHtml(curvaSc.nome) + '</h3><ul>';
    curvaSc.tecnica_guida.forEach(t=> html += '<li>'+escapeHtml(t)+'</li>');
    html += '</ul></div>';
  }
  if(tecnicaGuida && tecnicaGuida.length){
    html += '<div class="tecnica-guida"><h3 class="tecnica-guida-title">Tecnica di guida</h3><ul>';
    tecnicaGuida.forEach(t=> html += '<li>'+escapeHtml(t)+'</li>');
    html += '</ul></div>';
  }
  if(spiegazione){
    html += '<div class="principio">' + escapeHtml(spiegazione) + '</div>';
  }
  if(nascostiLivello.length){
    const nomi = [...new Set(nascostiLivello.map(a => a.parametro))].length;
    html += '<p class="livello-nota">Con il livello ' + escapeHtml(LIVELLI_PILOTA[indiceLivelloPilota()].label.toLowerCase()) + ' non vedi ' + nascostiLivello.length + (nascostiLivello.length === 1 ? ' consiglio' : ' consigli')
         + ' di dettaglio (' + nomi + (nomi === 1 ? ' parametro' : ' parametri') + '). Alza il livello di pilota per vederli.</p>';
  }
  // contesto, ala consigliata, avvisi per auto e tecnica di guida: un blocco a sé sopra i consigli (come i blocchi dei passi a sinistra)
  if(html) html = '<div class="blocco blocco-info">' + html + '</div>';

  // Bagnato: prima dei consigli per il sintomo, le regolazioni che valgono con qualsiasi problema quando piove
  const wet = state.gommeTipo === 'wet' && DATA.condizioni && DATA.condizioni.wet;
  if(wet && wet.azioni && wet.azioni.length){
    html += '<div class="blocco tier tier-wet"><h3 class="tier-title">' + escapeHtml(wet.titolo_azioni || 'Per il bagnato') + '</h3>';
    if(wet.descrizione_azioni) html += '<p class="tier-desc">' + escapeHtml(wet.descrizione_azioni) + '</p>';
    const nonDisp = getParametriNonDisponibili();
    wet.azioni.filter(w => !nonDisp.has(w.parametro)).forEach(w=>{
      html += '<div class="azione"><div class="azione-main">';
      html += '<div class="azione-testo">' + escapeHtml(w.testo) + '</div>';
      html += '<div class="azione-meta"><span class="tag">' + escapeHtml(w.parametro) + '</span></div>';
      html += '</div></div>';
    });
    // avvisi che valgono solo in certe condizioni (es. molto bagnato): note, non azioni con quantità
    (wet.avvisi || []).filter(w => !nonDisp.has(w.parametro)).forEach(w=>{
      html += '<div class="principio avviso-auto wet-avviso">' + escapeHtml(w.testo) + '</div>';
    });
    html += '</div>';
  }

  // Consigli inutili qui: il valore impostato dall'utente è già al limite del range nella direzione consigliata
  // (es. sottosterzo con l'ARB anteriore già al minimo). Escono dai gruppi e vanno in "Già al limite" (chiuso).
  const bloccate = [];
  ordineTier.forEach(t=>{
    tiers[t] = tiers[t].filter(a=>{
      const mv = movimentiAzione(a);
      if(mv.movs.length && mv.movs.every(([, m]) => m && m.bloccato)){ bloccate.push({ a, mv }); return false; }
      return true;
    });
  });
  const primoTier = ordineTier.find(t => tiers[t].length);
  // parametri dei consigli di priorità 1 e 2 (visibili): sono le leve alternative che la pillola del 30% suggerisce
  consigliP12 = Array.from(new Set([1, 2].flatMap(t => (tiers[t] || []).filter(a => !a.senza_percentuale).map(a => a.parametro))));
  // la nota generica sull'altezza lascia il posto a quella personalizzata (con i valori dell'utente), che dice la stessa cosa
  ordineTier.forEach(t=> tiers[t].forEach(a=>{
    a.notePista = noteValoriPista(a);
    if(a.notePista.length) a.notes = a.notes.filter(n => !n.sostituibile);
  }));
  ordineTier.forEach(t=>{
    const group = tiers[t];
    if(!group.length) return;

    const noteCount = {};
    group.forEach(a=>{
      const seen = new Set();
      a.notes.forEach(n=>{
        if((n.tipo==='pista' || n.tipo==='pista-secondaria') && !seen.has(n.text)){
          seen.add(n.text);
          if(!noteCount[n.text]) noteCount[n.text] = { tipo:n.tipo, count:0 };
          noteCount[n.text].count++;
        }
      });
    });
    const hoisted = Object.keys(noteCount).filter(text => noteCount[text].count === group.length);

    // priorità 4 (con la scala di priorità): sono i consigli di contorno, stanno in un gruppo "Facoltativi" chiuso così si leggono bene i primi tre livelli;
    // se non c'è altro (nessun consiglio 1-3) il gruppo è aperto
    const inTendina = modoPriorita && t === 4;
    const apertoTendina = facoltativiAperto || t === primoTier;
    if(inTendina){
      html += '<div class="blocco tier tier-facolt'+(apertoTendina?' aperto':'')+'"><button type="button" class="facolt-testa" aria-expanded="'+(apertoTendina?'true':'false')+'">'
            + '<b>Facoltativi/situazionali</b><span class="facolt-n">'+group.length+'</span><svg viewBox="0 0 12 8" width="11" height="8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5 6 6l4.5-4.5"/></svg></button>'
            + '<div class="facolt-corpo"><div class="facolt-corpo-in">';
    } else if(modoPriorita){
      html += '<div class="blocco tier"><h3 class="tier-title">Priorità '+t+'</h3>';
    } else {
      html += '<div class="blocco tier"><h3 class="tier-title">'+TIER_INFO[t].title+'</h3><p class="tier-desc">'+escapeHtml(TIER_INFO[t].desc)+'</p>';
    }
    if(t === primoTier && state.velocita_curva === 'alta'){
      html += '<div class="tier-note">curva veloce: leva aerodinamica prioritaria qui</div>';
    }
    hoisted.forEach(text=>{
      const cls = noteCount[text].tipo==='pista-secondaria' ? 'tier-note-pista' : 'tier-note';
      html += '<div class="'+cls+'">'+escapeHtml(text)+'</div>';
    });
    group.forEach(a=>{
      // quantità reale (se l'auto ha il range compilato) e movimento dal valore attuale dell'utente, se impostato
      const { fisso, reale, assi, movs } = movimentiAzione(a);
      const prefA = a.notes.some(n => n.tipo === 'preferenza');   // la quantità è stata spostata dallo stile di guida
      const noteLimite = [];
      let tuttiBloccati = movs.length > 0;
      movs.forEach(([pre, m])=>{
        if(!m){ tuttiBloccati = false; return; }
        if(m.bloccato){
          noteLimite.push(pre + testoLimite(m));
        } else {
          tuttiBloccati = false;
          if(m.parziale && m.stile) noteLimite.push(pre + testoParzialeStile(m));
          else if(m.parziale) noteLimite.push(pre + 'limitato dal range: ' + m.applicato + ' click invece di ' + m.richiesto + ' (arrivi al ' + (m.pratico != null ? 'minimo consigliato, ' + m.pratico : (m.regola ? 'minimo consigliato, ' + m.a : m.verso)) + ').');
        }
      });
      const notePista = a.notePista;
      const pAuto = getValoriAuto(), pLim = pAuto && pAuto.parametri[a.parametro];
      if(pLim && pLim.limite_pratico_min != null && a.direzione === 'riduci' && !movs.some(([, m]) => m)) noteLimite.push('Su questa auto non scendere sotto ' + pLim.limite_pratico_min + ': sotto è inguidabile.');
      noteLimite.push(...notePista.map(n => n.testo));
      html += '<div class="azione'+((a.facoltativa || tuttiBloccati)?' facoltativa':'')+(a.sconsigliata?' sconsigliata':'')+'" data-chiave="'+escapeHtml(chiaveAzione(a))+'">';
      html += '  <div class="azione-main">';
      const conSimbolo = modoPriorita && a.livello >= 1 && a.livello <= 4;   // la priorità 4 ha lo stesso simbolo in azzurro
      html += '    <div class="azione-testo'+(conSimbolo?' con-prio':'')+'">'+(conSimbolo ? iconaPriorita(a.livello) : '')+escapeHtml(a.testo)+'</div>';
      if(!a.senza_percentuale){
        html += '    <div class="azione-meta">';
        html += '      <span class="tag">'+escapeHtml(a.parametro)+'</span>';
        html += '    </div>';
      }
      if(a.notes.length || noteLimite.length){
        const secondarie = a.notes.filter(n=>n.tipo==='pista-secondaria' && !hoisted.includes(n.text)).map(n=>n.text);
        const altre = a.notes.filter(n=> n.tipo!=='pista-secondaria' && !(n.tipo==='pista' && hoisted.includes(n.text)) ).map(n=>n.text).concat(noteLimite);
        if(secondarie.length){
          html += '    '+htmlElencoNote('azione-note-pista', secondarie);
        }
        if(altre.length){
          html += '    '+htmlElencoNote('azione-note', altre);
        }
      }
      notePista.forEach(n=>{
        html += '    <button type="button" class="nota-btn" data-cambi="'+escapeHtml(n.bottone.cambi)+'">'+escapeHtml(n.bottone.testo)+'</button>';
      });
      if(a.sconsigliata){
        html += '    <div class="azione-warn">⚠ '+escapeHtml(a.avvertenzaTesto)+'</div>';
      }
      html += '  </div>';
      if(!a.senza_percentuale){
        html += '  <div class="azione-perc">';
        if(fisso){
          const m = fisso.mov;
          if(m && m.bloccato){
            html += '<span class="perc-limite">al limite</span>';
          } else {
            if(fisso.vecchio){ html += '<span class="perc-old">'+fisso.vecchio+'</span>'; }
            html += htmlQuantita('perc-'+a.percentuale, fisso.testo, m, prefA && !!fisso.vecchio);
            if(m) html += '<small class="perc-reale">'+escapeHtml(testoDaA(m))+'</small>';
            else if(fisso.click) html += '<small class="perc-reale">'+escapeHtml(fisso.click)+'</small>';
          }
        } else if(assi){
          assi.forEach(q=>{
            html += '<div class="perc-asse"><span class="perc-asse-nome">'+q.label+'</span>';
            if(q.mov && q.mov.bloccato){
              html += '<span class="perc-limite">al limite</span>';
            } else {
              html += htmlQuantita('perc-'+a.percentuale, q.segno+(q.mov ? q.mov.applicato : q.click)+' click', q.mov);
              if(q.mov) html += '<small class="perc-reale">'+escapeHtml(testoDaA(q.mov))+'</small>';
              else if(q.valore) html += '<small class="perc-reale">'+escapeHtml(q.valore)+'</small>';
            }
            html += '</div>';
          });
        } else if(reale){
          const m = reale.mov;
          if(m && m.bloccato){
            html += '<span class="perc-limite">al limite</span>';
          } else {
            if(a.cambiata && reale.clickOriginale !== reale.click){ html += '<span class="perc-old">'+reale.segno+reale.clickOriginale+'</span>'; }
            html += htmlQuantita('perc-'+a.percentuale, reale.segno+(m ? m.applicato : reale.click)+' click', m, prefA && a.cambiata && reale.clickOriginale !== reale.click);
            if(m) html += '<small class="perc-reale">'+escapeHtml(testoDaA(m))+'</small>';
            else if(reale.valore) html += '<small class="perc-reale">'+escapeHtml(reale.valore)+'</small>';
          }
        } else {
          if(a.cambiata){ html += '<span class="perc-old">'+a.percentualeOriginale+'</span>'; }
          html += '<span class="perc-'+a.percentuale+'">'+a.percentuale+'</span>';
        }
        html += '  </div>';
      }
      html += '</div>';
    });
    html += inTendina ? '</div></div></div>' : '</div>';
  });

  if(bloccate.length){
    html += '<div class="blocco tier tier-facolt tier-limite'+(limiteAperto?' aperto':'')+'"><button type="button" class="facolt-testa" aria-expanded="'+(limiteAperto?'true':'false')+'">'
          + '<b>Già al limite</b><span class="facolt-n">'+bloccate.length+'</span><svg viewBox="0 0 12 8" width="11" height="8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5 6 6l4.5-4.5"/></svg></button>'
          + '<div class="facolt-corpo"><div class="facolt-corpo-in"><p class="tier-desc">Consigli che qui non servono: il tuo valore è già al limite nella direzione consigliata.</p>';
    bloccate.forEach(({ a, mv })=>{
      const note = mv.movs.map(([pre, m]) => pre + testoLimite(m));
      html += '<div class="azione facoltativa"><div class="azione-main"><div class="azione-testo">'+escapeHtml(a.testo)+'</div>'
            + '<div class="azione-meta"><span class="tag">'+escapeHtml(a.parametro)+'</span></div>'
            + htmlElencoNote('azione-note', note) + '</div><div class="azione-perc"><span class="perc-limite">al limite</span></div></div>';
    });
    html += '</div></div></div>';
  }

  if(seguiti.size){
    html += '<div class="blocco ripresenta"><span>' + (tuttiSeguiti ? 'Hai applicato tutti i consigli di questa lista.' : 'Hai applicato ' + seguiti.size + (seguiti.size === 1 ? ' consiglio.' : ' consigli.')) + '</span>'
          + '<button type="button" class="ripresenta-btn">Il problema si ripresenta</button></div>';
  }

  html += htmlReport();
  // colore dello stile di guida sulle quantità attuali (solo dove la preferenza agisce: sotto e sovrasterzo in curva, preferenza non neutra)
  const prefC = PREFERENZE.find(p=>p.id===state.preferenza);
  const prefAttiva = !!(prefC && prefC.verso !== 0 && (state.problema === 'sottosterzo_curva' || state.problema === 'sovrasterzo_curva'));
  if(prefAttiva) content.style.setProperty('--pref-c', prefC.colore); else content.style.removeProperty('--pref-c');
  content.innerHTML = html;
  if(altEvidenziate.length) evidenziaAlternative();   // i consigli si ridisegnano mentre la pillola delle alternative è ancora accesa
  preparaAvvisi(content);
  renderPannelloSetup(computed);
}

function renderResultsGomme(empty, content){
  const selezionate = Object.keys(state.gomme).filter(k => state.gomme[k]);
  if(!selezionate.length){
    empty.style.display='block'; content.style.display='none';
    empty.textContent = 'Seleziona almeno una gomma qui sopra (Alta o Bassa) per vedere i consigli.';
    return;
  }
  empty.style.display='none'; content.style.display='block';

  let html = '<div class="principio"><b>Attenzione:</b> ' + escapeHtml(DATA.temperatura_gomme.nota_bilanciamento) + '</div>';

  selezionate.forEach(key=>{
    const direzione = state.gomme[key];
    const azioni = DATA.temperatura_gomme[direzione==='alta' ? 'troppo_alta' : 'troppo_bassa'].azioni;
    html += '<div class="gomma-risultato">';
    html += '  <div class="gomma-risultato-titolo">' + escapeHtml(WHEEL_LABELS_LUNGHI[key]) + ' — <span class="gomma-dir-' + direzione + '">' + (direzione==='alta' ? 'troppo alta' : 'troppo bassa') + '</span></div>';
    html += '  <ul class="gomma-azioni">';
    azioni.forEach(a=>{ html += '<li>' + escapeHtml(a.testo) + '</li>'; });
    html += '  </ul>';
    html += '</div>';
  });

  content.innerHTML = '<div class="blocco">' + html + '</div>';
}

function diagnosiZonaGomma(o, m, i){
  const s = DATA.temperatura_gomme_avanzata.soglie;
  const zone = { interna:i, centro:m, esterna:o };
  const min = Math.min(o,m,i), max = Math.max(o,m,i), media = (o+m+i)/3, gradiente = max-min;
  let livelloDistrib = gradiente > s.gradiente_accettabile ? 'non_uniforme' : (gradiente > s.gradiente_ottima ? 'accettabile' : 'ottima');
  let caso = null;
  let tendenza = null;
  if(livelloDistrib !== 'ottima'){
    // il caso dominante (e i relativi consigli) vale sia per "accettabile" che per "non uniforme":
    // anche dentro al range di sicurezza, una zona nettamente più calda ha comunque una causa precisa
    const ordinate = Object.entries(zone).sort((a,b)=> b[1]-a[1]);
    if(ordinate[0][1] - ordinate[1][1] >= s.zona_dominante){
      caso = ordinate[0][0];
    }
  } else {
    // dentro "ottima" il margine è piccolo, ma una tendenza residua (esterna o centro più calde)
    // vale comunque una nota leggera, non un comando: l'interna più calda non si segnala, è la norma.
    // confronto diretto, non "primo vs secondo" come nei casi grossi: esterna vs interna, centro vs le altre due
    if(o - i >= s.tendenza_ottima){
      tendenza = 'esterna';
    } else if(m - Math.max(o,i) >= s.tendenza_ottima){
      tendenza = 'centro';
    }
  }
  const troppoBassa = o < s.range_min || m < s.range_min || i < s.range_min || media < s.range_min;
  const troppoAlta = o > s.range_max || m > s.range_max || i > s.range_max || media > s.range_max;
  return { o, m, i, min, max, media, gradiente, livelloDistrib, caso, tendenza, troppoBassa, troppoAlta };
}

function renderResultsGommeAvanzate(empty, content){
  if(state.gommeTipo !== 'slick'){
    empty.style.display='block'; content.style.display='none';
    empty.textContent = "L'analisi avanzata è disponibile per ora solo per le gomme Slick.";
    return;
  }
  const dati = state.gommeAvanzate;
  const compilate = Object.keys(dati).filter(k => dati[k].o!=='' && dati[k].m!=='' && dati[k].i!=='');
  if(!compilate.length){
    empty.style.display='block'; content.style.display='none';
    empty.textContent = "Inserisci le tre temperature (O, M, I) di almeno una gomma qui sopra per vedere l'analisi.";
    return;
  }
  empty.style.display='none'; content.style.display='block';

  const AV = DATA.temperatura_gomme_avanzata;
  const diagnosi = {};
  compilate.forEach(k=> diagnosi[k] = diagnosiZonaGomma(parseFloat(dati[k].o), parseFloat(dati[k].m), parseFloat(dati[k].i)));

  let html = '<div class="principio">Rileva le temperature ai box dopo 4-5 giri costanti, quando la gomma ha raggiunto una condizione di lavoro stabile: misurazioni prese prima o dopo non sono affidabili.</div>';
  compilate.forEach(key=>{
    const d = diagnosi[key];
    html += '<div class="gomma-risultato">';
    html += '  <div class="gomma-risultato-titolo">' + escapeHtml(WHEEL_LABELS_LUNGHI[key]) + '</div>';
    html += '  <div class="gomma-av-riepilogo">O ' + d.o + '° · M ' + d.m + '° · I ' + d.i + '°'
          + ' — media ' + d.media.toFixed(1) + '°, gradiente ' + d.gradiente.toFixed(1) + '°</div>';

    // quando una zona domina ED è anche fuori dal range sano, distribuzione e temperatura assoluta
    // interagiscono: l'esterna calda spiega (e precede) la pressione alta; il centro caldo ribalta
    // la direzione della pressione invece di sommarsi ad essa
    const esternaECalda = d.caso==='esterna' && d.troppoAlta;
    // qui non serve lo stesso margine della segnalazione standalone: basta che il centro sia la zona
    // più calda delle tre perché la stessa causa (sovra-pressione) spieghi sia questo sia il "troppo calda"
    const centroECalda = d.troppoAlta && d.m > d.o && d.m > d.i;

    // 1) distribuzione (sempre mostrata, a tre livelli)
    html += '  <div class="gomma-av-distrib gomma-av-' + d.livelloDistrib + '">' + escapeHtml(AV.distribuzione[d.livelloDistrib]) + '</div>';
    if(d.caso && !esternaECalda){
      const c = AV.distribuzione.casi[d.caso];
      html += '  <div class="gomma-av-problema">' + escapeHtml(c.problema) + '</div>';
      html += '  <ul class="gomma-av-consigli">';
      c.consigli.forEach(testo=> html += '<li>' + escapeHtml(testo) + '</li>');
      html += '  </ul>';
    }
    if(d.tendenza){
      html += '  <div class="gomma-av-tendenza">' + escapeHtml(AV.distribuzione.tendenze[d.tendenza]) + '</div>';
    }

    if(esternaECalda){
      // la causa (camber) precede l'effetto (pressione/toe/duct): un'unica lista 1-4, non due blocchi separati.
      // il brake duct qui dentro compare solo se l'altra gomma dello stesso asse NON è anch'essa calda:
      // altrimenti se ne occupa già, una volta sola, la sezione "Brake duct per asse" più sotto
      const partnerAsse = { ant_sx:'ant_dx', ant_dx:'ant_sx', post_sx:'post_dx', post_dx:'post_sx' }[key];
      const partnerCondivide = diagnosi[partnerAsse] && diagnosi[partnerAsse].troppoAlta;
      html += '  <div class="gomma-av-problema">' + escapeHtml(AV.distribuzione.casi.esterna.problema) + '</div>';
      const unificati = [
        { livello:1, testo:'Aumenta camber negativo', percentuale:'lieve' },
        { livello:2, testo:'Aumenta la pressione', percentuale:'lieve' },
        { livello:3, testo:'Riduci il toe', percentuale:'lieve' }
      ];
      if(!partnerCondivide){
        unificati.push({ livello:4, testo:"Aumenta l'apertura del brake duct dell'asse corrispondente", percentuale:'lieve' });
      }
      unificati.forEach(cc=>{
        html += '  <div class="azione"><div class="azione-main">';
        html += '    <div class="azione-testo con-prio">' + iconaPriorita(cc.livello) + escapeHtml(cc.testo) + '</div>';
        html += '  </div><div class="azione-perc"><span class="perc-' + cc.percentuale + '">' + cc.percentuale + '</span></div></div>';
      });
    } else {
      // 2) temperatura assoluta (pressione/toe per singola ruota; il brake duct si mostra per asse più sotto)
      ['troppo_bassa','troppo_alta'].forEach(tipo=>{
        const flag = tipo==='troppo_bassa' ? d.troppoBassa : d.troppoAlta;
        if(!flag) return;
        const a = AV.assoluta[tipo];
        html += '  <div class="gomma-av-problema">' + escapeHtml(a.problema) + '</div>';
        a.consigli.filter(cc=>!cc.asse).forEach(cc=>{
          // il centro che domina spiega da solo la sovra-pressione: non ripetere "aumenta pressione"
          if(centroECalda && tipo==='troppo_alta' && /pressione/.test(cc.testo)){
            // se il blocco distribuzione non ha già mostrato "riduci la pressione" (perché il centro non
            // superava la propria soglia standalone), lo si aggiunge comunque qui: la pressione va
            // indicata in una sola direzione, mai lasciata assente
            if(d.caso !== 'centro' && d.tendenza !== 'centro'){
              html += '  <div class="azione"><div class="azione-main">';
              html += '    <div class="azione-testo con-prio">' + iconaPriorita(cc.livello) + 'Riduci la pressione della gomma</div>';
              html += '  </div><div class="azione-perc"><span class="perc-lieve">lieve</span></div></div>';
            }
            return;
          }
          html += '  <div class="azione"><div class="azione-main">';
          html += '    <div class="azione-testo con-prio">' + iconaPriorita(cc.livello) + escapeHtml(cc.testo) + '</div>';
          html += '  </div><div class="azione-perc"><span class="perc-' + cc.percentuale + '">' + cc.percentuale + '</span></div></div>';
        });
      });
    }

    html += '</div>';
  });

  // 3) brake duct per asse, solo se entrambe le ruote dello stesso asse condividono la stessa tendenza
  const assi = [['ant_sx','ant_dx','anteriori'], ['post_sx','post_dx','posteriori']];
  const ductHtml = [];
  assi.forEach(([sx,dx,labelAsse])=>{
    const dSx = diagnosi[sx], dDx = diagnosi[dx];
    if(!dSx || !dDx) return;
    ['troppo_bassa','troppo_alta'].forEach(tipo=>{
      const flagSx = tipo==='troppo_bassa' ? dSx.troppoBassa : dSx.troppoAlta;
      const flagDx = tipo==='troppo_bassa' ? dDx.troppoBassa : dDx.troppoAlta;
      if(flagSx && flagDx){
        const testo = AV.assoluta[tipo].asse_testo.replace('{asse}', labelAsse);
        ductHtml.push('<div class="azione"><div class="azione-main"><div class="azione-testo con-prio">' +
          iconaPriorita(1) + escapeHtml(testo) + '</div></div><div class="azione-perc"><span class="perc-lieve">lieve</span></div></div>');
      }
    });
  });
  if(ductHtml.length){
    html += '<div class="gomma-risultato"><div class="gomma-risultato-titolo">Brake duct (per asse)</div>' + ductHtml.join('') + '</div>';
  }

  content.innerHTML = '<div class="blocco">' + html + '</div>';
}

function escapeHtml(s){
  return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function renderTyres(){
  const grid = document.getElementById('tyre-grid');
  grid.innerHTML = '';
  const labels = { asciutto_caldo:'Asciutto, caldo', asciutto_freddo:'Asciutto, freddo', wet:'Pioggia (wet)', umido:'Pista umida' };
  DATA.pressioni_temperature_gomme.forEach(t=>{
    const card = el('div','tyre-card tyre-'+t.condizione);
    card.appendChild(el('h4', null, labels[t.condizione] || t.condizione));
    const val = el('div','val');
    val.innerHTML = t.pressione_psi.min + (t.pressione_psi.min!==t.pressione_psi.max ? '–'+t.pressione_psi.max : '') + ' PSI<br>' +
                     t.temperatura_c.min + '–' + t.temperatura_c.max + ' °C<br>' + escapeHtml(t.nota);
    card.appendChild(val);
    grid.appendChild(card);
  });
}

function renderPrincipioBanner(){
  const banner = document.getElementById('principio-banner');
  const testoPrincipio = DATA.meta.principio_diagnosi || '';   // il testo continuava dopo "Prima di intervenire:" (minuscolo): ora è sotto il titolo, quindi la prima lettera è maiuscola
  // chiuso di default: si vede solo "Prima di intervenire" con la freccetta, il testo si apre con un clic (altezza animata con grid 0fr→1fr)
  banner.innerHTML = '<div class="inner"><button type="button" class="principio-testa" aria-expanded="false" aria-controls="principio-corpo">'
    + '<b>Prima di intervenire</b><svg viewBox="0 0 12 8" width="11" height="8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5 6 6l4.5-4.5"/></svg></button>'
    + '<div class="principio-corpo" id="principio-corpo"><div class="principio-corpo-in"><p>' + escapeHtml(testoPrincipio.charAt(0).toUpperCase() + testoPrincipio.slice(1)) + '</p></div></div></div>';
  const testa = banner.querySelector('.principio-testa');
  testa.addEventListener('click', ()=>{
    const apri = !banner.classList.contains('aperto');
    banner.classList.toggle('aperto', apri);
    testa.setAttribute('aria-expanded', apri ? 'true' : 'false');
  });
}

function renderCarattereNaturale(){
  const box = document.getElementById('carattere-naturale');
  const def = PROBLEMI.find(p=>p.id===state.problema);
  const autoInfo = getAutoInfo(state.auto);
  const sintomo = def ? def.sintomo : null;
  if(!def || !autoInfo || !state.fase || !sintomo || !(sintomo==='sottosterzo' || sintomo==='sovrasterzo') || !isNaturalTendency(state.fase, sintomo, autoInfo.layout)){
    box.classList.remove('visible'); box.innerHTML=''; return;
  }
  box.innerHTML = "Carattere naturale di un'auto a motore " + autoInfo.layout + ": l'auto tende già in questa direzione anche senza modifiche.";
  box.classList.add('visible');
}

