# Prestazioni della dashboard e copia dei tag

Marco ha chiesto di accelerare la dashboard e ha mostrato una copia dei tag che, dopo un'attesa, apriva la conferma con zero modifiche su un registro di 1.354 asset. Le misure confrontano la versione `c69eb5c` con l'intervento del 30 novembre. I dati di prova sono sintetici.

## Tempi percepiti in Chrome

Mediane di 11 coppie alternate sulla stessa macchina e sulla stessa versione di Chrome, con due build di produzione locali e server già avviati. Ogni coppia usa un profilo browser nuovo per ciascuna build e poi ripete la navigazione. Il tempo decorre dalla navigazione fino al fotogramma successivo alla comparsa del conteggio di 1.300 attività e della curva. Il campione comprende anche 1.354 asset e 120 task. La demo usa dati in memoria.

| Operazione | Prima | Dopo |
| --- | ---: | ---: |
| Prima visita, cache del browser vuota | 465,8 ms | 412,5 ms |
| Riapertura, risorse nel browser | 146,7 ms | 98,1 ms |
| Richieste applicative per conteggi e curva | 2 | 1 |
| Rimozione del filtro area dopo il caricamento iniziale | 1 richiesta | 0 richieste |

Il filtro North restituisce 400 attività. All areas ripristina le 1.300 e la curva continua a rappresentare l'intero progetto. È stato verificato anche il ripristino dopo errore, il caricamento dei dettagli alla loro apertura e la singola lettura di aggiornamento quando focus e visibilità della scheda cambiano insieme. Queste misure escludono rete geografica, avvio di un'istanza Vercel e accesso a Neon nella regione di produzione.

## Query e database

| Operazione | Query prima → dopo | Mediana locale prima → dopo |
| --- | ---: | ---: |
| Dati iniziali dopo l'autenticazione, admin con progetti | 10 → 1 | 27,10 → 13,32 ms |
| Conteggi del programma e curva, indice P6 in memoria | 8 → 1 | 29,74 → 7,79 ms |
| Stessa operazione, indice P6 da caricare | 9 → 2 | 39,64 → 17,00 ms |

Il benchmark PGlite iniziale comprende 305 task visibili e 15.695 di altri progetti. L'istantanea del workspace limita i dati a progetti, ruoli e moduli autorizzati. La parità è stata verificata per cinque profili. Le righe restituite dal database per l'admin con progetti scendono da 1.047.190 a 491.100 byte. Per l'admin senza progetti il tempo SQL locale passa da 0,43 a 1,28 ms, con una lettura anziché due. Il piano conferma l'uso degli indici esistenti su attività e allegati dei task.

Il campione SQL del programma comprende 1.300 attività gestite, 2.800 attività P6, 1.354 asset, 120 task e 300 schede. La query con indice P6 in memoria restituisce 250.354 byte complessivi rispetto a 1.439.524. Il server verifica sessione, modulo e appartenenza al progetto a ogni richiesta. L'indice P6 è legato alla versione e all'hash del programma. Il riepilogo e la curva condividono data e revisione. La pagina rinvia i calcoli dei pannelli chiusi e condivide la lettura della sessione tra layout e pagina nella stessa richiesta. La modifica usa lo schema e gli indici già installati.

## Registro asset

I sei pallini permettono di trascinare i tag richiesti da un asset a un altro. Trascinare sulla riga di partenza o su una destinazione con gli stessi tag passa da due richieste a zero e mostra il motivo nel registro. Una copia effettiva richiede una sola anteprima. Nella prova di selezione multipla solo due dei tre asset selezionati avevano tag diversi. Annulla conserva la configurazione originale. Conferma, con motivazione, salva la modifica e aggiorna il registro.

## Collaudo e prove

436 test unitari e PGlite e 25 test API superati. TypeScript, ESLint e build di produzione completati. Le prove API confrontano i dati dell'endpoint combinato con i due precedenti, verificano accesso anonimo, worker, utente di un altro progetto, filtro e popolazione del registro. La prova di parità copre anche un progetto vuoto, un archivio sorgente mancante e una revisione di lavoro obsoleta.

Le misure private, gli script riproducibili e il manifest delle due pagine si trovano in `output/tony/dashboard-speed-20261130/`. I file principali sono `paired-browser.private.json`, `bootstrap-benchmark.private.json`, `schedule-sql-bench.private.json`, `interactions.private.json` e le due registrazioni delle richieste tag. La guida con schermate della demo locale è in [PDF inglese](../../output/pdf/fieldtrack-dashboard-performance-20261130-en.pdf). La ricevuta del controllo di pubblicazione è in `release.private.json` nella stessa cartella delle misure.
