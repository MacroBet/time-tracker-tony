# Creazione di una riga nello Schedule · 2 dicembre 2026

Marco ha condiviso il riscontro di Tony sulla nuova attività nello Schedule.
Il messaggio chiede una nota facoltativa, errori visibili e un passaggio
chiaro tra bozza e creazione. La schermata mostra il dialogo aperto dalla
vista Linked activity e resta una fonte visiva privata.
SHA-256 `491ad61cf6811fa5bc15a5f744a3e834afb7b7a440d40896b56e8b26fcd30e3c`.

## Riproduzione e modifica

Nella demo sintetica precedente, la nota breve veniva bloccata dal campo
prima di inviare la richiesta. L’anteprima riuscita lasciava il pulsante di
salvataggio sotto la parte visibile del dialogo. Anche dopo aver salvato,
il filtro dell’attività collegata escludeva la nuova riga. Aprendo lo
Schedule completo, la riga salvata risultava presente.

- **Add activity** apre una bozza con nota facoltativa, senza lunghezza
  minima. **Review activity** mostra codice e date calcolate senza salvare.
  **Back to draft** permette di correggere i dati già inseriti.
- Gli errori della bozza o del salvataggio sono mostrati in cima al
  dialogo e ricevono il focus. La verifica degli ID duplicati e della
  versione protegge la creazione da modifiche concorrenti.
- **Create activity** salva una sola riga e apre lo Schedule sulla nuova
  attività. La cronologia **Changes** registra autore e data, con la nota
  immessa o il motivo automatico di creazione.

## Prove

Chrome ha verificato la nota vuota e quella di una parola, la bozza
senza scritture, l’errore per un duplicato, il nuovo tentativo dopo un
errore simulato, la riga in Schedule e la voce in Changes. Modulo e
revisione verificati anche a 390 px. Build, TypeScript ed ESLint
completati, con 499 test unitari e database e 33 test API superati.

La verifica autenticata usa la demo locale sintetica. La guida inglese è in `output/pdf/fieldtrack-schedule-creation-20261202-en.pdf`. Le prove,
il manifest e la ricevuta di produzione sono in
`output/tony/schedule-creation-20261202/`.
