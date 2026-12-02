# Selezione dei tag e checklist operative · 2 dicembre 2026

Marco ha chiesto di applicare il nuovo feedback di Tony. Dal registro si
selezionano asset e livelli con caselle di spunta, poi si creano i task
collegati. Il contenuto di ciascun tag offre una lista di attività standard,
incluse prove e documenti, e permette di aggiungere attività personalizzate.
Tony cita L2 come esempio.

Il PDF privato `CHP-3 Phase 2_3 CX Tracker Green Tags for Review 02-12-26.pdf`
è un riferimento visivo. La pagina A3 mostra 31 asset, le colonne con i
prerequisiti L3 e una casella separata per il tag installato. Le celle
distinguono spunta, attività aperta e N/A. I dati del tracker restano nel file
originale e la corrispondenza colore-livello resta configurabile per progetto.
SHA-256 dell'originale
`65c83ab8ff380812f71f42b95f6101d07d10f2ae0b9b1f6ff79be2b6f259dd21`.

## Comportamento

- In Assets si possono spuntare le singole celle dei livelli oppure
  selezionare più righe e aggiungere i livelli in blocco. L'anteprima elenca
  i destinatari, i task nuovi e quelli esistenti, i requisiti aggiunti e i
  documenti esclusi in base alla fase. Il salvataggio con motivazione crea
  un task Pending per ogni nuova coppia asset-livello. I passi operativi
  vivono nella checklist collegata al task.
- Nel test sheet del singolo tag si possono aggiungere i passi pubblicati
  dal progetto, i requisiti documentali applicabili alla fase e i task
  personalizzati. Il livello L2 usa i 17 passi iniziali se il progetto non
  ha pubblicato un template L2. I passi selezionati entrano aperti, pronti
  per la registrazione di esito ed evidenza nella checksheet.
- Le checklist RACI si amministrano da Equipment RACI. I requisiti già
  firmati e i tag chiusi o approvati sono protetti. Le aggiunte a una
  checklist modificabile conservano le risposte già registrate. La
  checksheet indica quando contiene voci selezionate per il singolo tag
  e conserva la revisione del modello di partenza.

## Collaudo e consegna

In Chrome desktop e mobile sono state verificate creazione per singolo
asset e in blocco, visibilità dei task salvati, filtro documentale per fase,
attività personalizzate ed esiti conservati dopo un'aggiunta. Le prove API
e PostgreSQL locale coprono il perimetro di progetto, l'anteprima senza
scritture, i conflitti, l'idempotenza e il rollback. Nessuna migrazione.

Le viste autenticate e gli screenshot usano la demo locale sintetica. La
guida inglese di quattro pagine e il manifest privato si trovano in
`output/pdf/fieldtrack-tag-checklists-20261202-en.pdf` e
`output/tony/tag-checklists-20261202/`. La verifica dell'alias di produzione
ha una ricevuta separata nella stessa cartella.
