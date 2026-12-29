#!/usr/bin/env python3
"""Validazione dei dati di GripLab (solo libreria standard di Python, nessuna installazione).

Uso, dalla cartella del progetto:   python tools/valida_dati.py
Esce con codice 1 se trova errori (così la può usare anche GitHub Actions, vedi .github/workflows/valida-dati.yml).

Controlla:
  1. i file JSON sono validi;
  2. i riferimenti incrociati: le auto di acc-auto-valori.json e acc-auto-mappe.json esistono in acc-setup-data.json, le piste citate nelle regole
     e in acc-curve-piste.json esistono, le piste con scheda in script.js esistono;
  3. ogni azione ha i campi giusti (id unico, direzione, quantità, priorità 1-4) e i parametri citati nelle scale di priorità esistono;
  4. i range dei valori delle auto sono coerenti (minimo <= massimo, passo positivo);
  5. i file immagine citati in script.js esistono davvero;
  6. il dizionario dell'interprete cita solo problemi, fasi e sottocasi esistenti.
Gli ERRORI fanno fallire il controllo, gli AVVISI no (sono cose da guardare, non per forza sbagliate).
"""
import json
import re
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
errori, avvisi = [], []
def err(msg): errori.append(msg)
def avv(msg): avvisi.append(msg)

def carica(percorso):
    try:
        return json.loads((RADICE / percorso).read_text(encoding='utf-8'))
    except FileNotFoundError:
        err(f'{percorso}: file mancante'); return None
    except json.JSONDecodeError as e:
        err(f'{percorso}: JSON non valido (riga {e.lineno}, colonna {e.colno}): {e.msg}'); return None

dati = carica('data/acc-setup-data.json')
valori = carica('data/acc-auto-valori.json')
mappe = carica('data/acc-auto-mappe.json')
curve = carica('data/acc-curve-piste.json')
carica('manifest.webmanifest')
if None in (dati, valori, mappe, curve):
    print('\n'.join('ERRORE: ' + e for e in errori)); sys.exit(1)

# la logica è divisa in js/*.js (ex script.js): si controllano tutti i file, nell'ordine di caricamento
script = '\n'.join(f.read_text(encoding='utf-8') for f in sorted((RADICE / 'js').glob('*.js')))

# ---------- insiemi di riferimento ----------
piste = [p['nome'] for p in dati['piste']]
auto_dati = [a['auto'] for a in dati['auto']['note_specifiche']]
fasi_ids = [f['fase'] for f in dati['fasi_curva']]
sottocasi = {k: list(v.keys()) for k, v in dati['sottocasi'].items()}
sintomi = sorted({p['sintomo'] for f in dati['fasi_curva'] for p in f['problemi']})
parametri_valori = set()
for voce in valori['auto'].values():
    parametri_valori.update(voce['parametri'].keys())
def base(p): return re.sub(r'_(ant|post)$', '', p)
parametri_noti = parametri_valori | {base(p) for p in parametri_valori}

# ---------- 2. riferimenti incrociati ----------
def doppioni(lista, cosa):
    visti = set()
    for x in lista:
        if x in visti: err(f'{cosa} duplicato: {x}')
        visti.add(x)
doppioni(piste, 'pista'); doppioni(auto_dati, 'auto in note_specifiche')

for chiave, voce in valori['auto'].items():
    if voce['auto_app'] not in auto_dati:
        (err if voce.get('compilata') else avv)(f"acc-auto-valori.json: «{voce['auto_app']}» ({chiave}) non è tra le auto di acc-setup-data.json (slider e caricamento del setup non funzionerebbero)")
for nome in mappe['auto']:
    if nome not in auto_dati: err(f'acc-auto-mappe.json: «{nome}» non è tra le auto di acc-setup-data.json')
