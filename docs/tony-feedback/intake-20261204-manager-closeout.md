# Dashboard per il manager e registri di dettaglio

Il 4 dicembre Marco ha chiesto di applicare i messaggi di Tony delle 20:09–20:24 e i quattro riferimenti inviati subito dopo. Tony ha approvato le barre dei tag e ha illustrato il registro per tipo di attrezzatura, la testata Project Control, gli otto pulsanti, la mini curva e il riquadro delle cinque priorità. Le immagini originali e le prove dei collaudi sono conservate fuori da Git.

## Dalla dashboard al dato

| Cosa vuole vedere il manager | Dove lo trova |
| --- | --- |
| Avanzamento | Progress mostra la percentuale di attività con fine effettiva registrata alla data di riferimento. Ogni attività ha lo stesso peso. La mini curva confronta pianificato e consuntivo. Un tocco apre il grafico completo per leggere date e percentuali. |
| Budget | Il riquadro mostra il costo effettivo cumulato sul budget approvato. Apre Financials con data e valuta del progetto. Il controllo rispetta i permessi sui dati economici e segnala le cifre mancanti. |
| Risorse | Resources conta i membri assegnati al progetto visibili all'utente. Il numero apre l'elenco delle stesse persone con ruolo, azienda e, per chi vede le attività, numero di incarichi aperti. |
| Ritardi del programma | Il conteggio in testata indica le attività aperte con fine precedente alla data di riferimento. Si apre l'esatto elenco delle attività scadute. |
| Numero e gravità dei rischi | Risks conta i rischi aperti e mostra la classe più alta tra quelli valutati. Probabilità e impatto assumono valori da 1 a 3. Il prodotto 1–2 è Low, 3–4 Medium e 6–9 High. La sintesi distingue rischi non valutati, valutazione parziale e nessun rischio aperto. |
| Cinque priorità | Il riquadro riunisce i rischi aperti e gli issue operativi aperti che l'utente può consultare. I rischi High, Medium e Low corrispondono, ai fini dell'ordine, a P1, P3 e P5. A parità di gravità precede la scadenza più vicina. Gli elementi privi di valutazione seguono gli altri. Ogni riga apre la fonte. I due registri completi restano raggiungibili. |
| Tag di un colore o aperti per una persona | La dashboard mantiene le barre con il colore esatto configurato in Admin. Ogni barra apre il registro filtrato per livello. I conteggi per colore o persona fanno aprire le righe corrispondenti. L'assegnatario è quello dell'attività tag. |
| Tutti gli asset di un tipo | Assets apre i tipi presenti nel progetto. Si espande un tipo per vedere ID, posizione e stato delle singole attrezzature. Details apre il record, le checklist e gli allegati disponibili secondo i permessi. |
| Accesso alle altre viste | Otto pulsanti aprono Dashboard, Programme, Resources, Financials, Risks, Projects, Users e Admin secondo i permessi. Projects mostra i progetti assegnati. Users apre il team filtrato sul progetto. La testata usa lo stato effettivo di connessione e aggiornamento. Il navy è il colore base su sfondo bianco, con smeraldo e arancione per gli accenti. |

## Registri, configurazione e assistente

Tags apre un registro distinto da Assets. Ogni riga riguarda un asset e un livello richiesto. Il riepilogo e l'elenco evidenziano Not started, Started, In progress e Approved. La voce separata per i dati mancanti evita di assegnare uno stato per deduzione. I filtri per livello, colore, stato e assegnatario conservano il contesto del progetto. Dal tag si può verificare la checklist del singolo asset.

Admin presenta una voce e un pulsante Details per ciascuna area. I dati progetto, la lista asset, i colori e i requisiti dei livelli si modificano nei rispettivi moduli esistenti. I collegamenti precedenti alle impostazioni continuano a funzionare.

L'assistente riconosce le domande sui conteggi e le richieste esplicite di apertura. Ad esempio, “How many yellow tags?”, “How many open tags does Lewis Tucker have?”, “Open L2 tag details” e “Open assets by type” usano i registri autorizzati del progetto. Le richieste funzionano nell'app senza chiamare un servizio AI.

## Verifiche e consegna

- In due progetti sintetici locali, il filtro giallo ha restituito sei righe distribuite su due livelli, cinque aperte. La domanda su Lewis Tucker ha restituito 22 tag aperti su 27 assegnati. Entrambe le risposte hanno riaperto le righe corrispondenti.
- Il registro asset ha mostrato sette tipi per 28 asset, quattro Air handling unit e dieci asset visibili al profilo worker. Verificati apertura record, checklist e allegato, paginazione su 1.354 asset, filtri e rifiuto di un progetto estraneo.
- A Riverside, otto attività hanno prodotto il 75% pianificato e il 50% effettivo. Il riquadro ha mostrato i primi cinque di sette rischi e issue aperti. In Chrome sono stati verificati i collegamenti ai record, l'ispezione del grafico con tastiera e tocco e le serie con valore zero, copertura parziale o dati assenti.
- Nella demo Northbank la pagina Resources ha mostrato sette membri con un conteggio delle attività aperte verificato persona per persona. Projects ha mostrato i tre progetti del manager. I collaudi includono il filtro di Users, gli accessi per ruolo e i colori delle barre rispetto ai valori salvati in Admin. [Ricevute locali e verifica dell'alias di produzione](../../output/tony/manager-closeout-20261204/)
- Un errore temporaneo simulato durante il refresh ha prodotto lo stato Unavailable. Dopo il ripristino si è tornati a Ready. È stata verificata anche la transizione Offline. La sintesi è stata misurata in Chrome, inclusi telefono da 320 × 640, telefono orizzontale da 844 × 390, tablet e desktop.
- Il candidato ha superato 536 test unitari e PGlite, 35 test API su una build locale isolata, TypeScript, ESLint e build di produzione. Le prove autenticate coprono dieci dimensioni di schermo. La ricevuta del rilascio identifica il commit servito dall'alias e i controlli HTTP anonimi in produzione.

La guida destinata a Tony contiene sedici dettagli della demo sintetica locale, su cinque pagine renderizzate e controllate. Nessun dato di progetto è stato scritto in produzione. [Guida inglese per Tony](../../output/pdf/fieldtrack-manager-dashboard-and-registers-20261204-en.pdf)
