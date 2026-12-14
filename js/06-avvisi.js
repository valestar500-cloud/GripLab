// GripLab · modifiche a mano degli slider, avvisi gialli e pillola «n avvisi»
// (parte della logica, divisa dall'ex script.js: i file in js/ si caricano in ordine da index.html e condividono lo stesso ambito globale)

// ---- Modifiche a mano degli slider del setup: «vuoi considerare questo nel report?» e regola dello spostamento ----
// Al rilascio di uno slider già impostato compare una pillola in alto con Sì (la modifica entra nel report, come quelle dei bottoni dei consigli), No (il valore
// nuovo resta ma non si registra) e Annulla (lo slider torna a com'era prima di quella modifica). Poi, se il valore si è spostato dal valore di partenza di almeno
// SOGLIA_SPOSTAMENTO del range (e più di prima), compare per 5 secondi una pillola gialla che suggerisce le leve alternative (i parametri di priorità 1 e 2 dei consigli)
// e mette in luce di giallo la riga del valore preso in considerazione. Un valore non ancora confermato (messo a mano e non ancora passato da «Conferma i valori») si può ritoccare senza domande.
const SOGLIA_SPOSTAMENTO = 0.30;   // prova di Vale: percentuale del range; da affinare
const DURATA_PILLOLA_ALTERNATIVE = 5000;   // ms
let consigliP12 = [];
let domandaReport = null;
function creaPillolaTop(id, testoHtml, bottoni){
  const vecchia = document.getElementById(id); if(vecchia) vecchia.remove();
  const wrap = el('div', 'avviso-setup-wrap'); wrap.id = id;
  const pill = el('div', 'avviso-setup'); pill.setAttribute('role', 'alert');
  const ico = el('span', 'avviso-ico'); ico.innerHTML = SVG_AVVISO;
  const testi = el('div', 'avviso-testi'); testi.innerHTML = testoHtml;
  pill.appendChild(ico); pill.appendChild(testi);
  if(bottoni && bottoni.length){
    const az = el('div', 'avviso-azioni');
    bottoni.forEach(b => { const x = el('button', b.primario ? 'avviso-ok' : 'avviso-sec', b.testo); x.type = 'button'; x.addEventListener('click', b.azione); az.appendChild(x); });
    pill.appendChild(az);
  }
  wrap.appendChild(pill); document.body.appendChild(wrap);
  if(!stileRidotto() && pill.animate){
    pill.animate([{ transform:'translateY(-28px) scale(.92)', opacity:0 }, { transform:'translateY(0) scale(1)', opacity:1 }], { duration:560 * SLOW, easing:'cubic-bezier(.32,.72,0,1)' });
  }
  return wrap;
}
function togliPillolaTop(wrap, subito){
  if(!wrap || wrap.dataset.chiuso) return;
  wrap.dataset.chiuso = '1';
  const pill = wrap.querySelector('.avviso-setup');
  if(subito || stileRidotto() || !pill || !pill.animate){ wrap.remove(); return; }
  const anim = pill.animate([{ transform:'translateY(0) scale(1)', opacity:1 }, { transform:'translateY(-18px) scale(.96)', opacity:0 }], { duration:300 * SLOW, easing:'cubic-bezier(.4,0,.6,1)', fill:'forwards' });
  anim.onfinish = ()=> wrap.remove();
  setTimeout(()=> wrap.remove(), 300 * SLOW + 400);
}
function chiediReport(ctx){
  let prima = ctx.prima;
  if(domandaReport){
    if(domandaReport.par === ctx.par) prima = domandaReport.prima;   // stesso parametro mosso di nuovo prima di rispondere: «Annulla» torna al valore di prima di tutto
    domandaReport.chiudi('no', true);
  }
  const { par, nuovo, slider, riga, aggiorna, setFermo } = ctx;
  const auto = getValoriAuto(), q = auto && auto.parametri[par];
  if(!q) return;
  const html = '<p>Vuoi considerare questa modifica nel report?</p><p><b>' + escapeHtml(nomeParametro(par)) + '</b>: da ' + escapeHtml(etichettaSlider(q, prima)) + ' a ' + escapeHtml(etichettaSlider(q, nuovo)) + '</p>';
  let chiusa = false, wrap = null;
  const chiudi = (esito, silenzioso)=>{
    if(chiusa) return; chiusa = true;
    if(domandaReport && domandaReport.wrap === wrap) domandaReport = null;
    togliPillolaTop(wrap, silenzioso);
    if(esito === 'annulla'){
      slider.value = prima; salvaSetupValore(par, prima, 'slider'); aggiorna(); setFermo(prima);
      aggiornaToggleSetup(); aggiornaScarico();
      return;
    }
    if(esito === 'si') registraModifica(par, prima, nuovo);
    setFermo(nuovo);
    if(!silenzioso){ controllaSpostamento(par, prima, nuovo, riga); suggerisciSalvataggio(); }
  };
  wrap = creaPillolaTop('domanda-report-wrap', html, [
    { testo:'Sì', primario:true, azione:()=>chiudi('si') },
    { testo:'No', azione:()=>chiudi('no') },
    { testo:'Annulla', azione:()=>chiudi('annulla') }
  ]);
  domandaReport = { par, prima, wrap, chiudi };
}
function controllaSpostamento(par, prima, nuovo, riga){
  const auto = getValoriAuto(), q = auto && auto.parametri[par], base = partenzaSetup(par);
  if(!q || base === null) return;
  const range = q.indice_max - q.indice_min;
  if(!(range > 0)) return;
  const dopo = Math.abs(nuovo - base) / range, ora = Math.abs(prima - base) / range;
  if(dopo + 1e-9 < SOGLIA_SPOSTAMENTO || dopo <= ora + 1e-9) return;
  const alt = consigliP12.filter(p => p !== par);
  if(!alt.length) return;
  const proposte = alt.slice(0, 4);
  const nomi = proposte.map(p => '<b>' + escapeHtml(nomeParametro(p)) + '</b>').join(', ');
  const html = '<p>Hai spostato <b>' + escapeHtml(nomeParametro(par)) + '</b> del ' + Math.round(dopo * 100) + '% del range rispetto al valore di partenza.</p><p>Per non scompensare l\'auto, prova anche con: ' + nomi + '.</p>';
  const wrap = creaPillolaTop('alternative-wrap', html, null);
  // si mettono in luce di giallo gli ALTRI parametri consigliati (la loro riga nei consigli e il loro slider nel setup), non quello spostato di troppo
  clearTimeout(timerAlternative);
  altEvidenziate = proposte;
  evidenziaAlternative();
  timerAlternative = setTimeout(()=>{ altEvidenziate = []; evidenziaAlternative(); togliPillolaTop(wrap); }, DURATA_PILLOLA_ALTERNATIVE);
}
let altEvidenziate = [], timerAlternative = 0;
function evidenziaAlternative(){
  document.querySelectorAll('.in-giallo').forEach(e => { const par = e.classList.contains('setup-riga') ? (e.querySelector('input[type=range]') || {id:''}).id.replace(/^setup-/, '') : (e.dataset.chiave || '').split('|')[0]; if(!altEvidenziate.includes(par)) e.classList.remove('in-giallo'); });
  altEvidenziate.forEach(par=>{
    const sl = document.getElementById('setup-' + par); if(sl) sl.closest('.setup-riga').classList.add('in-giallo');
    document.querySelectorAll('#results-content .azione').forEach(a => { if((a.dataset.chiave || '').split('|')[0] === par) a.classList.add('in-giallo'); });
  });
}
// ---- Avvisi alla conferma dei valori (pillola in sovraimpressione) ----
// Regole di valori_minimi_consigliati con `avviso_alla_conferma`: se un valore impostato dall'utente è sotto il minimo compare una pillola di vetro in alto
// con il messaggio e il bottone «Va bene»; il bottone la chiude e ricorda che quel valore è stato letto (state.avvisiLetti): per lo stesso valore non ricompare,
// per uno diverso sì. Il resto è problema dell'utente (decide lui se cambiarlo).
function avvisiSetupDaMostrare(){
  const cfg = DATA.valori_minimi_consigliati, auto = getValoriAuto();
  if(!cfg || !auto) return [];
  const out = [];
  // regole di limiti_stile con avviso (oggi: ARB posteriore oltre metà range, per qualsiasi stile e problema, non per le GT4)
  const ls = DATA.limiti_stile;
  if(ls && !(ls.escludi_categorie || []).includes(state.categoria)){
    ls.regole.forEach(r=>{
      if(!r.avviso_alla_conferma || r.posizione_max == null || !regolaStileApplicabile(r)) return;
      const p = auto.parametri[r.parametro];
      if(!p || !p.compilato || p.non_disponibile || p.incongruenza || p.indice_max == null) return;
      const cur = setupAttuale(r.parametro), massimo = p.indice_min + Math.floor(r.posizione_max * (p.indice_max - p.indice_min) + 1e-9);
      if(cur === null || cur <= massimo) return;
      const chiave = chiaveSetup() + '|' + r.id;
      if(state.avvisiLetti && state.avvisiLetti[chiave] === cur) return;
      out.push({ chiave, cur, testo: r.nota.replace('{valore}', testoValore(p, cur)).replace('{obiettivo}', testoValore(p, massimo)) });
    });
  }
  cfg.regole.forEach(r=>{
    if(!r.avviso_alla_conferma || !regolaMinimoApplicabile(r, auto)) return;
    const p = auto.parametri[r.parametro];
    if(!p || !p.compilato || p.non_disponibile || p.incongruenza) return;
    const cur = setupAttuale(r.parametro), minimo = indiceMinimoRegola(r, p);
    if(cur === null || minimo === null || cur >= minimo) return;
    const chiave = chiaveSetup() + '|' + r.id;
    if(state.avvisiLetti && state.avvisiLetti[chiave] === cur) return;
    out.push({ chiave, cur, testo: r.nota.replace('{valore}', testoValore(p, cur)).replace('{obiettivo}', testoValore(p, minimo)) });
  });
  return out;
}
function chiudiAvvisoSetup(wrap, avvisi){
  if(!wrap || wrap.dataset.chiuso) return;
  wrap.dataset.chiuso = '1';
  if(!state.avvisiLetti) state.avvisiLetti = {};
  avvisi.forEach(a => { state.avvisiLetti[a.chiave] = a.cur; });
  saveState();
  const pill = wrap.querySelector('.avviso-setup');
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches || !pill.animate){ wrap.remove(); return; }
  const anim = pill.animate([
    { transform:'translateY(0) scale(1)', opacity:1 },
    { transform:'translateY(-18px) scale(.96)', opacity:0 }
  ], { duration:300 * SLOW, easing:'cubic-bezier(.4,0,.6,1)', fill:'forwards' });
  anim.onfinish = ()=> wrap.remove();
  setTimeout(()=> wrap.remove(), 300 * SLOW + 400);
}
const SVG_AVVISO = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.2 22 20.5H2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 9.5v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.4" r="1.2" fill="currentColor"/></svg>';
function mostraAvvisiSetup(){
  const avvisi = avvisiSetupDaMostrare();
  const vecchio = document.getElementById('avviso-setup-wrap');
  if(vecchio) vecchio.remove();
  if(!avvisi.length) return;
  const wrap = el('div', 'avviso-setup-wrap'); wrap.id = 'avviso-setup-wrap';
  const pill = el('div', 'avviso-setup'); pill.setAttribute('role', 'alert');
  const testi = el('div', 'avviso-testi');
  avvisi.forEach(a => testi.appendChild(el('p', '', a.testo)));
  const ok = el('button', 'avviso-ok', 'Va bene'); ok.type = 'button';
  ok.addEventListener('click', ()=> chiudiAvvisoSetup(wrap, avvisi));
  const ico = el('span', 'avviso-ico'); ico.innerHTML = SVG_AVVISO;
  pill.appendChild(ico); pill.appendChild(testi); pill.appendChild(ok); wrap.appendChild(pill);
  document.body.appendChild(wrap);
  // entra dall'alto con la curva di apertura delle finestre (stile iOS), senza animazione con «riduci animazioni»
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches && pill.animate){
    pill.animate([
      { transform:'translateY(-28px) scale(.92)', opacity:0 },
      { transform:'translateY(0) scale(1)', opacity:1 }
    ], { duration:560 * SLOW, easing:'cubic-bezier(.32,.72,0,1)' });
  }
}
// Pillola gialla «n avvisi» sopra i consigli: conta le righe con una scritta gialla (note di pista, limiti, valori anomali). Un clic le mette in luce
// con un bordo giallo luminoso e spegne le altre; un secondo clic riporta tutto come prima. Le tendine chiuse che contengono righe con avviso si aprono
// finché la modalità è accesa. Con «riduci animazioni» le transizioni sono già azzerate dal CSS.
function preparaAvvisi(content){
  const righe = Array.from(content.querySelectorAll('.azione')).filter(a => a.querySelector('.azione-note'));
  const primo = content.querySelector('.tier');
  if(!righe.length || !primo){ avvisiEvidenziati = false; return; }
  righe.forEach((a, j)=>{ a.classList.add('ha-avviso'); a.style.setProperty('--j', j); });
  const n = righe.length;
  const pill = el('button', 'avvisi-pill'); pill.type = 'button'; pill.id = 'avvisi-pill';
  pill.innerHTML = SVG_AVVISO + '<span>' + n + (n === 1 ? ' avviso' : ' avvisi') + '</span>';
  pill.title = 'Mette in luce i consigli con una scritta gialla';
  pill.addEventListener('click', ()=> evidenziaAvvisi(!avvisiEvidenziati));
  // sta in alto a destra nel blocco della priorità 1, sospesa sopra il piano (se non c'è, prima del primo blocco di consigli)
  const sede = content.querySelector('.tier:not(.tier-wet):not(.tier-facolt)');
  if(sede){ pill.classList.add('fluttuante'); sede.appendChild(pill); }
  else content.insertBefore(pill, primo);
  evidenziaAvvisi(avvisiEvidenziati);
}
function evidenziaAvvisi(on){
  avvisiEvidenziati = on;
  const content = document.getElementById('results-content'), pill = document.getElementById('avvisi-pill');
  if(!content || !pill) return;
  content.classList.toggle('avvisi-attivi', on);
  pill.classList.toggle('attiva', on);
  pill.setAttribute('aria-pressed', on ? 'true' : 'false');
  content.querySelectorAll('.tier-facolt').forEach(t=>{
    const testa = t.querySelector('.facolt-testa');
    if(on){
      if(!t.classList.contains('aperto') && t.querySelector('.ha-avviso')){ t.classList.add('aperto'); t.dataset.apertaDaAvvisi = '1'; if(testa) testa.setAttribute('aria-expanded', 'true'); }
    } else if(t.dataset.apertaDaAvvisi){
      t.classList.remove('aperto'); delete t.dataset.apertaDaAvvisi; if(testa) testa.setAttribute('aria-expanded', 'false');
    }
  });
}
function initConsigliSetup(){
  const content = document.getElementById('results-content');
  if(!content) return;
  content.addEventListener('click', e=>{
    const nb = e.target.closest('.nota-btn');
    if(nb){
      aggiornaPartenzaSalvata();
      nb.dataset.cambi.split(';').forEach(c=>{
        const [par, v] = c.split(':'), prima = setupAttuale(par);
        registraModifica(par, prima, Number(v)); salvaSetupValore(par, Number(v)); aggiornaSliderSetup(par);
        const sl = document.getElementById('setup-' + par); controllaSpostamento(par, prima, Number(v), sl ? sl.closest('.setup-riga') : null);
      });
      suggerisciSalvataggio();
      renderResults();
      return;
    }
    const btn = e.target.closest('.perc-btn');
    if(btn){ applicaConsiglio(btn); return; }
    const rc = e.target.closest('.report-copia');
    if(rc){
      copiaTesto(testoReport(righeReport())).then(()=>{ rc.textContent = 'Copiato'; }, ()=>{ rc.textContent = 'Non riesco a copiare'; });
      setTimeout(()=>{ rc.textContent = 'Copia il report'; }, 1800);
      return;
    }
    if(e.target.closest('.report-svuota')){
      if(state.registro) delete state.registro[chiaveSetup()];
      saveState(); renderResults();
      return;
    }
    const ft = e.target.closest('.facolt-testa');
    if(ft){
      const tier = ft.closest('.tier-facolt');
      const aperto = !tier.classList.contains('aperto');
      delete tier.dataset.apertaDaAvvisi;
      if(tier.classList.contains('tier-report')) reportAperto = aperto;
      else if(tier.classList.contains('tier-limite')) limiteAperto = aperto; else facoltativiAperto = aperto;
      tier.classList.toggle('aperto', aperto);
      ft.setAttribute('aria-expanded', aperto ? 'true' : 'false');
      return;
    }
    if(e.target.closest('.ripresenta-btn')){ seguiti.clear(); renderResults(); }
  });
}

