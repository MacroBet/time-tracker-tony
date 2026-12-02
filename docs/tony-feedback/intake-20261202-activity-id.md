# Activity ID modificabile nel setup · 2 dicembre 2026

Marco ha chiesto di poter modificare l’Activity ID. La schermata mostra
il modulo della prima attività, mentre il messaggio specifica la
modifica richiesta. La schermata rimane un riferimento visivo privato.
SHA-256 `23f244b711d36837fc76763ae240c419b4c5388a5bf38f519b1b2956bcedd408`.

Il modulo della prima attività propone l’ID automatico in un campo
modificabile. Lasciare il campo vuoto usa la proposta automatica.
L’anteprima mostra il codice scelto e permette di tornare al modulo
per modificarlo mantenendo nome e date. La conferma usa il codice
mostrato e la stessa versione di progetto dell’anteprima.

Il percorso di creazione controlla gli ID già usati nella pianificazione
interna, nelle aggiunte del Working Schedule e nel P6 di origine. Il
confronto ignora maiuscole e minuscole. Un duplicato richiede un altro
codice. L’operazione crea una nuova attività con il codice scelto.

## Prove

In Chrome, la verifica autenticata con dati sintetici ha seguito un ID
personalizzato dall’anteprima al report e al Working Schedule. Passati
anche il ritorno alla modifica mantenendo nome e date, il ripristino
della proposta automatica, il modulo a 390 px, 499 test unitari e
database e sei test API mirati.

La prima build Vercel ha rilevato un errore di inferenza TypeScript
nel test dei duplicati. La correzione è verificata con il typecheck
della revisione completa.

La guida inglese è in `output/pdf/fieldtrack-activity-id-20261202-en.pdf`. Le prove,
il manifest e la ricevuta di produzione sono in
`output/tony/activity-id-20261202/`.
