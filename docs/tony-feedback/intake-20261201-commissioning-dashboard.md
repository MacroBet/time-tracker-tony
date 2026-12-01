# Dashboard commissioning, asset e responsabilità · 1 dicembre 2026

Marco ha chiesto l'implementazione dopo aver condiviso quattro schermate e tre cartelle Excel di Tony. Ha autorizzato per questa consegna fino al 100% della quota ordinaria, senza crediti extra. Il programma corrente nell'app resta il riferimento per i collegamenti alle attività.

| Richiesta di Tony | Dove si usa | Verifica locale |
| --- | --- | --- |
| Numeri leggibili per i manager e avanzamento su ogni livello | Dashboard → Overview, Issues, Asset tags, Programme dates | Conteggi e filtri aprono le righe corrispondenti. L'approvazione del tag e l'esito dei test sono distinti. Una milestone può puntare all'attività esatta anche con un programma misto. |
| Matrice editabile e comando standard o personalizzato | Admin → Equipment RACI, quindi Asset register → asset | Aggiunta di un tipo, anteprima della matrice, assegnazione delle parti alle persone, checklist per livello e firma dell'approvatore nominato. La revisione applicata resta sull'asset. Un verificatore accede al solo allegato della risposta assegnata. |
| Inventario con tag richiesti e avanzamento BIM | Asset register → import, filtro sui tag mancanti e scheda asset. Commissioning → BIM progress | L'import mantiene identità distinte per nomi uguali. Il report BIM conserva i totali della fonte e le quantità senza stato. Gli attributi individuali sono collegati all'ID dell'asset. |
| Task list collegata allo Schedule | Management → elenco attività → collegamento Schedule | Ricerca, filtri, gruppi e colonne funzionano con i permessi di progetto. In presenza di tre attività omonime con lo stesso codice, il Gantt apre il record scelto su desktop e mobile. |

## Lettura degli originali

- La matrice contiene sette famiglie. Per ciascuna, 104 passi appartengono ai sei tag: rosso di fabbrica (10), arancione d'integrazione (25), L2 (43), L3 (16), L4 (5) e L5 (5). Le nove parti indicate dalla fonte restano mappabili agli utenti del progetto. Le voci extra-tag restano fuori dalle checklist dei tag.
- Il foglio `Simplified list` contiene 1.354 righe asset, 1.164 nomi distinti e una riga di nota saltata. Il flag QCx non indica un insieme di livelli obbligatori. L'admin può controllare l'anteprima, filtrare gli asset privi di piano tag e applicare la RACI appropriata.
- Il report BIM contiene 71 gruppi e 8.342 attributi. Gli stati registrati sommano a 8.321. I 21 rimanenti sono visibili come non classificati in sei gruppi. La fonte non contiene un'associazione di queste quantità ai singoli asset.

## Collaudo e consegna

La build di produzione, TypeScript, ESLint, 455 test unitari/database e 27 test API sono passati. I percorsi autenticati sono stati esercitati su localhost con dati sintetici e ruoli distinti, compreso il caso di approvazione del rosso con arancione ancora aperto. Le prove API coprono anche aggiornamenti concorrenti, ripetizioni, autorizzazioni e separazione tra progetti.

La guida inglese si trova in `output/pdf/fieldtrack-commissioning-dashboard-and-raci-en.pdf`. Manifest delle 12 pagine, immagini, impronte degli input, risultati dei collaudi e ricevuta di pubblicazione sono conservati in `output/tony/commissioning-20261201/`. Il materiale privato resta fuori da Git. L'attivazione su un progetto reale prevede anteprima dei file, scelta dei livelli applicabili e abbinamento tra parti e persone da parte dell'admin. Gli originali sono stati analizzati localmente.