for nome in curve['piste']:
    if nome not in piste: err(f'acc-curve-piste.json: pista «{nome}» non esiste in acc-setup-data.json')
    # tratto = [inizio, fine] in frazioni del giro disegnato nel tracciato.svg (mappa delle curve, js/10b-curve.js)
    for c in curve['piste'][nome].get('curve', []):
        t = c.get('tratto')
        if t is None: continue
        if not (isinstance(t, list) and len(t) == 2 and all(isinstance(x, (int, float)) for x in t) and 0 <= t[0] < t[1] <= 1):
            err(f'acc-curve-piste.json: {nome} · «{c.get("nome")}»: tratto {t} non valido (servono due numeri tra 0 e 1, il primo minore)')

def controlla_piste(elenco, dove):
    for p in elenco or []:
        if p not in piste: err(f'{dove}: pista «{p}» non esiste')
controlla_piste(dati['regola_toe_velocita_punta'].get('piste'), 'regola_toe_velocita_punta.piste')
for r in dati['valori_attesi_pista'].get('regole', []):
    controlla_piste(r.get('piste'), 'valori_attesi_pista')
# limiti per stile di guida (limiti_stile): stili, piste, parametri, soglie e zone del rake
ls = dati.get('limiti_stile')
if ls:
    controlla_piste(ls.get('piste_veloci'), 'limiti_stile.piste_veloci')
    nomi_parametri = set()
    for voce in valori['auto'].values(): nomi_parametri |= set(voce['parametri'])
    ids_ls = set()
    for r in ls.get('regole', []):
        dove = f"limiti_stile/{r.get('id')}"
        if r.get('id') in ids_ls: err(f'{dove}: id duplicato')
        ids_ls.add(r.get('id'))
        if r.get('parametro') not in nomi_parametri: err(f"{dove}: parametro «{r.get('parametro')}» non esiste in acc-auto-valori.json")
        for s in r.get('stili', []):
            if s not in ('sicuro', 'prudente', 'grintoso', 'aggressivo'): err(f'{dove}: stile «{s}» non valido')
        for l in r.get('escludi_layout', []):
            if l not in ('anteriore', 'centrale', 'posteriore'): err(f'{dove}: layout «{l}» non valido')
        if r.get('tipo') == 'rake':
            for l in ('anteriore', 'centrale', 'posteriore'):
                z = r.get('zone', {}).get(l)
                if not z or len(z) != 2 or z[0] > z[1]: err(f'{dove}: zona del rake «{l}» mancante o non valida')
        else:
            mn, mx = r.get('posizione_min'), r.get('posizione_max')
            if mn is None and mx is None: err(f'{dove}: serve posizione_min o posizione_max')
            for v in (mn, mx):
                if v is not None and not 0 <= v <= 1: err(f'{dove}: soglia fuori da 0-1')
            if mn is not None and mx is not None and mn > mx: err(f'{dove}: posizione_min maggiore di posizione_max')
        if r.get('avviso_alla_conferma') and not r.get('nota'): err(f'{dove}: avviso_alla_conferma senza nota')
    for chiave in ('oltre', 'al_limite', 'parziale', 'limite_min', 'limite_max', 'limite_rake'):
        if chiave not in ls.get('testi', {}): err(f'limiti_stile.testi: manca «{chiave}»')
for nota in dati['auto']['note_specifiche']:
    for chiave in ('aero_minimo_per_pista',):
        if isinstance(nota.get(chiave), dict): controlla_piste(nota[chiave].keys(), f"{nota['auto']}.{chiave}")
for nota in dati['auto']['note_specifiche']:
    if nota.get('categoria') not in ('GT2', 'GT3', 'GT4'): err(f"{nota['auto']}: categoria non valida ({nota.get('categoria')})")
    if nota.get('layout') not in ('anteriore', 'centrale', 'posteriore'): err(f"{nota['auto']}: layout non valido ({nota.get('layout')})")

# piste con scheda in script.js (INTERFACCE_PISTA)
blocco = re.search(r'const INTERFACCE_PISTA = \{(.*?)\n\};', script, re.S)
if blocco:
    for nome in re.findall(r"^  '([^']+)': \{", blocco.group(1), re.M):
        if nome not in piste: err(f'js/ INTERFACCE_PISTA: «{nome}» non è una pista di acc-setup-data.json')
    for nome in piste:
        if not re.search(r"^  '" + re.escape(nome) + r"': \{", blocco.group(1), re.M): avv(f'pista «{nome}» senza scheda in INTERFACCE_PISTA (usa la vista normale)')

