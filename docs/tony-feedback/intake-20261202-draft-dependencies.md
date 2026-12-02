# Dipendenze della bozza nello Schedule · 2 dicembre 2026

Marco ha condiviso il messaggio di Tony sulla sezione Dependencies della
nuova attività. Il messaggio chiede di aggiungere predecessori e
successori nello stesso punto e scegliere il lag nell’editor dopo la
creazione. La schermata della sezione precedente è un riferimento
visivo privato.
SHA-256 `da9576488119c01901d6107210af445f03e6d8922fc301c6493a43d5a2bd60fe`.

## Comportamento

Nel modulo gestito **Add activity**, la sezione **Dependencies** offre
**Add predecessor** e **Add successor**. L’anteprima mostra i riferimenti
scelti e le date calcolate. I collegamenti sono finish-to-start e la
creazione li salva con lag zero. Dopo il salvataggio, **Edit** nello
Schedule consente di cambiare i collegamenti e il lag in giorni lavorativi.

La conferma registra l’attività e i collegamenti nello stesso aggiornamento
versionato. Il ricalcolo usa il calendario dello Schedule e conserva le
baseline esistenti. Si usano gli ID del registro gestito. I controlli
segnalano duplicati, riferimenti non disponibili e cicli.

## Prove

Chrome ha verificato la scelta nelle due direzioni, il rifiuto di un
ciclo, l’anteprima senza scritture e una singola creazione. Nel progetto
sintetico il successore passava al 7 dicembre e poi al 9 dicembre
con due giorni di lag, conservando la baseline del 3 dicembre e il
predecessore indipendente. Verificata anche la vista a 390 px.

Build, TypeScript ed ESLint completati, con 501 test unitari e database
e 34 test API superati. La guida inglese è in `output/pdf/fieldtrack-draft-dependencies-20261202-en.pdf`. Le prove,
il manifest e la ricevuta di produzione sono in
`output/tony/draft-dependencies-20261202/`.
