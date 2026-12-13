// GripLab · calcolatore carburante, finestre in sovraimpressione e appunti di lavoro
// (parte della logica, divisa dall'ex script.js: i file in js/ si caricano in ordine da index.html e condividono lo stesso ambito globale)

// ---- Calcolatore carburante ----
// Giri = durata ÷ tempo sul giro, SEMPRE arrotondati per eccesso (anche 12,1 giri vuol dire 13: il giro in corso a fine tempo si finisce).
// Due risultati: "sicuro" con il consumo indicato dal gioco, "rischioso" con il consumo reale più basso (RISPARMIO_RISCHIOSO). I litri si
// impostano interi nel gioco, quindi si arrotondano per eccesso. Il giro di formazione non si conta (è solo l'ultima curva). Niente soste.
// Durata e tempo sul giro si scrivono in riquadri separati (ore | minuti, minuti | secondi . decimali): finito un riquadro si passa al successivo.
const RISPARMIO_RISCHIOSO = 0.05;
const num = t => { const n = parseInt(String(t || '').trim(), 10); return isFinite(n) ? n : 0; };
function leggiNumero(t){
  const n = parseFloat(String(t).trim().replace(',', '.'));
  return isFinite(n) ? n : null;
}
function calcolaCarburante(durataSec, giroSec, consumo){
  const giriEsatti = durataSec / giroSec;
  const giri = Math.ceil(giriEsatti - 1e-9);   // il margine evita che 60 min / 1:00 diano 61 per un errore di virgola mobile
  const sicuro = giri * consumo, rischioso = giri * consumo * (1 - RISPARMIO_RISCHIOSO);
  return { giri, litriSicuro:Math.ceil(sicuro - 1e-9), litriRischioso:Math.ceil(rischioso - 1e-9) };
}
const CAPACITA_SERBATOIO = 120;   // litri, uguale per tutte le auto (indicato da Vale)
function avvisoSerbatoio(r){
  const sopra = [];
  if(r.litriSicuro > CAPACITA_SERBATOIO) sopra.push('sicuro');
  if(r.litriRischioso > CAPACITA_SERBATOIO) sopra.push('rischioso');
  if(!sopra.length) return '';
  const quale = sopra.length === 2 ? 'Entrambi i valori superano' : 'Il valore ' + sopra[0] + ' supera';
  return '<div class="fuel-avviso"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.2 22 20.5H2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 9.5v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.4" r="1.2" fill="currentColor"/></svg><span>' + quale + ' la capacità massima del serbatoio (' + CAPACITA_SERBATOIO + ' litri): serve almeno una sosta per rifornire.</span></div>';
}
function renderCarburante(){
  const out = document.getElementById('fuel-out');
  const c = state.carburante;
  const nGiri = num(c.giri.n);
  document.getElementById('fuel-campo-giro').classList.toggle('disattivo', nGiri > 0);   // con i giri scritti il tempo sul giro non serve
  const durata = num(c.durata.h) * 3600 + num(c.durata.m) * 60;
  const decimali = c.giro.d ? Number('0.' + c.giro.d) : 0;
  const giro = num(c.giro.m) * 60 + num(c.giro.s) + decimali;
  const consumo = leggiNumero(c.consumo);
  const vuoto = !c.durata.h && !c.durata.m && !c.giri.n && !c.giro.m && !c.giro.s && !c.giro.d && !c.consumo;
  if(vuoto){ out.innerHTML = '<div class="fuel-msg">Inserisci la durata della gara (con il tempo sul giro) oppure il numero di giri, e il consumo per giro: ti dico quanti litri mettere.</div>'; return; }
  if(nGiri <= 0 && num(c.giro.s) > 59){ out.innerHTML = '<div class="fuel-msg">I secondi del giro devono essere meno di 60.</div>'; return; }
  const mancano = [];
  if(nGiri <= 0){
    if(!(durata > 0)) mancano.push('la durata della gara o il numero di giri');
    if(!(giro > 0)) mancano.push('il tempo sul giro');
  }
  if(!(consumo > 0)) mancano.push('il consumo per giro');
  if(mancano.length){ out.innerHTML = '<div class="fuel-msg">Manca ' + mancano.join(', ') + '.</div>'; return; }
  const r = nGiri > 0
    ? { giri:nGiri, litriSicuro:Math.ceil(nGiri * consumo - 1e-9), litriRischioso:Math.ceil(nGiri * consumo * (1 - RISPARMIO_RISCHIOSO) - 1e-9) }
    : calcolaCarburante(durata, giro, consumo);
  out.innerHTML = '<div class="fuel-giri">Giri da contare: <b>' + r.giri + '</b></div>'
    + '<div class="fuel-cards">'
    + '<div class="fuel-card"><div class="fuel-card-titolo">Sicuro</div><div class="fuel-card-valore">' + r.litriSicuro + '<small>litri</small></div></div>'
    + '<div class="fuel-card"><div class="fuel-card-titolo">Rischioso</div><div class="fuel-card-valore">' + r.litriRischioso + '<small>litri</small></div></div>'
    + '</div>'
    + avvisoSerbatoio(r);
}
// Riquadri in sequenza: si scrivono solo cifre; quando un riquadro è pieno (o la prima cifra non può essere seguita da un'altra: minuti e
// secondi oltre 59) il cursore passa da solo al riquadro a destra; Backspace su un riquadro vuoto torna a quello a sinistra.
function collegaRiquadri(box, chiave){
  const campi = Array.from(box.querySelectorAll('input.fuel-box'));
  campi.forEach((inp, k)=>{
    inp.value = state.carburante[chiave][inp.dataset.k] || '';
    const max = Number(inp.maxLength);
    const vaA = el2 => { if(el2){ el2.focus(); el2.select(); } };
    inp.addEventListener('focus', ()=> inp.select());
    inp.addEventListener('input', ()=>{
      const v = inp.value.replace(/\D/g, '').slice(0, max);
      inp.value = v;
      state.carburante[chiave][inp.dataset.k] = v;
      saveState(); renderCarburante();
      const troppoGrande = max === 2 && v.length === 1 && Number(v) > 5 && chiave === 'giro';   // secondi: 6-9 non possono avere una seconda cifra
      if(v.length >= max || troppoGrande) vaA(campi[k + 1]);
    });
    inp.addEventListener('keydown', e=>{
      if(e.key === 'Backspace' && !inp.value) vaA(campi[k - 1]);
      else if(e.key === 'ArrowLeft' && inp.selectionStart === 0 && !e.shiftKey) vaA(campi[k - 1]);
      else if(e.key === 'ArrowRight' && inp.selectionStart === inp.value.length && !e.shiftKey) vaA(campi[k + 1]);
      else if([':', '.', ',', ' '].includes(e.key)){ e.preventDefault(); vaA(campi[k + 1]); }
    });
  });
}
function initCarburante(){
  const c = state.carburante;
  // stato salvato da una versione precedente (testo unico): si riparte da vuoto
  if(!c || typeof c.durata !== 'object' || typeof c.giro !== 'object') state.carburante = { durata:{ h:'', m:'' }, giri:{ n:'' }, giro:{ m:'', s:'', d:'' }, consumo:'' };
  if(typeof state.carburante.giri !== 'object') state.carburante.giri = { n:'' };   // stato salvato prima dell'aggiunta del numero di giri
  document.querySelectorAll('.fuel-tempo').forEach(box=> collegaRiquadri(box, box.dataset.campo));
  const cons = document.getElementById('fuel-consumo');
  cons.value = state.carburante.consumo || '';
  cons.addEventListener('input', ()=>{ state.carburante.consumo = cons.value; saveState(); renderCarburante(); });
  renderCarburante();
}
// Il calcolatore si apre in sovraimpressione: la finestra "esce" dal bottone con la calcolatrice e ingrandisce fino al centro (come su iOS),
// mentre il fondo si sfoca; alla chiusura torna nel bottone. Si chiude con la X, un clic sul fondo, Esc o il bottone.
// Finestra in sovraimpressione che si apre dal bottone e vi rientra (animazione stile iOS). Usata dal calcolatore e dalla chat.
// cfg: { btn, overlay, modal, fondo, chiudi:[elementi che chiudono], focus:()=>elemento, nonUniforme } (nonUniforme: la finestra parte
// dalla forma del bottone anche se è molto più larga che alta, come la barra della chat). Ritorna { apri, chiudi, aperta }.
function creaFinestra(cfg){
  const { btn, overlay, modal, fondo } = cfg;
  if(!btn || !overlay || !modal || !fondo) return null;
  let aperto = false, anims = [];
  const ridotto = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || !modal.animate;
  const fermaAnim = () => { anims.forEach(a => a.cancel()); anims = []; };
  // trasformazione che fa coincidere la finestra con il bottone (stesso centro; scala dalla larghezza, o dalle due misure se nonUniforme)
  const daBottone = () => {
    const b = btn.getBoundingClientRect(), m = modal.getBoundingClientRect();
    const sx = b.width / m.width, sy = cfg.nonUniforme ? b.height / m.height : sx;
    const r = parseFloat(getComputedStyle(btn).borderTopLeftRadius) || b.width / 2;   // raggio del bottone, scalato in modo che la finestra ne abbia lo stesso aspetto
    return { transform:'translate(' + (b.left + b.width / 2 - m.left - m.width / 2) + 'px,' + (b.top + b.height / 2 - m.top - m.height / 2) + 'px) scale(' + sx + ', ' + sy + ')', raggio:r / sx + 'px' };
  };
  const raggioFinestra = () => getComputedStyle(modal).borderTopLeftRadius;   // il raggio della finestra viene da --radius-scheda in style.css
  const durata = 620 * SLOW, curva = 'cubic-bezier(.32,.72,0,1)';
  if(cfg.sulPosto) overlay.classList.add('sul-posto');
  // sulPosto: la finestra non va al centro dello schermo ma resta dov'è il bottone (bordo alto e sinistro allineati alla scheda),
  // spostata solo quanto basta per non uscire dallo schermo: sembra che il bottone si sollevi e si ingrandisca. Se è più alta dello schermo scorre l'overlay.
  const posizionaSulPosto = () => {
    modal.style.margin = '0';
    const b = btn.getBoundingClientRect(), m = modal.getBoundingClientRect();
    const W = document.documentElement.clientWidth, H = window.innerHeight;
    const left = Math.max(20, Math.min(m.width >= b.width ? b.left : b.left + b.width / 2 - m.width / 2, W - m.width - 20));   // più larga della scheda: stesso bordo sinistro
    const top = Math.max(20, Math.min(b.top, H - m.height - 20));
    modal.style.margin = top + 'px 0 20px ' + left + 'px';
    overlay.scrollTop = 0;
  };
  const apri = () => {
    if(aperto) return;
    aperto = true;
    fermaAnim();
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    btn.setAttribute('aria-expanded', 'true');
    btn.classList.add('nascosto');
    if(cfg.sulPosto) posizionaSulPosto();
    if(!ridotto()){
      const da = daBottone();
      const ombra = cfg.sulPosto ? getComputedStyle(modal).boxShadow : null;   // la finestra «si solleva»: l'ombra cresce insieme alla finestra
      anims.push(modal.animate([
        { transform:da.transform, borderRadius:da.raggio, opacity:0, ...(ombra ? { boxShadow:'0 1px 3px rgba(0,0,0,.12)' } : {}) },
        { opacity:1, offset:.28 },
        { transform:'none', borderRadius:raggioFinestra(), opacity:1, ...(ombra ? { boxShadow:ombra } : {}) }
      ], { duration:durata, easing:curva }));
      anims.push(fondo.animate([{ opacity:0 }, { opacity:1 }], { duration:durata * .8, easing:'ease-out' }));
    }
    const primo = cfg.focus && cfg.focus();
    if(primo) setTimeout(()=>{ if(aperto) primo.focus({ preventScroll:true }); }, ridotto() ? 0 : durata * .7);
  };
  const chiudi = () => {
    if(!aperto) return;
    aperto = false;
    fermaAnim();
    btn.setAttribute('aria-expanded', 'false');
    const fine = () => {
      fermaAnim();
      if(aperto) return;
      overlay.hidden = true;
      document.body.style.overflow = '';
      btn.classList.remove('nascosto');
    };
    if(ridotto()){ fine(); btn.focus({ preventScroll:true }); return; }
    const da = daBottone();
    const a = modal.animate([
      { transform:'none', borderRadius:raggioFinestra(), opacity:1 },
      { opacity:1, offset:.6 },
      { transform:da.transform, borderRadius:da.raggio, opacity:0 }
    ], { duration:durata * .85, easing:curva, fill:'forwards' });
    anims.push(a);
    anims.push(fondo.animate([{ opacity:1 }, { opacity:0 }], { duration:durata * .85, easing:'ease-in', fill:'forwards' }));
    a.onfinish = fine;
    btn.classList.remove('nascosto');   // il bottone ricompare mentre la finestra ci rientra
    btn.focus({ preventScroll:true });
  };
  btn.addEventListener('click', ()=> aperto ? chiudi() : apri());
  (cfg.chiudi || []).forEach(e => e && e.addEventListener('click', chiudi));
  fondo.addEventListener('click', chiudi);
  document.addEventListener('keydown', e=>{ if(e.key === 'Escape' && aperto) chiudi(); });
  return { apri, chiudi, aperta: () => aperto };
}
// TEMPORANEO: finestra con gli appunti di lavoro (stessa apertura del calcolatore)
function initNote(){
  const overlay = document.getElementById('note-overlay');
  if(!overlay) return;
  creaFinestra({
    btn:document.getElementById('note-btn'), overlay, modal:document.getElementById('note-modal'), fondo:document.getElementById('note-fondo'),
    chiudi:[document.getElementById('note-chiudi')], focus: () => document.getElementById('note-chiudi')
  });
}
function initCalcolatrice(){
  const overlay = document.getElementById('fuel-overlay');
  creaFinestra({
    btn:document.getElementById('calc-btn'), overlay, modal:document.getElementById('fuel-modal'), fondo:document.getElementById('fuel-fondo'),
    chiudi:[document.getElementById('fuel-chiudi')],
    focus: () => overlay.querySelector('input.fuel-box')
  });
}

