# Riquadri Dashboard e matrice Tag · 2 dicembre 2026

Marco ha autorizzato l’implementazione e una deroga alla soglia di utilizzo
per questo lotto. La tabella di Closeout Tracker indica la struttura
asset × checklist. Lo schizzo Dashboard indica la navigazione per livello
e L6 condizionale. Gli originali sono riferimenti privati.

- Tabella, SHA-256 `ec047bc0bd8f8a0ae508681484bcebabfb9a2e19af2ddc3172f545d009f78ff9`.
- Schizzo, SHA-256 `cea8adf4b00adfe41a3637ce353388c1575468738942bd8e3180d2b275d87b74`.

La sezione **Asset tag progress** mostra un riquadro per ogni livello attivo.
Il dato sintetico è la quota di tag approvati sul totale applicabile al
livello. Senza tag applicabili il riquadro mostra un trattino. Con accesso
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
