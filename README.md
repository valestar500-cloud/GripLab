# GripLab

**Assistente per il setup di Assetto Corsa Competizione (ACC).** Dici cosa fa l'auto (sottosterzo, sovrasterzo, instabilità…), in quale fase della guida, su quale pista e con quale auto: GripLab ti dà le modifiche di setup **in ordine di priorità**, con la quantità consigliata, invece delle solite liste statiche "se sottosterza, fai X". Se gli dici anche i valori che hai in gioco, i consigli diventano "da 5 a 3 click" e ti avvisa quando un valore è già al limite.

**Demo online:** https://valestar500-cloud.github.io/GripLab/ (l'interfaccia è in italiano)

![GripLab su desktop: scelte a sinistra, consigli per priorità a destra](docs/screenshot-desktop.jpg)

<p align="center"><img src="docs/screenshot-mobile.jpg" alt="GripLab su schermo stretto" width="320"></p>

> Progetto personale in sviluppo, in italiano, non affiliato a Kunos Simulazioni. Priorità e quantità sono stime basate su principi generali di setup, su guide pubbliche e su prove in pista da validare ulteriormente: non sono dati telemetrici ufficiali.

## Cosa fa

**Diagnosi**
- **Sottosterzo e sovrasterzo in curva**: fase (ingresso, apex, uscita) e velocità della curva (lenta, media, veloce) cambiano la lista.
- **Instabilità in frenata, instabile sui cordoli, problemi nel cambio di direzione**: una domanda in più per capire il caso.
- **Temperatura delle gomme**: modalità base (alta/bassa per ruota) e analisi avanzata per le slick (temperature O/M/I per gomma: diagnosi su distribuzione, temperatura assoluta e brake duct).
- **Descrivilo con parole tue**: un campo di testo libero ("in uscita dai tornanti l'auto allarga") riconosce problema, fase, curva e a volte la curva di una pista (alla Roggia…). È un interprete a regole nel JSON: nessun server e nessuna AI.

**Contesto che cambia i consigli**
- **25 piste** con scheda (foto, tracciato animato, livello di ala consigliato, superficie, curve) e **33 auto** (GT2, GT3, GT4) con layout del motore, carattere naturale, avvertenze e parametri non regolabili sulla singola macchina.
- **Livello di pilota** (Principiante → Professionista): ai livelli bassi i consigli mostrano solo i parametri principali, senza i ritocchi di dettaglio.
- **Stile di guida** (da Sicuro ad Aggressivo): sposta le quantità consigliate verso un'auto più stabile o più reattiva.
- **Asciutto o bagnato**, con le finestre di pressione e temperatura.

**I tuoi valori**
- Per le **21 auto con i range compilati** i consigli sono in click e unità reali ("−2 click, −12.600 N/m"), non solo "lieve/media/decisa".
- **Imposti il tuo setup** con gli slider o **carichi il file JSON di ACC** (letto nel browser, non viene inviato da nessuna parte): il consiglio diventa "da X a Y", e i bottoni dei click applicano la modifica al valore.
- **Report delle modifiche**: cosa hai cambiato, da quanto a quanto e perché, copiabile come testo. Puoi anche **scaricare il setup modificato** come file di ACC (da verificare in gioco).
- **Setup salvati**: dopo una modifica puoi salvare il setup (con un nome o come v1, v2…) e tornare indietro più tardi; si salvano nel browser, con auto, pista e condizione.
- **Avvisi**: valori anomali per la pista, parametri al limite, e un avviso quando sposti un solo parametro di molto invece di distribuire la modifica su leve diverse.

Poi: calcolatore del carburante, tema chiaro e scuro automatico, animazioni che rispettano "riduci movimento".

## Come è fatto

HTML, CSS e JavaScript senza framework né build step; l'unica dipendenza esterna sono i Google Fonts.

```
index.html            struttura della pagina
style.css             stile "liquid glass", tema scuro automatico
js/                   la logica, divisa in 11 file caricati in ordine da index.html
  01-stato.js            dati, costanti, stato, utilità
  02-scelte.js           bottoni, condizioni, slider di stile e livello, tendine
  03-schede.js           schede di piste e auto, loghi
  04-motore.js           motore dei consigli e quantità in click
  05-setup-utente.js     setup dell'utente, file di ACC, report
  06-avvisi.js           modifiche a mano, regola del 30%, avvisi
  06b-salvati.js         setup salvati (pillola «Salva setup», elenco, carica)
  07-risultati.js        disegno dei consigli e delle gomme
  08-animazioni.js       passi, render, comparsa dei blocchi
  09-carburante.js       calcolatore, finestre, appunti
  10-chat.js             interprete del testo libero e chat
  11-vetro-e-avvio.js    effetto vetro e avviodata/                 tutta la conoscenza, in JSON
  acc-setup-data.json    consigli, piste, auto, gomme, dizionario dell'interprete
  acc-auto-valori.json   range di click e valori reali per auto
  acc-auto-mappe.json    mappe motore per auto
  acc-curve-piste.json   curve delle piste (nomi, tecnica di guida)
assets/               foto, tracciati, loghi, bandiere
tools/valida_dati.py  controllo automatico dei dati
CLAUDE.md             note di progetto dettagliate (schema dei dati, decisioni, trappole)
```

La conoscenza sta nei JSON: quasi ogni modifica di contenuto si fa lì, senza toccare il codice. Lo schema e le decisioni sono descritti in [`CLAUDE.md`](CLAUDE.md).

### Controllo dei dati

Un refuso in un JSON può rompere una combinazione auto/pista senza che l'interfaccia lo dica, quindi c'è uno script che controlla JSON validi, riferimenti incrociati (auto, piste, fasi, sottocasi), campi e priorità delle azioni, range dei valori e immagini citate dal codice:

```bash
python tools/valida_dati.py
```

Gira anche da solo a ogni push (GitHub Actions, [`valida-dati.yml`](.github/workflows/valida-dati.yml)). Gli errori fanno fallire il controllo, gli avvisi sono cose da guardare.

## Eseguirlo in locale

Serve un piccolo server statico (il caricamento del JSON non funziona aprendo `index.html` con il doppio click):

```bash
python serve.py
# poi apri http://localhost:8000
```

`serve.py` non fa tenere i file in cache al browser, così ogni ricarico mostra l'ultima versione. Va bene anche `python -m http.server 8000` (ricarica con Ctrl+Shift+R se vedi vecchie copie di CSS e JS).

## Pubblicarlo con GitHub Pages

**Settings → Pages → Build and deployment → Deploy from a branch**, branch `main`, cartella `/ (root)`.

## Licenza e materiali di terzi

Il **codice** è sotto licenza MIT, vedi [LICENSE](LICENSE). La licenza **non copre** i materiali in [`assets/`](assets/): foto delle auto e delle piste, loghi delle case e dei marchi, bandiere e le sagome ricavate da essi appartengono ai rispettivi proprietari e sono usati a solo scopo illustrativo in un progetto personale senza fini di lucro. Se sei titolare di un'immagine e vuoi che venga tolta, apri una issue.

I dati di setup non copiano i file di nessun altro: i range dei valori vengono dal gioco e da setup pubblici usati solo per confronto.