# ---------- 3. azioni ----------
PERC = ('lieve', 'media', 'decisa')
ids = []
parametri_azioni = set()
def controlla_azione(a, dove):
    for campo in ('id', 'parametro', 'direzione', 'testo', 'percentuale_regolazione'):
        if campo not in a: err(f"{dove}: azione senza «{campo}» ({a.get('id', '?')})")
    ids.append(a.get('id'))
    if a.get('percentuale_regolazione') not in PERC: err(f"{dove}: {a.get('id')}: percentuale_regolazione «{a.get('percentuale_regolazione')}» non valida")
    if a.get('priorita') is not None and a['priorita'] not in (1, 2, 3, 4): err(f"{dove}: {a.get('id')}: priorita {a['priorita']} fuori da 1-4")
    p = a.get('parametro', '')
    if not p.startswith('__'):
        parametri_azioni.add(p)
        if p not in parametri_noti: avv(f"{dove}: {a.get('id')}: parametro «{p}» non c'è in acc-auto-valori.json")
for f in dati['fasi_curva']:
    for pr in f['problemi']:
        dove = f"fasi_curva/{f['fase']}/{pr['sintomo']}"
        for a in pr['azioni']: controlla_azione(a, dove)
        doppioni([x.get('id') for x in pr['azioni'] if x.get('id')], f'id azione in {dove}')
        # le azioni extra di velocità diverse (lenta, media, veloce, senza curva) non compaiono mai insieme: l'id deve essere unico solo dentro base + una velocità
        for vel, lista in (pr.get('azioni_extra_velocita') or {}).items():
            for a in lista: controlla_azione(a, dove + f'/{vel or "senza_curva"}')
            doppioni([x.get('id') for x in pr['azioni'] + lista if x.get('id')], f'id azione in {dove}/{vel or "senza_curva"}')
        for liv in pr.get('priorita_parametri') or []:
            for p in (liv if isinstance(liv, list) else liv.get('parametri', [])):
                if isinstance(p, str) and p not in parametri_azioni and base(p) not in parametri_azioni:
                    pass  # controllato sotto, quando tutte le azioni sono note
for chiave, casi in dati['sottocasi'].items():
    for caso, c in casi.items():
        for a in c.get('azioni', []): controlla_azione(a, f'sottocasi/{chiave}/{caso}')
        doppioni([x.get('id') for x in c.get('azioni', []) if x.get('id')], f'id azione in sottocasi/{chiave}/{caso}')
        red = c.get('redirect')
        if red:
            if red.get('problema') not in {x for x in ['sottosterzo_curva', 'sovrasterzo_curva', 'instabilita_frenata', 'instabile_sui_cordoli', 'fatica_cambio_direzione', 'temperatura_gomme']}: err(f"sottocasi/{chiave}/{caso}: redirect a problema sconosciuto «{red.get('problema')}»")
            if red.get('fase') and red['fase'] not in fasi_ids: err(f"sottocasi/{chiave}/{caso}: redirect a fase sconosciuta «{red['fase']}»")
for a in dati['regola_toe_velocita_punta'].get('azioni', []) if isinstance(dati['regola_toe_velocita_punta'].get('azioni'), list) else []:
    pass

# parametri citati nelle scale di priorità ma senza nessuna azione (probabile refuso)
def parametri_scala(scala):
    out = set()
    if isinstance(scala, list):
        for liv in scala:
            elenco = liv if isinstance(liv, list) else (liv.get('parametri') if isinstance(liv, dict) else None)
            for p in elenco or []:
                out.add(p['parametro'] if isinstance(p, dict) else p)
    return out
tutti_noti = parametri_azioni | {base(p) for p in parametri_azioni}
def controlla_scala(scala, dove):
    for p in parametri_scala(scala):
        if isinstance(p, str) and not p.startswith('__') and p not in tutti_noti and base(p) not in tutti_noti and p not in parametri_noti:
            avv(f'{dove}: la scala di priorità cita «{p}», che non è il parametro di nessuna azione')
