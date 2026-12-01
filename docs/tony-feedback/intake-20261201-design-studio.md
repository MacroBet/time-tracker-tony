# Revisione della piattaforma e del tour commerciale

Marco ha chiesto un secondo redesign della piattaforma e delle slide e un confronto dei tempi di apertura. Il riferimento per il prima è la release `3a3073d`. I casi operativi prendono origine dai quattro screenshot e dai tre fogli già esaminati. [Copertura dei feedback di Tony](coverage-20261201-product-audit.md)

## Cosa vede il team

- Il cruscotto apre con progetto, data e revisione. Actual e piano condividono la scala e lo scostamento è espresso in punti percentuali. La classifica a fianco porta alle attività scadute della singola area. Sotto seguono le quantità di programma e issue, i tag richiesti e i test superati per livello, con le date delle milestone. La demo pubblica porta dal riepilogo al mancato Torque Report di AHU-01.
- La navigazione desktop identifica le quattro destinazioni principali anche a barra chiusa. Il telefono usa una barra inferiore con la sezione corrente evidenziata. Dalla pagina di accesso si apre il progetto campione o la singola attività NB-014.
- Il registro asset mostra quanti asset hanno livelli configurati. Un clic isola gli asset senza tag. La ricerca e i filtri di area e fase hanno una barra comune. Le azioni della riga si aprono accanto al nome. Un tag protetto dai record collegati conserva il check e il suo vincolo. Su telefono ogni asset ha una scheda con le stesse selezioni.
- Il registro task mantiene il riferimento distinto per ogni attività del programma e la scelta delle colonne. Entrambi i registri arrivano dal server come tabelle leggibili. Sul telefono si possono scorrere mentre arriva JavaScript, poi il browser le presenta come schede. La pagina mantiene una sola copia dei record. L'apertura di una finestra di assegnazione calcola i candidati idonei in quel momento.
- Le slide in inglese seguono una riunione di handover. La copertina riprende la scheda AHU-01. Le pagine mostrano indicatori, interventi, responsabilità e prove da record dimostrativi. La copia PDF condivide le pagine della presentazione modificabile.

## Riscontri di design

