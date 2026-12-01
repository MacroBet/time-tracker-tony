# Vista manageriale del commissioning · 1 dicembre 2026

Marco ha chiesto una seconda iterazione visiva dopo la consegna di asset, RACI e collegamenti al programma. Le quattro immagini di Tony indicano le decisioni da sostenere: riconoscere un ritardo, risalire alle issue, confrontare i livelli dei tag e aprire l'attività esatta. La consegna usa il repository FieldTrack, i ruoli esistenti e la quota ordinaria autorizzata.

| Percorso | Cosa vede e può fare il manager |
| --- | --- |
| Dashboard → Overview | Confronta completamento registrato e piano, legge lo scostamento in punti percentuali ed esplora la curva con puntatore, tocco o tastiera. La copertura parziale è esplicita. Schedule, task list e curva dettagliata sono raggiungibili dal riepilogo. |
| Riepilogo attività e issue | Apre il conteggio selezionato. Le barre rappresentano la popolazione filtrata. Nella vista Issues può passare da azienda, owner o mese alla lista corrispondente. |
| Asset tag progress | Confronta distribuzione e conteggi per livello, distingue test superati e tag approvati e apre i record sottostanti. |
| Programme dates | Confronta gli intervalli su un asse comune e distingue visivamente le date di equipment dalle milestone collegate. Una milestone apre la riga del programma selezionata dall'admin. |
| Demo pubblica | Il campione Northbank mostra gli stati delle attività e il requisito L2 collegato a ciascuna delle due attività con evidenza richiesta. Il campione registra lo stato di completamento alla data del report. Lo storico degli actual rimane disponibile sui progetti con date di fine registrate. |

## Prestazioni e verifiche

Il server inizia la lettura delle metriche durante la navigazione. Il browser accetta il risultato per il progetto, l’utente, il giorno e la revisione corrispondenti. Il cambio di progetto conserva la verifica della membership. I dettagli dei report continuano a usare i propri endpoint autorizzati.

Confronto con `19ddf93` su due build di produzione locali, stesso DOM, 1.300 attività e 1.354 asset sintetici. Undici coppie alternate in Chrome con 80 ms di latenza simulata hanno dato una mediana di 647 → 580 ms fino alla comparsa di conteggi e curva al primo ingresso e 263 → 182 ms alla riapertura. Le richieste HTTP dedicate del browser per le metriche iniziali sono passate da una a zero. Il documento compresso cresce di 893 byte. Il calcolo della curva su 11.510 attività richiede 7,19 ms mediani rispetto a 14,21 ms in 31 coppie. Queste misure isolano l'ottimizzazione del caricamento e non rappresentano tempi di produzione per un progetto cliente.

458 test unitari/database e 27 API superati. Verifiche Chrome locali con progetto vuoto, più progetti, tastiera, movimento ridotto e larghezze da 320 a 1440 px. Nella demo interna 30 attività scadute e tre issue chiuse hanno aperto le rispettive righe. Le approvazioni del rosso di fabbrica e dell’arancione d’integrazione sullo stesso asset restano indipendenti.

Guida inglese di 13 pagine e acquisizioni private in `output/pdf/fieldtrack-commissioning-management-guide-en.pdf`, `output/tony/dashboard-design-dec01/` e `output/tony/dashboard-briefing-20261201/`. Il manifest identifica la fonte di ciascuna schermata. La prova di rilascio del commit si trova in `output/tony/dashboard-design-dec01/release.private.json`. Il collaudo dei percorsi autenticati ha usato dati sintetici locali. Il riscontro sull'impatto visivo e sulla velocità percepita nel progetto di Tony resta a Tony.
