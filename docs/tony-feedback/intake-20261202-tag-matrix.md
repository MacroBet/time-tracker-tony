# Riquadri Dashboard e matrice Tag · 2 dicembre 2026

Marco ha autorizzato l’implementazione e una deroga alla soglia di utilizzo
per questo lotto. La tabella di Closeout Tracker indica la struttura
asset × checklist. Lo schizzo Dashboard indica la navigazione per livello
e L6 condizionale. Gli originali sono riferimenti privati.

- Tabella, SHA-256 `ec047bc0bd8f8a0ae508681484bcebabfb9a2e19af2ddc3172f545d009f78ff9`.
- Schizzo, SHA-256 `cea8adf4b00adfe41a3637ce353388c1575468738942bd8e3180d2b275d87b74`.

La sezione **Asset tag progress** mostra un riquadro per ogni livello attivo.
Nella prima consegna il riquadro mostrava la quota di tag approvati sul
totale applicabile. Con accesso
ai report, il riquadro apre la pagina Tag sul livello selezionato con i
filtri della Dashboard. Restano disponibili la distribuzione e i conteggi.
La progressione dei documenti conserva il credito parziale per le voci
in revisione.

La pagina Tag accosta gli asset applicabili e le voci di checklist del
livello. Le colonne includono documenti configurati, prove registrate e
voci personalizzate. Ogni cella attiva mostra il dettaglio della voce,
con risposta e revisione quando disponibili. Il collegamento alla voce
del checksheet rispetta l’accesso a Commissioning. Su telefono le righe
si espandono per mostrare le voci dell’asset. **Tag summary** conserva il
report con esportazione CSV.

## Prove

Chrome ha verificato la navigazione Dashboard → Tag, L6 acceso e spento,
gli stati delle celle, il dettaglio della singola voce e il collegamento
diretto alla voce del checksheet anche per un foglio importato. I test su
progetti sintetici locali coprono desktop e telefono. La suite conta
502 test unitari e 6 test API mirati superati. TypeScript, lint e build
di produzione sono passati.

La guida inglese di due pagine si trova in
`output/pdf/fieldtrack-tag-matrix-20261202-en.pdf`. Entrambe le pagine
sono state renderizzate e controllate. Prove, manifest, e ricevuta della
verifica della pubblicazione sono in `output/tony/tag-matrix-20261202/`.
Le viste autenticate sono state collaudate nella demo locale.

## Correzione del calcolo dei riquadri

Marco ha confermato che la percentuale del riquadro misura il lavoro delle
checklist del livello. Somma le voci richieste degli asset applicabili che
rispettano i filtri. Ogni approvazione registrata vale una voce e ogni voce
in revisione vale mezza voce. Il rapporto sul totale delle voci richieste
si arrotonda per eccesso al punto percentuale. Il riquadro mostra anche i
tre conteggi che spiegano la percentuale. Zero voci richieste produce un
trattino.

Il conteggio usa i requisiti documentali configurati per la fase e i
requisiti delle checklist salvate. Le voci facoltative e quelle riconosciute
come non applicabili sono escluse. Le schede **Distribution** e **Counts**
continuano a mostrare le metriche basate sui tag e le prove passate.

Verificati 37 test unitari mirati, 4 test API, lint, TypeScript e build di
produzione. In Chrome su demo sintetica, una voce approvata e una in
revisione su 13 producono 12%. Con il filtro dell’area le stesse due voci
su 5 producono 30%. La guida inglese aggiornata si trova in
`output/pdf/fieldtrack-tag-card-progress-20261202-en.pdf`. Entrambe le pagine
sono state renderizzate e controllate. Prove, manifest e ricevuta della
verifica della pubblicazione sono in `output/tony/tag-card-progress-20261202/`.
