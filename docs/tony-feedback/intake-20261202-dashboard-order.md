# Ordine delle sezioni in Dashboard · 2 dicembre 2026

Marco ha condiviso il messaggio di Tony con l’ordine richiesto per la
Dashboard e una schermata annotata. L’ordine deriva dal messaggio. La
schermata mostra la vista in uso e resta un riferimento visivo privato.
SHA-256 `7cee0210acd6438bef85dcb4ba32b1b2d0bae1b8b6a6386b909434cdc06de502`.

Sotto il nome del progetto, l’Overview presenta **Schedule activities**,
**Asset tag progress**, **Programme curve** e **Issue analysis**. Le date
per livello restano accanto al progresso dei tag su desktop. Il riepilogo
ritardi per area accompagna la curva. BIM e gli altri riepiloghi seguono
l’analisi delle issue, secondo le preferenze e i permessi esistenti.

La gerarchia usa l’ordine del documento su desktop e su mobile. Il cambio
di data nella curva mantiene il proprio stato di interazione separato
dai filtri della Dashboard. Il selettore delle viste e le azioni di
progetto restano in alto.

## Prove

La build, ESLint, 60 test mirati e quattro test API sono passati.
Chrome ha verificato l’ordine visivo e del documento a 1440, 390
e 320 px, i filtri di area e tag, il grafico da tastiera e i collegamenti
a Schedule, curva dettagliata e issue. La prova autenticata usa la
demo locale sintetica. La guida inglese è in `output/pdf/fieldtrack-dashboard-order-20261202-en.pdf`. Le prove
browser, il manifest e la ricevuta di produzione sono in
`output/tony/dashboard-order-20261202/`.
