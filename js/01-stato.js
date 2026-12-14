// GripLab · dati, costanti, stato salvato e utilità di base
// (parte della logica, divisa dall'ex script.js: i file in js/ si caricano in ordine da index.html e condividono lo stesso ambito globale)

let DATA = null;

const PROBLEMI = [
  { id:'sottosterzo_curva', label:'Sottosterzo in curva', needsFase:true, sintomo:'sottosterzo' },
  { id:'sovrasterzo_curva', label:'Sovrasterzo in curva', needsFase:true, sintomo:'sovrasterzo' },
  { id:'instabilita_frenata', label:'Instabilità in frenata', needsFase:false, sottocasi:'instabilita_frenata', domandaSottocaso:'Quando si manifesta?' },
  { id:'instabile_sui_cordoli', label:'Instabile sui cordoli', needsFase:false, sottocasi:'instabile_sui_cordoli', domandaSottocaso:'Come reagisce la vettura sul cordolo o sulla sconnessione?' },
  { id:'fatica_cambio_direzione', label:'Cambio direzione', needsFase:false, sottocasi:'cambio_direzione', domandaSottocaso:'Come si comporta la vettura?' },
  { id:'temperatura_gomme', label:'Temperatura gomme', needsFase:false, temperatura:true }
];
const FASI = [
  { id:'ingresso', label:'Ingresso' },
  { id:'apex', label:'Apex' },
  { id:'uscita', label:'Uscita' }
];
// Ordine dei passi (prova di Vale, da tenere o togliere): true = prima la fase della guida (Frenata, Ingresso, Apex, Uscita, Altro) e poi il
// problema; false = com'era, prima il problema e poi la fase. I dati non cambiano: state.problema e state.fase sono gli stessi in entrambi i casi.
const ORDINE_FASE_PRIMA = true;
const GRUPPI_FASE = [
  { id:'frenata', label:'Frenata' },
  { id:'ingresso', label:'Ingresso' },
  { id:'apex', label:'Apex' },
  { id:'uscita', label:'Uscita' },
  { id:'altro', label:'Altro' }
];
// problemi che si offrono per ogni gruppo; Frenata ha un solo problema e si imposta da sola
const PROBLEMI_PER_GRUPPO = {
  frenata: ['instabilita_frenata'],
  ingresso: ['sottosterzo_curva', 'sovrasterzo_curva'],
  apex: ['sottosterzo_curva', 'sovrasterzo_curva'],
  uscita: ['sottosterzo_curva', 'sovrasterzo_curva'],
  altro: ['instabile_sui_cordoli', 'fatica_cambio_direzione', 'temperatura_gomme']
};
// Stile di guida: slider a 4 posizioni (14/12/2026: tolto «Neutro», che non voleva dire niente; si parte da Prudente). Lo stile agisce con i LIMITI
// sul consiglio di alcuni parametri (dati: `limiti_stile`, `limiteStileParametro` in 05-setup-utente.js), solo in sotto e sovrasterzo in curva.
// `verso` = di quanti livelli (lieve/media/decisa) si sposterebbe la quantità (negativo = auto più stabile, positivo = auto che ruota): oggi spento
// (`STILE_SPOSTA_QUANTITA`), gli altri parametri seguono il modello standard. `colore` = colore della posizione (tacca, cursore, alone): azzurro e
// rosso/arancione sono quelli dei simboli di priorità (--prio4, --prio1, --prio2). Gli id 'sicuro' e 'aggressivo' sono quelli salvati dalle versioni vecchie;
// un 'neutro' salvato diventa 'prudente' (`loadState`).
const STILE_SPOSTA_QUANTITA = false;
const STILE_PREDEFINITO = 'prudente';
const PREFERENZE = [
  { id:'sicuro',     label:'Sicuro',     verso:-2, colore:'var(--prio4)',  desc:'Auto molto stabile e prevedibile, anche a costo di un po\' di sottosterzo.' },
  { id:'prudente',   label:'Prudente',   verso:-1, colore:'var(--ok)',     desc:'Auto stabile, con un leggero margine di sicurezza.' },
  { id:'grintoso',   label:'Grintoso',   verso:1,  colore:'var(--prio2)',  desc:'Auto che ruota volentieri, con un po\' di margine.' },
  { id:'aggressivo', label:'Aggressivo', verso:2,  colore:'var(--prio1)',  desc:'Auto molto reattiva che ruota subito, anche a costo di meno stabilità.' }
];
// Livello di pilota: slider a 4 posizioni sopra lo stile di guida. Decide QUANTI parametri compaiono nei consigli di sotto e sovrasterzo in curva
// (gruppi in `profilo_stile.livelli_professionismo` del JSON: ogni livello include i precedenti); negli altri problemi si vedono sempre tutti.
// Colori: gradiente azzurro → verde → arancione → rosso (richiesta di Vale; eccezione al divieto di rosso/arancione come per lo stile di guida; il binario è in CSS, `.stile-livello .stile-binario`). Nomi da confermare con Vale.
const LIVELLI_PILOTA = [
  { id:'principiante',   label:'Principiante',   colore:'var(--prio4)', desc:'Solo i parametri principali: ala, altezze, barre antirollio e molle.' },
  { id:'dilettante',     label:'Dilettante',     colore:'var(--ok)',    desc:'In più freni (ripartizione, ABS) e precarico del differenziale.' },
  { id:'esperto',        label:'Esperto',        colore:'var(--prio2)', desc:'In più ammortizzatori e bumpstop.' },
  { id:'professionista', label:'Professionista', colore:'var(--prio1)', desc:'Tutti i parametri, anche toe, caster, camber e splitter.' }
];
const VELOCITA_CURVA = [
  // `sub` = seconda riga del bottone (la fascia di velocità), senza parentesi
  { id:'bassa', label:'Lenta', sub:'<110 km/h' },
  { id:'media', label:'Media', sub:'110-170 km/h' },
  { id:'alta', label:'Veloce', sub:'>170 km/h' }
];
// nome della fascia di velocità nei testi (riepilogo, chip, report): lenta < 110 km/h, media 110-170, veloce > 170
const NOME_VELOCITA = { bassa:'lenta', media:'media', alta:'veloce' };
const CATEGORIE = [
  { id:'GT2', label:'GT2' },
  { id:'GT3', label:'GT3' },
  { id:'GT4', label:'GT4' }
];
const LIVELLI = ['lieve','media','decisa'];

