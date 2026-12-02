# I grafici delle issue nell’Overview · 2 dicembre 2026

Tony ha mostrato un report di commissioning per spiegare cosa vuole vedere un manager alla prima apertura. La schermata affianca quattro KPI a cinque grafici. La consegna precedente lasciava quattro delle cinque distribuzioni nella vista secondaria Issues.

## Prima schermata

L’Overview del progetto presenta il totale delle issue, quelle aperte, quelle chiuse e i giorni medi di apertura. I grafici descrivono stato, tipo, azienda assegnataria, causa e mese di creazione. Quando esistono assegnazioni personali, il grafico delle aziende permette anche di vedere i responsabili. Il manager può selezionare un gruppo, uno stato all’interno di un gruppo o il singolo mese per aprire i record corrispondenti. L’URL conserva progetto e filtri. Il comando Values consente di consultare i conteggi esatti da tastiera.

Le colonne mensili raggruppano le issue per mese di creazione e mostrano lo stato corrente di ciascuna. I mesi intermedi con zero issue restano visibili. Le issue senza causa, tipo, azienda o data conservano una categoria selezionabile. Le issue non applicabili contribuiscono al totale e hanno uno stato distinto. La media usa le sole issue aperte con data valida alla data di osservazione.

La vista usa i record del progetto già caricati per il ruolo corrente. La demo pubblica riproduce gli stessi grafici su dodici issue sintetiche di Northbank e conserva il filtro Area.

## Verifica dei dati

Su una copia archiviata dell’export da 305 issue sono stati confrontati tutti i record e 516 combinazioni di gruppo e stato, comprese quelle con conteggio zero. Il file conteneva 301 issue aperte, quattro chiuse e sette tipologie. La causa risultava compilata per 164 record e mancante per 141. Il confronto verifica la lettura del file di origine. I totali del progetto online dipendono dai record correnti e dal perimetro di accesso.

La suite completa comprende 481 test unitari e database e 30 test API, tutti superati. Una prova separata su PostgreSQL locale ha seguito un’issue importata fino ai campi del bootstrap usati dalla dashboard. Il controllo include cambio del giorno fra UTC e ora del progetto, permessi del modulo e isolamento da un secondo progetto.

La dimostrazione e la verifica locale autenticata usano dati sintetici. In Chrome sono stati confrontati gli ID del registro con quelli attesi per ciascuna selezione. Nella demo pubblica «Northbank Controls / Open» apre I-07, I-09 e I-10, mentre «Not recorded / Open» nel grafico delle cause apre I-11 e I-12. La demo carica i grafici senza chiamate API. Il PDF inglese per Tony è `output/pdf/fieldtrack-manager-issue-charts-en.pdf`. Le ricevute numeriche, le schermate, il manifest delle pagine e il controllo del deployment si trovano nelle cartelle private `output/tony/manager-charts-20261202/` e `output/tony/issues-management-20261202/`.
