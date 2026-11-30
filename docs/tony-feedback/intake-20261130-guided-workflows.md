# Demo, setup guidato, tag L2 e attività L4

Marco ha autorizzato l’implementazione il 30 novembre 2026. La base della revisione è `c299a75`. [Proposta e fonti](intake-20261130-product-direction.md).

## Primo accesso

La demo pubblica `/demo` si consulta anche prima di accedere. Northbank contiene 18 attività fittizie. Scegliendo Area A ne rimangono 12, di cui 2 in ritardo. La riga del test AHU-01 apre il requisito Torque Report. La demo funziona anche a 390 px e durante questo percorso il browser non ha eseguito scritture API.

Al primo accesso l’admin apre Projects e sceglie tra demo e creazione. Chi rientra può continuare il progetto selezionato sul dispositivo. La chiamata di creazione autorizza anche l’amministratore senza progetti per la sua azienda e gestisce il doppio invio. Il setup consente di inserire la prima attività, importare un XER o riprendere in seguito. La verifica in Chrome ha coperto creazione, ricaricamento del link, anteprima, modifica, conferma e apertura di un report contenente la sola attività salvata. Un link con projectId esplicito ha precedenza sul progetto ricordato dal browser.

L’assistente usa il contesto del progetto e i controlli sui dati disponibili. Con provider abilitato può proporre nome e date esplicite dell’attività. La bozza è modificabile ed è necessaria la conferma sulla revisione attesa. L’opzione per i tag parte dal testo di una fonte indicata dall’admin, conserva gli estratti verificabili e propone passi senza assegnazioni. La scelta delle righe, il salvataggio della bozza e la pubblicazione sono azioni distinte. Le verifiche AI hanno utilizzato risposte di prova e un percorso separato con provider spento.

## Dashboard e Schedule

I contatori dello Schedule precedono la curva. Il filtro Area si basa sui collegamenti registrati tra impianti e attività. La curva indica il suo ambito di intero progetto. Nella demo di lavoro con 100 attività, l’area Data hall A ne contiene 24, incluse 10 in ritardo. Aprendo il contatore si vedono i record con area e stato già selezionati. Le preferenze personali di layout si applicano nel browser. Il selettore delle viste raggruppa programma, impianti, lavoro e dati di progetto.

Il registro Working comprende attività P6, aggiunte Working e attività gestite indipendenti. Una copia collegata conta una volta. Original P6 conserva la popolazione della fonte P6. Il report offre conteggio, righe, esportazione CSV e collegamento al Gantt. La vista Schedule conta attività. Gli incarichi operativi hanno un indicatore distinto.

Nel file Excel privato di Tony il lettore usato dall’applicazione ha trovato 38 ID distinti, 4 riepiloghi esclusi, 30 No e 8 Yes nel campo Assets L3 Signed off. La lettura in memoria ha conservato l’ID corto, le date correnti e l’assenza di baseline ed effettivi. In Chrome una fixture sintetica con le stesse cardinalità ha consentito di confrontare tutti gli ID del report, del Gantt e dei due CSV scaricati, anche dopo il ripristino del filtro. L’anteprima Excel è locale al browser. Il pulsante di conferma Excel è presente nella demo in memoria. Il programma reale del cliente può già essere gestito con i normali percorsi autorizzati dell’app.

## Ruoli e prova del tag

In Admin → Tag requirements, la base L2 offre 17 passi. Constr, QA, Vendor, CxM e CxA sono proposti come ruoli modificabili del processo. L’admin sceglie responsabile, verificatore, eventuali persone e prove per ogni passo. Una nuova revisione può aggiungere passi e ruoli. Ogni scheda assegnata conserva la revisione ricevuta. Gli altri livelli attendono le relative checklist originali.

Nella prova sintetica, un impianto ha ricevuto la revisione 1 con 17 passi. La revisione 2 è arrivata a 18. L’operatore ha collegato un allegato di prova al Torque Report, poi il verificatore nominato l’ha accettato. La scheda ha mostrato 14 controlli superati su 14 applicabili e 3 N/A. Invio a CxA, conseguimento e posa hanno registrazioni distinte. Anche a 390 px l’operatore vedeva solo il proprio impianto. Le effettive responsabilità nel progetto di Tony richiedono la sua conferma.

## Evidenze e prossima prova

[Guida inglese con schermate della demo locale](../../output/pdf/fieldtrack-guided-setup-and-tag-workflows-20261130-en.pdf). Il manifest privato associa ogni pagina alle immagini e ai ritagli in `output/tony/implementation-20261130/`. Originali, export e prove nominative rimangono fuori da Git.

La build definitiva, il typecheck e il lint sono passati. La suite ha superato 434 test unitari/PGlite e 25 test API su un server locale pulito. I sei scenari Chrome registrano 53 controlli. Tutte le 11 pagine della guida sono state renderizzate, ispezionate e ricondotte alle schermate nel manifest. I test hanno verificato anche che un utente con sola visibilità aggregata non riceva righe Schedule o testo sorgente delle bozze nel bootstrap.

Il prossimo riscontro umano è osservare Tony aprire un ritardo, assegnare il Torque Report e riconciliare le 30 attività con L3 No. I tempi di primo utilizzo e il risultato con cinque persone sono obiettivi della proposta da misurare sul campo.
