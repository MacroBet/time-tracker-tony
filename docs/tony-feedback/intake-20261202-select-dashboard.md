# Selettori e apertura del cruscotto · 2 dicembre 2026

Marco ha segnalato di nuovo il tempo di apertura della dashboard autenticata e ha chiesto selettori shadcn in tutta la piattaforma. La versione di confronto è `6cefbeb12e4c7379c04e613416ca6dc782ddb24b`.

## Interazione

L'inventario iniziale ha individuato 109 selettori HTML in 37 componenti. Ora i menu usano shadcn con Radix Select e, sopra 64 opzioni, un popover ricercabile per nome o identificativo. Il menu presenta al massimo 40 risultati per pagina. Le scelte restano disponibili tramite ricerca, navigazione per pagina, Home ed End. I form conservano valori vuoti, stato disabilitato, valori iniziali e validazione del browser. Il controllo nativo interno espone il singolo valore selezionato al form. [shadcn Select](https://ui.shadcn.com/docs/components/radix/select) · [Radix Select](https://www.radix-ui.com/primitives/docs/components/select)

Le prove locali comprendono scrittura rapida seguita da Invio, focus dopo Escape, cambio progetto, menu Area su telefono, inserimento e reset dei campi commissioning e ricerca nell'elenco da 11.510 asset. Il Gantt è stato verificato su desktop e telefono con scala, raggruppamento, conferma con anteprima e ritorno al controllo di origine.

## Dati e caricamento

Il vecchio ingresso caricava i registri di più progetti autorizzati. Con la sola preferenza del browser poteva comparire il totale del progetto predefinito prima di quello richiesto. Ora la rotta risolve la preferenza nel contesto dell'account e conferma l'appartenenza al progetto sul server. L'apertura prepara le metriche e la directory con i dati del progetto selezionato. Il registro Schedule rimane sul server fino all'apertura dei dettagli che lo richiedono. Durante la lettura del cruscotto i link verso altri moduli attendono la navigazione dell'utente. La sessione, la versione e le autorizzazioni vengono ricontrollate anche ai rinnovi.

Il filtro Area usa i conteggi della stessa revisione già visibile. Per oltre 128 gruppi il server fornisce il riepilogo dell'area su richiesta. I gruppi comprendono le attività prive di area e quelle associate a più aree. Le date del programma e la curva del progetto conservano il proprio ambito. L'aggregazione della curva storica dei tag somma gli eventi per data in un passaggio.

## Misure e prove

Chrome locale, build di produzione, CPU rallentata 4×, latenza 150 ms, ricezione 1,6 Mbit/s. Stesso account demo e stessi due progetti sintetici nelle due versioni. Il progetto selezionato comprende 11.510 attività Schedule e 1.354 asset, il secondo 11.000 attività e 1.250 asset. I tempi del primo numero corretto e del comando Area effettivamente funzionante sono misurati separatamente. Le ricevute private sono in `output/tony/select-speed-20261202/`.

Prima della pubblicazione Vercel riportava 5.132,25 ms di durata media della funzione per le risposte HTTP 200 di `/overview` nella finestra osservata. Questa misura comprende solo il lavoro della funzione. Il tempo fino all'interazione dopo un accesso reale dipende anche dal dispositivo e dalla rete.

La regressione sui permessi è coperta da PostgreSQL locale e dalle normali API. In Chrome sono stati verificati cambio progetto ricco/vuoto, preferenza obsoleta, collegamento esplicito a progetto inaccessibile, singola richiesta dei dettagli, aggiornamento condizionale 304 e ritorno al login dopo fine sessione.

Quattro prove per percorso e versione (40 in totale), ordine alternato. Mediane in secondi. Il comando verificato apre il confronto «Overdue by area» con sei destinazioni corrette.

| Percorso | KPI prima | KPI dopo | Confronto aree prima | Confronto aree dopo |
| --- | ---: | ---: | ---: | ---: |
| Dal clic su Accedi | 3,73 | 1,14 | 4,02 | 1,72 |
| Apertura con progetto ricordato | 4,39 | 1,32 | 4,73 | 2,73 |
| Prima apertura con la vecchia preferenza del browser | 4,44 | 1,58 | 4,77 | 3,34 |
| Link diretto al progetto | 1,57 | 1,36 | 4,52 | 2,72 |
| Rientro dal registro task | 0,41 | 0,42 | 0,65 | 0,68 |

Il documento del progetto ricordato è passato da 286.642 a 34.946 byte gzip. Nei sei secondi successivi alla comparsa dei KPI, Chrome ha registrato zero letture speculative dei registri a 1366 e 390 px. Prima il progetto predefinito compariva in tutti i 12 ingressi da login, apertura ricordata o preferenza legacy. Dopo la correzione il progetto e i totali erano corretti fin dal primo dato visibile in tutti i 20 ingressi misurati.

Le due correzioni finali di tastiera e feedback durante la navigazione sono state verificate anche nel browser. Il collaudo ha superato 472 test unitari/database e 30 test API, oltre a TypeScript, lint e build di produzione. La guida inglese illustra i risultati e le funzioni con dati sintetici. Il manifest delle sette pagine si trova nella cartella privata delle prove.

Sul cruscotto aperto, la selezione di Cooling plant da tastiera è passata da 281 a 70 ms. Tutte le prove hanno verificato 271 attività, 90 completate e 181 in ritardo, insieme agli URL dei tre collegamenti. Le richieste al registro per questo gesto sono passate da una a zero.

Nel confronto isolato su PostgreSQL locale (PGlite con migrazioni del progetto), otto coppie hanno dato 87,08 → 44,19 ms mediani per query e deserializzazione del driver, da due statement a uno e da 6.209.320 a 2.155.339 byte. La misura esclude autenticazione e rete. Il PDF inglese è `output/pdf/fieldtrack-selection-and-loading-en.pdf`. La ricevuta del rilascio, con commit, ID del deployment e alias, è conservata in `output/tony/select-speed-20261202/release.private.json`.
