# Avanzamento documentale per tag, asset e attività · 2 dicembre 2026

Marco ha condiviso una richiesta di Tony per configurare i documenti richiesti
nei tag L1–L5, usarne i titoli nelle colonne del report, registrare invio e
approvazione e mostrare l'avanzamento nel registro, nella scheda dell'asset e
nelle attività collegate.

Il riferimento privato è `CHP-3 Phase 2_3 CX Tracker Template  L2.xlsx`
(SHA-256 `e64d6313068af1e64b5a00dbc57beda16988864f5c2ae61346f0a534a958c886`).
Il foglio `CHP-3 Phase 2_3 CX Tracker 26-1` contiene 17 intestazioni L2
in `B1:R1` e 11 intestazioni L3 in `X1:AH1`. I campi successivi di
date, note, vincoli e montaggio restano metadati distinti. I livelli
dell'outline mostrano la struttura dei gruppi. Le intestazioni sono
disponibili come preset espliciti in Admin. Le righe di progetto, le
spunte e i gruppi operativi dell'Excel restano nella fonte privata.

## Regole di avanzamento

- Ogni voce richiesta applicabile ha lo stesso peso. L'approvazione vale
  un'unità, la revisione aperta mezza e le voci mancanti o restituite zero.
  La percentuale è arrotondata per eccesso allo 0–99% finché rimangono
  richieste aperte. Tutti gli elementi approvati valgono 100%.
- Le voci facoltative, fuori fase e le N/A approvate sono escluse dal
  denominatore. Se il denominatore è vuoto, il report indica che non ci
  sono documenti richiesti. Le richieste N/A in revisione hanno metà
  peso fino alla decisione.
- L'indicazione esplicita di Tony sul mezzo peso prevale sugli esempi
  numerici incompatibili. Quattro approvati e tre in revisione su dieci
  danno 55%, uno e due su cinque danno 40%, due e due su sette danno 43%.
- In Assets un gruppo somma i conteggi propri e dei discendenti collegati
  tramite gli ID già registrati. Il report apre lo stesso perimetro.
  Il Working Schedule usa i collegamenti espliciti attività-asset e
  attività-livello, comprese le sostituzioni o rimozioni dei link
  principali nel Working Schedule. Conserva l'avanzamento sorgente e
  il calcolo esistente dei passi in Original P6.
- L'approvazione documentale registra una decisione sulla singola
  evidenza. La firma e l'approvazione formale del tag seguono il loro iter.

## Prove e consegna

La demo ha verificato invio da task assegnato, revisione, collegamento allo
step dal report, colonne facoltative e custom, dati di fase e rollup del
gruppo. Un gruppo con 15 requisiti risulta al 50%. Le attività Working
e Original P6 sono state confrontate per ID e date.

Le viste autenticate e gli screenshot usano la demo locale sintetica.
La guida inglese di cinque pagine e il manifest delle prove si trovano rispettivamente
in `output/pdf/fieldtrack-document-progress-20261202-en.pdf` e
`output/tony/document-progress-20261202/`. La verifica dell'alias di
produzione viene registrata separatamente nella stessa cartella.
