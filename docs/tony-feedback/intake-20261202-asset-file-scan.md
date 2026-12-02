# Import, export e scansione dei file asset · 2 dicembre 2026

Marco ha condiviso i messaggi di Tony delle 10:45 e delle 10:46.
Tony chiede di riunire i due percorsi d’importazione e l’export in
Assets, spostare gli strumenti di supporto in fondo e usare la
dicitura **Scan file**. Gli esempi citati sono un punto finale,
una riga vuota e un duplicato con il numero della riga originale.

La schermata annotata è il riferimento visivo per l’accorpamento della
sezione e la posizione dei controlli. I dati del progetto ritratto
restano nella fonte privata.
SHA-256 `0f7660057076015c89c3e171262a27910faee1dbc8edc8a00f6bd2d97c6b89e9`.

## Consegna

- Assets offre un’unica sezione **Import / export**. La scelta del tipo
  di import rende esplicita la differenza tra aggiornare il registro
  con gli ID esistenti e aggiungere soltanto inventario. Template e
  regole sono raccolti in fondo.
- **Scan file** verifica il contenuto e presenta ubicazione e correzione
  suggerita. Per CSV usa le righe fisiche, per Excel la riga del foglio
  e per i record JSON il percorso del campo. Identificativi duplicati e
  campi obbligatori mancanti bloccano l’importazione. Le righe vuote
  saltate e i punti finali sospetti generano avvisi. La scansione
  conserva il valore originale dei riferimenti con punteggiatura.
- La scansione conduce alla conferma esplicita delle modifiche. I
  controlli di progetto, il registro delle esportazioni e la rimozione
  guidata dei soli batch di inventario conservano i rispettivi flussi.

## Prove

La prova Chrome del CSV sintetico ha segnalato la riga vuota 45, il
duplicato 209 con la prima occorrenza 67 e il punto finale 534. Gli esiti
a 390 px sono leggibili e la scansione bloccata lascia invariata la
versione di progetto. Confermati un aggiornamento e una nuova voce
nel registro, un’aggiunta di inventario e i quattro download. I due
percorsi Excel sono stati verificati con fogli sintetici a righe
sparse. Build e lint completati, con 499 test unitari e database
e 33 test API superati in locale.

Le viste autenticate e gli screenshot usano la demo locale sintetica.
La guida inglese è in `output/pdf/fieldtrack-asset-file-scan-20261202-en.pdf`.
Il manifest, le prove di collaudo e la ricevuta di produzione sono in
`output/tony/asset-file-scan-20261202/`.