for f in dati['fasi_curva']:
    for pr in f['problemi']:
        controlla_scala(pr.get('priorita_parametri'), f"fasi_curva/{f['fase']}/{pr['sintomo']}")
for chiave, casi in dati['sottocasi'].items():
    for caso, c in casi.items(): controlla_scala(c.get('priorita_parametri'), f'sottocasi/{chiave}/{caso}')

# parametri_non_disponibili: nomi noti
for nota in dati['auto']['note_specifiche']:
    for p in nota.get('parametri_non_disponibili') or []:
        if p not in parametri_noti and p not in parametri_azioni and p not in ('tc', 'abs', 'splitter_ant'): avv(f"{nota['auto']}: parametri_non_disponibili cita «{p}», nome sconosciuto")

# ---------- 4. range dei valori ----------
for chiave, voce in valori['auto'].items():
    for nome, q in voce['parametri'].items():
        if q.get('non_disponibile'): continue
        mn, mx = q.get('indice_min'), q.get('indice_max')
        if q.get('compilato') and (mn is None or mx is None): err(f'acc-auto-valori.json: {chiave}/{nome}: compilato ma senza indice_min/indice_max'); continue
        if mn is not None and mx is not None and mn > mx: err(f'acc-auto-valori.json: {chiave}/{nome}: indice_min {mn} > indice_max {mx}')
        if q.get('passo') is not None and not q['passo'] > 0: err(f'acc-auto-valori.json: {chiave}/{nome}: passo non positivo')
        if q.get('range_utile'):
            r = q['range_utile']
            if r.get('valore_min') is not None and r.get('valore_max') is not None and r['valore_min'] > r['valore_max']: err(f'acc-auto-valori.json: {chiave}/{nome}: range_utile al contrario')

# ---------- 5. immagini citate nel codice (js/) ----------
for percorso in sorted(set(re.findall(r"['\"`](assets/[^'\"`+$]*?\.[A-Za-z0-9]{2,4})['\"`]", script))):
    if not (RADICE / percorso).exists(): err(f'il codice in js/ cita «{percorso}», che non esiste')
loghi = re.search(r'const LOGHI_MARCHE = \[(.*?)\n\];', script, re.S)
if loghi:
    for file in re.findall(r"\],\s*'([^']+\.(?:svg|png|webp|jpg))'", loghi.group(1)) + re.findall(r"/,\s*'([^']+\.(?:svg|png|webp|jpg))'", loghi.group(1)):
        if not (RADICE / 'assets' / file).exists(): err(f'LOGHI_MARCHE: assets/{file} non esiste')
for percorso in sorted(set(re.findall(r'(?:src|href)="(assets/[^"]+)"', (RADICE / 'index.html').read_text(encoding='utf-8')))):
    if not (RADICE / percorso).exists(): err(f'index.html cita «{percorso}», che non esiste')

# ---------- 6. dizionario dell'interprete ----------
it = dati['interprete_testo']
problemi_ids = {'sottosterzo_curva', 'sovrasterzo_curva', 'instabilita_frenata', 'instabile_sui_cordoli', 'fatica_cambio_direzione', 'temperatura_gomme'}
for p in it['problemi']:
    if p not in problemi_ids: err(f'interprete_testo.problemi: «{p}» non è un problema')
for f in it['fasi']:
    if f not in fasi_ids: err(f'interprete_testo.fasi: «{f}» non è una fase')
for chiave, casi in it['sottocasi'].items():
    if chiave not in sottocasi: err(f'interprete_testo.sottocasi: «{chiave}» non esiste')
    else:
        for caso in casi:
            if caso not in sottocasi[chiave]: err(f'interprete_testo.sottocasi.{chiave}: caso «{caso}» non esiste')

# ---------- esito ----------
for a in avvisi: print('avviso:', a)
for e in errori: print('ERRORE:', e)
print(f'\n{len(errori)} errori, {len(avvisi)} avvisi')
sys.exit(1 if errori else 0)