let state = { problema:null, gruppo:'', fase:null, velocita_curva:'', curva:'', sottocaso:null, pista:'', auto:'', preferenza:'prudente', livello:'professionista', categoria:'GT3',
  setups:{},
  carburante:{ durata:{ h:'', m:'' }, giri:{ n:'' }, giro:{ m:'', s:'', d:'' }, consumo:'' },
  gomme:{ ant_sx:'', ant_dx:'', post_sx:'', post_dx:'' },
  gommeModalita:'base', gommeTipo:'slick',
  gommeAvanzate:{ ant_sx:{o:'',m:'',i:''}, ant_dx:{o:'',m:'',i:''}, post_sx:{o:'',m:'',i:''}, post_dx:{o:'',m:'',i:''} } };
let showResults = false;
// consigli già applicati con il bottone dei click (si azzerano quando cambia la selezione o con "Il problema si ripresenta")
let seguiti = new Set();
let seguitiSig = '';
let limiteAperto = false;        // il gruppo "Già al limite" sta chiuso finché l'utente non lo apre
let facoltativiAperto = false;   // il gruppo "Facoltativi" (priorità 4) sta chiuso finché l'utente non lo apre; si richiude al cambio di selezione
let pannelloSetupAperto = false;
let reportAperto = false;        // il report delle modifiche sta chiuso finché l'utente non lo apre
let avvisiEvidenziati = false;   // pillola «n avvisi» premuta: le righe con una scritta gialla restano in luce, le altre si spengono (si azzera al cambio di selezione)

function loadState(){
  try{
    const saved = JSON.parse(localStorage.getItem('acc-setup-state') || '{}');
    state = Object.assign(state, saved);
    if(!PREFERENZE.some(p => p.id === state.preferenza)) state.preferenza = STILE_PREDEFINITO;   // 'neutro' (tolto) o valore sconosciuto
  }catch(e){ /* niente di salvato, si riparte dai default */ }
}
function saveState(){
  try{ localStorage.setItem('acc-setup-state', JSON.stringify(state)); }catch(e){ /* storage non disponibile, va bene lo stesso */ }
}

function el(tag, cls, text){
  const e = document.createElement(tag);
  if(cls) e.className = cls;
  if(text !== undefined) e.textContent = text;
  return e;
}