Per i registri abbiamo raggruppato ricerca e filtri e collocato le azioni ripetute sulla riga. Per il caricamento abbiamo misurato quando compaiono le cifre utilizzabili e quanto lavoro resta al browser prima del clic successivo. [IBM Carbon, Data table](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines) · [web.dev, Optimize long tasks](https://web.dev/articles/optimize-long-tasks)

Chrome su Northbank sintetico, stesso viewport di 1440 × 960 e 28 asset. Le righe asset **interamente visibili passano da 4 a 8**. Gli elementi HTML nella regione del registro scendono da 3.150 a 1.180 (−63%). Nei task da 1.326 a 585 (−56%) sulla medesima pagina di 20 attività. A 390 px i registri contano rispettivamente 1.162 e 810 elementi. Verifiche a 320, 390 e 1440 px, selezione progetto, navigazione mobile, ricerca, copia dei tag e passaggio dalla task list alla corretta identità nel programma. Le ricevute sono in `output/tony/design-studio-20261201/ui/`.

La fotografia di ingresso mostra Summit di ORNL e viene richiesta solo dal layout desktop. I riferimenti della demo Northbank sono sintetici. L'assistente consulta i dati salvati del progetto. Il collaudo usa il briefing locale, con provider generativo spento. Nessun aggiornamento dei dati business in produzione o invio a Tony.

## Presentazione consegnata

Tredici slide native, in inglese, nella [presentazione privata esistente](https://chatgpt.com/space/page_653b8f527d3c8191923aa7ed9fc9d32f), revisione 18. Il percorso copre programma, issue, task e Gantt, RACI per famiglia e per asset, tests e firme, approvazioni delle proposte dell’assistente, registro asset/BIM, report e lavoro sul campo. L'ultima pagina apre i due record in ritardo dell'Area A o il record NB-014 del caso introduttivo.

PDF pronto per l’inoltro in `output/pdf/fieldtrack-commercial-product-tour-en.pdf`. L'esportatore PDF di Spaces ha restituito `Worker is not defined`. Il PDF è composto dai rendering della revisione salvata, con testo ricercabile, segnalibri e link. Verificati 13 render nativi e 13 pagine PDF a 1280 × 720, con identità pixel per pixel. SHA256 `523739d99af3b4d27437eee9a47f5bca78802373679da3ef0a1edc99926e7c1b`. La slide issue usa gli stessi cinque record e la stessa data mostrati dal cruscotto. I 319 giorni complessivi danno una media arrotondata a 64. Il manifest privato collega ogni pagina alla fonte, in `output/tony/design-studio-20261201/slides/`.

## Comportamento su rete lenta

Il server invia i KPI autorizzati nella risposta HTML. Le viste secondarie, il grafico analitico esteso e i report scaricano il proprio codice all'apertura. I collegamenti secondari della navigazione evitano richieste speculative al primo caricamento. Il comando “Brief me” conserva l’attivazione in un frammento di navigazione legato ad account, progetto e revisione. Il browser dà subito una conferma e la chiusura o l’avvio della lettura consumano il gesto. Il progetto selezionato ha lo stesso valore effettivo nel primo HTML e nella prima lettura del browser.

Ogni refresh periodico controlla nuovamente la sessione e i dati autorizzati. Se il contenuto è identico, la risposta 304 evita di trasferire il corpo e di ridisegnare la schermata. Una modifica ai dati porta la nuova rappresentazione. La perdita di un progetto o la modifica delle autorizzazioni effettive riapplica la protezione della rotta e l'accesso con un altro account apre una nuova sessione dell'interfaccia. Il validatore è locale all'istanza del workspace e le risposte HTTP sono private, con `no-store`.

Benchmark in Chrome con cache inizialmente vuota, 150 ms di latenza emulata, 200 kB/s in download e CPU rallentata quattro volte. Il cronometro si ferma sul primo frame con il numero delle attività del progetto. Il confronto usa la stessa fixture sintetica e le stesse condizioni nelle due build locali. Il campione grande contiene esattamente 11.510 attività e 1.354 asset con quattro livelli. I numeri e le tracce per apertura, ritorno dalla task list e primo clic si trovano in `output/tony/design-studio-20261201/perf/`.

Nelle quattro aperture a cache vuota, la mediana per Northbank con 100 attività passa da 2.650 a 1.339 ms, quella del progetto da 11.510 attività da 3.709 a 1.487 ms, quella della demo pubblica locale da 1.289 a 921 ms. Sul progetto grande il ritorno dal registro attività scende da 584 a 441 ms. Su Northbank le sei coppie alternate misurate dal clic fisico ai KPI danno 378 ms prima e 416 ms dopo. Nella serie con il controllo automatico di cliccabilità del driver, il ritorno Northbank richiede 427 e 443 ms rispettivamente. Ciascuna serie e il contesto di esecuzione sono riportati nelle tracce.

Su quel progetto grande, ognuna delle quattro riletture a dati invariati trasferiva 2.946.271 byte di corpo JSON. Le quattro risposte condizionali ora restituiscono 304 e zero byte di corpo. Il server rivaluta comunque l’accesso e lo stato del workspace. Una prova in Chrome ha trattenuto i 25 script, attivato il briefing tramite il vero controllo HTML e verificato la conferma immediata e una sola lettura dei dati al rilascio degli script. Confermati sia Enter da tastiera sia un clic fisico durante l’idratazione. Sullo stesso progetto l’apertura con 23 chunk trattenuti conserva anche il focus e lo stato delle impostazioni di layout.

## Verifica della consegna

Build di produzione, TypeScript, ESLint e controlli di formato superati. Il collaudo locale comprende 468 test unitari/con database locale e 29 test API. In Chrome sono stati verificati passaggio dalla task list al programma, uso delle azioni da tastiera, tag protetti e navigazione fra aree. L’aggiornamento mantiene le preferenze per progetto e rivaluta gli accessi quando cambia account, ruolo, modulo o membership.

Le ricevute locali riguardano il progetto sintetico. Le verifiche pubbliche usano la demo anonima sull’alias di produzione. `release.private.json` identifica commit, deploy Vercel e alias. `public-production.private.json` raccoglie i percorsi desktop e mobile. `public-timing-before.private.json` e `public-timing-after.private.json` registrano cinque aperture ciascuna sulla connessione ordinaria, con nuovi contesti Chrome. Questi file restano nella directory privata `output/tony/design-studio-20261201/`.
