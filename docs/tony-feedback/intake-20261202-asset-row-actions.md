# Azioni e ricerca nel registro Assets · 2 dicembre 2026

Marco ha condiviso il messaggio di Tony con tre richieste. Il menu a tre
puntini va prima dell’asset. La ricerca deve trovare l’attrezzatura per
tipo, per esempio «chillers». L’intestazione deve leggere **Asset ID**.
La schermata annotata è un riferimento visivo privato.
SHA-256 `7aea29f60a5eb739a43ae14ddc6ab7f9dbd6e929a363f89884acb54a231bc5df`.

Il menu precede il nome della riga anche su mobile. Contiene **Open asset**,
**Edit asset**, **Copy tags**, **Add tag tasks**, **Duplicate asset** e
**Review deletion**. Le azioni usano gli stessi permessi e controlli dei
rispettivi percorsi. Il nome continua ad aprire la scheda.

**Asset ID** mostra l’identificativo del cliente quando presente e usa
altrimenti l’ID FieldTrack dell’asset. La ricerca riconosce nome, ID e tipo
di attrezzatura. «Chillers» trova anche i tipi registrati al singolare,
come «Chiller» e «Air-Cooled Chiller». Si può restringere il risultato
con Area e Phase e scegliere la riga desiderata.

## Prove

Chrome ha verificato la ricerca su 54 asset sintetici, inclusi una
seconda pagina e l’isolamento da un altro progetto. Provati i filtri
Area e Phase, entrambe le forme dell’ID, le azioni di riga e il menu
a 390 px. Build, TypeScript ed ESLint passati, con dieci test mirati
e tre test API superati. La guida inglese è in `output/pdf/fieldtrack-asset-row-actions-20261202-en.pdf`. Le prove,
il manifest e la ricevuta di produzione sono in
`output/tony/asset-row-actions-20261202/`.
