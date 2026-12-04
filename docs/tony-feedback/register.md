# Registro operativo — Tony

**Schedule compatto, feedback17nov:** [attuazione e prove](intake-20261117-schedule-toolbar.md).
Un solo Timeline apre i controlli inline; Time units/Visible range distinti,
Priority con origine/coverage P6 nel popup, WBS e Calendar in fondo ai filtri.
Source e gestito, desktop/mobile:21unitari+25browser e statici/build PASS;
Impeccable ship, PDF inglese2pagine/QA2/2 `output/pdf/fieldtrack-schedule-toolbar-20261117-en.pdf`.
Codice `d1eb4c4` su main, Vercel READY e alias sullo stesso deployment;
Schedule200/API source anonima401, 18 Nov 2026 09:16:35 CET. Dati/permessi invariati,
viste autenticate solo demo; nessun AI/invio, monitor PAUSED.

**Una freccia per attività17nov:** [richiesta e prove](intake-20261117-gantt-shortcuts.md).
Rimosse le frecce ripetute nella timeline source/working; resta Show dates accanto
al nome, funzionante con mouse/Invio. 12/12browser e statici/build PASS,
Impeccable ship. PDF inglese1pagina/QA1/1 `output/pdf/fieldtrack-gantt-shortcuts-20261117-en.pdf`.
Nessun dato/permesso cambiato, prove autenticate solo demo; codice `4391404` su main, Vercel READY e alias
sullo stesso deployment, Schedule200/APIanonima401, 17 Nov 2026 19:11:59 CET. Problema login precedente invariato; nessun export/AI/invio, monitor PAUSED.

**Nomi nelle barre Gantt17nov:** [richiesta e prove](intake-20261117-gantt-labels.md).
Nome attività al posto di riferimento/% nelle barre source e gestite; ellissi,
nome completo nel tooltip nativo e aria label, apertura con tastiera invariata.
20/20browser locali, statici/build PASS; Impeccable ship. PDF inglese dedicato
2pagine/QA2/2 `output/pdf/fieldtrack-gantt-labels-20261117-en.pdf`.
Nessuna modifica a date/dati/permessi; viste autenticate collaudate solo in demo.
Codice `0e66a11` pushato su main, Vercel READY e alias sullo stesso deployment;
Schedule200/API source anonima401, 17 Nov 2026 18:57:42 CET. Login/DB già segnalato invariato. Nessun export segreti/AI live/invio; monitor PAUSED.

**Dashboard overall 17nov:** [curva, opzioni e prove](intake-20261117-project-progress.md).
Curva planned/actual prima dei task, attività con peso uguale confermate da Marco,
date registrate e copertura esplicita. Tag indipendenti nei colori progetto,
filtri/group vendor-disciplina, blockers distinti; lookahead inline2/4/6 settimane.
391unitari/PGlite + 2API + 20browser PASS, statici/build PASS; Impeccable ship.
PDF inglese aggiornato13pagine/QA13/13, stesso percorso `output/pdf/fieldtrack-dashboard-update-20261117-en.pdf`.
Codice `a8e3ebf` pushato su main e online: Vercel READY e alias sullo stesso
deployment, Dashboard/Schedule200 e API progress anonima401, 17nov13:16:16CET.
Viste autenticate provate solo nella demo sintetica locale. Nessun dato business
remoto, AI live o invio; monitor PAUSED.

**Schedule diretto 17nov:** [mandato, drag e prove](intake-20261117-schedule-direct.md).
Scala/intervallo/durata/colonne e filtri sullo schermo; drag righello per navigare,
barre/estremità per proporre date, motivo + preview + conferma prima del salvataggio.
Source e baseline conservati, actuals protetti, ruolo/versione/offline verificati.
380 unitari/PGlite + 2 API su demo vuota PASS; browser sorgente18/18,
ruoli4/4 e verifica gestito4/4, touch/Escape/resize provati. Revisione Impeccable ship.
PDF inglese aggiornato9pagine/QA9/9: `output/pdf/fieldtrack-dashboard-update-20261117-en.pdf`.
Codice `050e4fb` su main e online: Vercel READY, alias sullo stesso deployment/HTTP200
e API anonima401 verificati il 17 Nov 2026 10:05:52 CET. Nessuna scrittura
business remota, AI live o invio Tony. Monitor PAUSED; dettagli autenticati locali.

**Dashboard grafica 17nov:** [richieste, attuazione e prove](intake-20261117-dashboard-graphics.md).
Quattro grafici reali e drilldown, prima schermata mobile compatta, Schedule con
frecce/date leggibili/durata in Columns, Assets senza Supply con azioni a sinistra
e colonne regolabili (conferma diretta Marco). 372 unitari/PGlite + 2 API + 28
controlli browser e statici/build PASS. Revisore: due fix mobile risolti. PDF inglese
7 pagine, QA 7/7, privato `output/pdf/fieldtrack-dashboard-update-20261117-en.pdf`.
Codice `dc3cbef` su main e online: Vercel READY, alias sullo stesso deployment/HTTP200
e API anonima401 verificati il 17 Nov 2026 09:03:02 CET. Nessun dato business
remoto modificato, AI live o invio Tony; monitor PAUSED. Dettagli autenticati
collaudati soltanto nella demo locale sintetica.

## Fix chat urgente: cronologia DB, Markdown e attesa inline — 14 novembre 2026

Marco richiede fix e produzione; decisione diretta «salvale su db». Implementati
cronologia privata cross-device per utente/progetto, riapertura/paging/CAS/retry,
Markdown sicuro e risposta progressiva, composer utilizzabile durante attesa.
[Implementazione e piano concreto0007](intake-20261114-chat-history.md).
282unit/PostgreSQL+16API, lint/typecheck/build/format PASS;33assert browser e
12schermate finali desktop/mobile senza errori/overflow. Nessuna AI live.
CLI Production macrobet/progetto verificati, nessun gate residuo. Approvazione
AGENTS per sola0007 acquisita: Marco «Autorizzo migrazione 0007 e deploy».
Applicata e verificata nel buildProduction; codice9e7eeb9 online in4a083e4,
Production7792232649success/alias200. Gate monouso rimosso, nomi env preservati;
route nuova richiede autenticazione401. Modifiche preesistenti preservate.

## PDF inglese con nuove funzioni e guida test — 14 novembre 2026

Richiesta Marco eseguita: nuova edizione unificata di12pagine per inoltro manuale
aTony, output/pdf/fieldtrack-product-update-test-guide-20261114-en.pdf.
Prima/dopo, prerequisiti, prompt, passi manuali, risultati attesi e checklist
per tutte le nuove funzioni; [dettagli e hash](intake-20261114-assistant-extension.md#pdf-inglese-aggiornato-per-tony).
Render12/12pagine ispezionato; testo/link/margini verificati. PDF privato fuoriGit.
Fonte release3917024; nessun nuovo sviluppo, deploy, AI live o invio esterno.

## Assistente, report e Schedule di lavoro — 14 novembre 2026

Mandato diretto Marco eseguito per tutte le richieste residue Tony R2–R5.
[Decisioni, contratto e prove](intake-20261114-assistant-extension.md).
Vendor=fornitore equipment; % passi obbligatori applicabili (6/10=60% anche senza
approvazione); rosso late, arancio completato con WTG, verde completato puntuale.
Admin/manager confermano le proprie proposte, supervisor preview. Report tagging,
WTG, lookahead14giorni e fornitori condivisi UI/AI, filtri cumulativi, export completo;
Gantt con stessa % e drilldown. Working overlay P6 con date/mapping/relazioni
esplicite; nuova attività crea atomicamente un task non assegnato e stessa riga
Schedule. Biblioteca consentita e lessons curate/versionate. Fonte P6 conservata,
nessun ricalcolo automatico delle date a valle. Provider/configurazione invariati,
nessuna chiamataAI live, nuova migrazione, scrittura DB remota o invio esterno.
253 test unitari/PostgreSQL +15API e statici/build verdi; conferma finale28schermate
desktop/mobile senza errori/overflow. Salvataggi attività/lesson e deep link/focus
verificati nel browser locale; sorgente reale16969/36923/13 invariata nella prova.
Commit progressivi0f556cc,3719727,d9279ac pushati su main; Vercel Production
7791208123success sullo stesso SHA e alias pubblicoHTTP200 verificati.
Dati reali senza supplier/mapping restano espliciti, non inferiti. Prossimo passo:
normale utilizzo con dati registrati e feedback di Marco/Tony; nessun
nuovo sviluppo o test AI a pagamento automatico. Modifiche preesistenti preservate.

## Passata Impeccable sull'intero progetto - 14 novembre 2026

Mandato diretto Marco eseguito: UI management e worker, shell, controlli comuni,
form, tabelle, dialoghi e mobile rifiniti mantenendo identita/ruoli/dati.
[Perimetro, prove e limiti](intake-20261114-impeccable-project.md).
204 test unitari/PostgreSQL + 12 API, lint/typecheck/build/format verdi; 28 stati
schermo x desktop/mobile, conferma finale senza errori runtime o overflow pagina.
Reset filtri, cambio progetto, offline, focus, retry e gate moduli verificati.
Codice6c31917 su main; Production7787213884success e aliasHTTP200 verificati.
Nuovo PDF inglese privato: output/pdf/fieldtrack-project-ui-review-20261114-en.pdf.
Nessuna scrittura DB remota, chiamataAI o invio esterno. Originali/task/asset e
modifiche preesistenti preservati; quota17%->18%, ordinarytrue. Prossimo lavoro
attende incarico Marco; nessun avvio del piano R2-R5.

## Modifiche UI dai cinque screenshot — 14 novembre 2026

Mandato diretto Marco: implementare tutte le modifiche UI allegate e report prima/dopo.
Overview/header compatti, Schedule con quattro indicatori e durata da calendario,
Project assistant con Info, Overdue dentro Schedule, registro asset con tag inline,
copia/drag/clone/delete protetti. [Report e prove](intake-20261114-ui-feedback.md).
204 test unitari/PostgreSQL + 12 API su demo pulita, lint/typecheck/build verdi;
confronto desktop/mobile locale concluso. Nessuna scrittura DB remota o chiamataAI.
Codice7678eeb pushato; Vercel Production7785814458success e aliasHTTP200 verificati.
ReportPDF privato in output/pdf/fieldtrack-ui-prima-dopo-20261114.pdf.
Il collaudo autenticato resta locale; lavoro ulteriore attende Marco.
Modifiche preesistenti e next-env preservati. Quota conto16%→17%, ordinarytrue.

## Rettifica visiva P6 Gantt6nov

Il PASS tecnico precedente non equivaleva a parità visiva accettata. Corretti
colonne Activity/Hours/Start/Finish, righe48px, righello condiviso/sticky e layering;
finestra sul cluster settembre con frecce reali e navigazione alle altre date.
[Confronto visivo, misure e limiti](intake-20261106-p6-gantt-parity.md).
Nessun reimport o modifica sorgenti; confronto locale accolto. App058d698,
Production7597912343success6nov10:29:36UTC. Atteso singolo CUA finale della regia.

## P6 verificato online6nov — Gantt corretto

Releasee924c22, Production7596645304success; collaudo CUA delegato READY,
Days/ancora2026-03-28/griglia/barre corretti. Nessun errore, latenza non misurata.
Rettifica conclusa; job generale aperto per template e percorso worker non attestati.

Il lettore CUA della regia conferma P6 salvato nel Programme LHR11 normale:
16969attività/36923relazioni/13calendari/3073WBS,1–50/16969. La precedente
attesa file è storica superata; nessun reimport necessario. Default Months e
ancora6nov tagliavano le prime attività terminate a settembre/ottobre; tacche
mensili sovrapposte. Nuovo mandato incrementale dello stesso job: Days di default,
ancora sulle date reali di pagina, griglia e weekend leggibili, nomi/date compatti,
barre per stato e milestone, relazioni reali facoltative e dettaglio modale senza
scrolljump. Nessuna data/durata/calendario sorgente ricalcolati o riscritti.
Lettura indicizzata e cache limitata con auth/membership fresca e chiave revisione;
fonti complete conservate. [Prove e limiti](intake-20261106-p6-gantt.md).


## Riscontro UI6nov precedente — inventario presente, P6 allora da caricare

Marco conferma di aver importato1354asset. Il lettore CUA delegato della regia
`root/tony_reply_reader6nov` osserva come Test admin sia LHR11
(`08ef7190-c42e-46fc-9e2e-873d5c84dd0b`) sia AMS16
(`fcdb866f-12d4-4e85-a6b2-004ca1d53701`): UI1354asset/revisione1,
Programme0, «Plan your first activity», Programme ID non registrato.
Sono riscontri UI delegati, non verifica API/hash/DB o mapping asset↔P6.
Il precedente inventario0 è baseline storica5nov. Pannello P6 LHR11 aperto;
Marco deve selezionare manualmente il .gz già consegnato. Chooser non attestato,
altra tab utente attiva; nessun focus forzato. Template, associazione e nuovo task
worker non ancora attestati. Nessun import o accesso browser eseguito da questo
owner. Job globale in corso, non completo. Release corrente6430eb0 verificata;
import inventario con metadati automatici, nessun batch/hash da compilare.


## Correzione importer6nov

Mandato incrementale dello stesso job test-ready: selezione JSON → anteprima →
importazione, senza reference/hash/motivo tecnico manuali. Identità automatica
dal JSON selezionato, nessuna attribuzione della sua SHA all’Excel originale.
Ricevute precedenti riusate; dopo rimozione nuova identità automatica.
Rimozione scoped separata sotto «Previous imports and removal»; CAS/audit/
add-only invariati. Nessun import reale, browser produzione o WhatsApp.


## Nuovo mandato5nov — consegna test con dati reali in corso

Mandato umano verificato `01a1ac8a-c70f-7973-b5bc-983ee3fcfcf5` nella regia:
finire la consegna e consentire test online; produzione dichiarata ambiente di test.
Nuovo job `tony-test-ready-delivery-20261105`, request omonima con `-request-`.
Autorizzati sviluppo necessario, commit/push/deploy e normali scritture app scoped
con guardie/snapshot/versione/rollback, preservando305task e18assegnazioni.
P6/LHR11 progetto distinto, inventario1354, checksheet/firmatari/Works to go;
nessun nuovo segreto, API pagata, servizio o ruolo. Tre child paralleli, root unico
writer schemi/handler; quota iniziale78%, stop nuovi lotti85/cap90. Nessuna nuova
scrittura live ancora. Codice/build locali verificati e software pubblicato:
`edb272e`, Vercel Production success7580380236,5nov17:20:13UTC. Inventario/restore,
P6 completo, schede/Works to go e MP4 breve pronti. LHR11 creato dalla regia,
UUID`08ef7190-c42e-46fc-9e2e-873d5c84dd0b`, dopo consenso specifico sulla località.
**Stato5nov superato dal riscontro UI6nov sopra**: inventario presente, P6 pending.
Baseline storica AMS16:0asset/0programma/305task/18assegnazioni; nessun grant estensione
modificato dall'agente. Job **inProgress/awaiting human file selection**, non completed.
[Prove, vincoli e collaudo](intake-20261105-test-ready.md). Preview precedente conclusa, non riaperta. Stato corrente
in `regia-status.json#latestTestReadyDelivery5Nov`. Il monitor resta ristretto.

## Anteprima reale5nov — inventario1354asset validato offline

Mandato corrente `tony-production-data-reconciliation-20261105`, request
`tony-production-data-reconciliation-request-20261105`. Marco ha scelto **dati reali di Tony con anteprima**;
scelta fissata, nessuna demo online. [Fonti, tranche concreta, prove e piano](intake-20261105-workbooks-preview.md).
I due originali forniti da Marco sono acquisiti e analizzati: Asset List identica
SHA adATT-014; nuovo workbookATT-030 con52requisiti, senza colonne risposta/firma.
Due copie, un nuovo binario:30originali univoci nel catalogo Tony, più7mail distinti.
Non chiedere ancora file/account: i quattro indirizzi e ruoli sono confermati
nella vista Team admin, non tramite quattro login. Produzione osservata:
FieldTrack Test / AMS16 · Test, ID`fcdb866f-12d4-4e85-a6b2-004ca1d53701`,
0asset/0programma/**305task**,18assegnazioni del worker da preservare.

**Unica proposta selezionata:1354asset, Product/System→equipmentType, FR→phase,
levels[] e ID applicativi deterministici proposti**, non ID cliente/BIM.
SHA payload`47b96185fb6951bc811492491bb1b1f6301f3080404ee37c1ebb46b3f05b30fa`.
Schema, readerJSON, roundtripCSV e merge puro passati; reimport identico0modifiche.
179gruppi di nomi ripetuti preservati,12trim nativi documentati;1321FR da cache
non ricalcolate. Tutte le16colonne sorgente conservate fuori Git. L'altra variante
locale di ID è superata, non va mescolata. Preview leggibile:
`output/tony/data-reconciliation-20261105/real-data-preview.private.md`.
Payload/manifest/verifiche in `output/tony/data-reconciliation-20261105/inventory-selected/`.

Preparazione conclusa, **nessun import o preview live eseguiti**. Il piano usa il
normale import app dell'admin nel progetto osservato: approvazione precisa di
target/proiezione/payload, poi stato/export/versione e nuova preview prima di
salvare;1354aggiunte sono ipotetiche, diff reale ignoto. Nessun nuovo gate SQL/Neon.
Limite concreto: import fa merge, non rimuove record omessi; rollback completo
richiede un percorso di rimozione mirata oggi assente, da concordare prima della
scrittura. Nessuna nuova funzione sviluppata per aggirarlo.
Conferma indipendente: fixture20asset, reimport1/merge vuoto→restano20; file vuoto
respinto. Nessuna cancellazione manuale UI/PATCH esistente. Pilot20 non reversibile;
non selezionato come nuova tranche. Analisi conclusa, import non pronto all'esecuzione.
Admin/manager/supervisor autorizzati vedrebbero il registro secondo i permessi;
il worker non riceve nuovo lavoro né asset visibili senza task assegnati collegati.
Nessun collegamento automatico ai305task o cambio ruoli/membership. Test worker
con task↔asset e assegnazione è un passo separato da approvare.

P6 conserva16969attività/36923legami; requisiti52 e riferimenti famiglia2147
restano fonti, fuori dal caricamento inventario. Contratto P6 completo e istanze
checksheet/firme richiedono mandato distinto. Copertura incoming invariata
**5nov14:19 Europe/Rome**, via lettore delegato; gap storici preservati, audio esclusi.
Nessun invio, query/scrittura DB, provider live, push o deploy in questa ripresa.
Quota globale77%, uso ordinario consentito; checkpoint75superato, solo chiusura,
token jobnull, nessun reset/spesa. Metadata `latestDataReconciliation5Nov`.

## Monitor5nov — computer use non disponibile nella sessione corrente

Il controllo delle capacità dopo il heartbeat5nov13:04UTC conferma che il tool
computer use è assente, come da aggiornamento esplicito della sessione. Desktop
non ispezionato: non si deduce Mac bloccato né assenza di nuovi messaggi Tony.
Copertura incoming invariata **5nov08:11 Europe/Rome**; outgoing5nov12:40 già
consegnato, consenso consumato. Nessun accesso alternativo, retry, audio, composer,
invio o nuova automazione. Limite registrato in `latestMonitorCapabilityLimit5Nov`;
chiusura del controllo senza attese o richiesta di intervento fisico a Marco.

## Rilascio5nov — pubblicato e verificato in produzione

Nuovo mandato esplicito Marco nella regia, user
`01a1ab8a-c773-7840-a28b-b5cc5e24b4cb`, job `tony-secure-release-20261105`:
correzione sicurezza e pubblicazione del lavoro già completato. Next/eslint16.4.5,
sharp0.35.5, source-map-js1.2.2, Zod4.6.7; corretta anche brace-expansion dev.
Audit produzione **0**, completo **8 moderate soltanto lint, 0 high/critical**.
**132 unitari,10API, typecheck/lint/build verdi** nella demo locale isolata;
nessuna migrazione, DB remoto, AI live o nuovo invio. next-env.d.ts preservato.
[Mandato, versioni, prove e residui](intake-20261105-secure-release.md).
Push normale **90dd199** verificato su main; **Vercel Production success**, deploy
**7573042780 / Ce3ytFZwWSW5aJkNd4cWW1e5Vr7p**,5nov12:02:58UTC.
[App online](https://time-tracker-tony.vercel.app). Smoke pubblico200, sessione Neon,
bootstrap anonimo401; bundle Gantt Days/editor verificato. Flussi autenticati e
XLSX/Overview testati localmente, inclusi nello SHA pubblicato. Quota globale65→66%,
uso ordinario consentito; nessun reset o credito extra. Solo next-env resta locale.

Chiusura pubblicazione: commit documentale finale **9cd994bae740679e15161e95475e95afe747cb0f**,
main confermato allineato dal fetch successivo. **Vercel Production success** anche
per questo SHA, deploy **7573171129 / 8PMSHyM9YYGAFEk3cs7eYW7fEMRK**,5nov12:09:14UTC.
Contenuto applicativo invariato rispetto a90dd199; nessun nuovo collaudo autenticato
in produzione. Ricevuta privata `output/tony/secure-release-20261105/final-release.private.json`.
I nuovi metadati di chiusura/limite monitor restano locali; nessun ulteriore push o deploy.

## Invio5nov12:40 — consegnato, consenso consumato

Marco ha autorizzato l'unico invio del testo esatto della bozza
`tony-update-before-release-20261105-v1`, SHA256
`a5a4a1eea74d4c0bf14f08d79ddda3cad7f2b5f9191795689043dbba75e0aee1`.
Inviato una volta a Tony McIntyre il5nov **12:40 Europe/Rome**: identità della chat,
composer inizialmente vuoto e corrispondenza UTF-8 completa verificati prima dell'unico
click Send; composer vuoto e bolla uscente completa verificati dopo.
**Due spunte grigie: consegnato. Lettura non attestata. Consenso consumato; nessun reinvio.**
Ricevuta privata `output/tony/tony-update-before-release-20261105-v1-send.private.json`,
prova focalizzata `output/tony/tony-update-before-release-20261105-v1-send.private.png`.
Solo testo approvato, nessun altro messaggio/audio, lettura storica o deploy.
Metadata locali: `latestTonyUpdateSend5Nov`; nessun evento/richiesta/ACL o callback.

## Bozza5nov — storico prima dell’approvazione e invio

Su richiesta di Marco riferita dal supervisore, preparata la bozza privata
`tony-update-before-release-20261105-v1`,114 parole, con stato implementato/in controlli
finali prima del rilascio e tre domande per il lotto successivo. Testo esatto soltanto
in `output/tony/tony-update-before-release-20261105-v1.private.txt`, metadata omonimi
`.private.json`. SHA256 UTF-8:
`a5a4a1eea74d4c0bf14f08d79ddda3cad7f2b5f9191795689043dbba75e0aee1`.
Preparata inizialmente non approvata/non inviata; approvazione e invio successivi
sono attestati sopra. Testo e hash invariati; nessun deploy implicito.

## XLSX asset e dashboard5nov — entrambi completati localmente

Commit applicativo **14692f6**: import XLSX sullo schema asset canonico e template
Excel vuoto; dashboard con riepilogo/stati e lavoro da gestire prioritari, analisi
approfondite apribili. Stessi permessi, metriche, preview/conferma e salvataggi.
[Consegna, prove e limiti](intake-20261105-xlsx-dashboard.md),
[contratto XLSX](../asset-xlsx-import.md). Superato lo stato tecnico aperto sotto.

**56 test mirati**,11 casi XLSX inclusi10.000asset, lint/typecheck/formato/build
finale passati. Browser desktop/mobile: drilldown, progetto vuoto e import sintetico
con anteprima/conferma/persistenza dopo reload;100attività programma conservate.
Nessun push/deploy/invio, DB cliente o provider live. next-env.d.ts preservato.
La bozza precedente con «XLSX pending» è superata, non approvata e mai inviata.
Metadata: `latestXlsxDashboard5Nov`. Quota conto56→60%, globale non attribuita al job.

Audit delle dipendenze: nessuna segnalazione nuova; rilevate preesistenti1critical
(Next) e3high (sharp/source-map-js/Zod), da correggere prima di una pubblicazione.
Non sono regole da chiedere a Tony. Restano le decisioni vere su sequenze, checklist,
approvatori, video, fedeltà P6 e rating Health; nessun nuovo GO ordinario richiesto.

## Audit residui5nov — correzione JSON locale

Proseguito il mandato manuale già registrato, senza nuove letture o invii.
Difetto riprodotto: JSON asset parziale cancellava posizione, consegna e link omessi.
Corretto nel solo lettore file prima dei default schema, mantenendo campi obbligatori,
validazione e cancellazioni del modulo. Commit locale **5f4cd7c**,29 test mirati,
typecheck/lint/formato e revisione indipendente passati; nessun push o deploy.
[Matrice residui e prove](intake-20261105-resume.md#audit-dei-residui-e-secondo-intervento-locale--5nov0834utc).

Lo schema asset è già definito: XLSX resta lavoro tecnico, non una domanda da
ripetere sulle colonne. Anche semplificare la dashboard con metriche esistenti è
distinto da definire Health. Sequenze comuni, checklist/approvatori e video hanno
invece decisioni specifiche ancora mancanti. Non tutto completato, né tutto bloccato.
Bozza breve inglese soltanto privata e non approvata; nessun composer. Metadata in
`latestManualResidualReview5Nov`. Quota conto52→53%, uso ordinario consentito,
variazione globale non attribuita al job. Copertura Tony resta5nov08:11Roma.

## Ripresa manuale5nov — nuovi testi e lotto locale

Nuovo mandato diretto Marco verificato nella regia, user
`01a1aaa9-a311-7b30-a6b2-788755692e67`. WhatsApp Mac letto da sovrapposizione
all’outgoing20ott11:43 fino all’incoming **5nov08:11 Europe/Rome**:
**14 nuovi testi**, nessun nuovo allegato visibile. I heartbeat precedenti non
avevano esteso la copertura; i gap storici restano. Fonti private fuori Git.
[Intake, confronto e priorità](intake-20261105-resume.md).

Lotto locale: editor rapido sulla riga/barra Gantt (tasto destro, matita e tastiera)
con anteprima/conferma/versione e baseline esistenti; template asset CSV vuoto
sempre scaricabile, distinto dall’export dati. Commit locale **aa84ee4**:
115 unitari,10 API, typecheck/lint/build/formato e desktop/mobile passati.
Non equivale a import XLSX o motore MS Project completo. Nessun invio, push o deploy. Metadata e prove nel campo
`latestManualResume5Nov` di `regia-status.json`. Prossimo passo: definire la regola
comune asset→tag→sequenza e il formato Excel desiderato prima di automatizzarli;
separare assegnazione approvatore/gate e contratto video/storage.

## Monitor22ott — CUA disponibile, lettura Tony non eseguita

Al22ott11:20UTC il tool CUA è tornato disponibile e WhatsApp nativo è accessibile.
Unica osservazione AX: altra conversazione selezionata, Tony non nella lista
visibile. Controllo chiuso senza ricerca, cambio chat, composer o invio per non
interferire con Marco. Nessun contenuto Tony nuovo letto; copertura invariata.
Superato soltanto il limite di disponibilità tool21ott, conservato come storico.
Metadata: `latestMonitorCapabilityCheck22Oct` in `regia-status.json`.

## Limite monitor21ott — computer use non disponibile

Al heartbeat21ott15:39UTC il tool CUA non è disponibile nella sessione
(aggiornamento esplicito delle capacità). Nessun accesso desktop o lettura Tony:
non implica Mac bloccato né assenza di nuovi messaggi. Copertura invariata;
ultimo esito attestato resta l’invio20ott11:43Roma, consegnato e non attestato letto.
Limite registrato in `regia-status.json` → `latestMonitorCapabilityLimit21Oct`.
Nessun retry, percorso alternativo, composer, invio o nuova automazione.

## Invio risposta mail20ott — consegnato11:43

Approvazione umana sul testo esatto verificata in regia, user
`01a158ac-be84-7241-8183-e1d5c16d6a90`. Job
`tony-mail-response-send-20261020`, request
`tony-mail-response-send-request-20261020`. Bozza v1 SHA256
`613a53c95998211ea2bf1e6f89ef22ca460d3bee1cdd7071ad88ae3cae6adc83`
inviata **una sola volta** a Tony McIntyre il20ott alle **11:43 Europe/Rome**.
Testo composer identico al file approvato; bolla uscente intera verificata
visivamente dopo espansione, composer vuoto, **due spunte grigie: consegnato**.
Lettura non attestata. Il primo click AX non aveva inviato: composer e assenza
uscente verificati prima dell'unico click efficace sul pulsante visibile.
Consenso consumato; nessun reinvio. Ricevuta privata:
`output/tony/mail-response-send-20261020.private.json`, metadata in
`regia-status.json` → `latestMailResponseSend20Oct`.
Bozza18ott resta differita e invio17ott invariato. Nessun allegato, audio,
sviluppo, DB/provider, push/deploy o callback. Nessuna nuova automazione.

## Bozza risposta mail20ott — storico prima dell’approvazione

Mandato umano regia verificato, user `01a158a8-4b15-7660-9e20-e1173c36368c`.
Job `tony-mail-response-draft-20261020`, request
`tony-mail-response-draft-request-20261020`, scadenza20ott. Bozza inglese v1
`tony-mail-response-20261020-v1`, 144parole/3domande, stato
**draft-pending-human-review**. Testo soltanto privato in
`output/tony/mail-response-20261020-v1.private.txt`, SHA256 `613a53c95998211ea2bf1e6f89ef22ca460d3bee1cdd7071ad88ae3cae6adc83`.
Basata su analisi7/7 **8d9e95c**, nessuna nuova lettura o sviluppo. Domande su
revisione/ruoli signoff, fedeltà iniziale LHR11/Test2 e ricalcolo, dimensioni/accesso
prove. La copiaP6fissa è proposta per il confronto iniziale, non una nuova decisione
che sostituisce il programma autorevole nell'app. Nessun invio/composer, approvazione
o callback. Bozza18ott approvata resta differita, invio17ott già concluso invariato.

## Batch mail20ott - analisi conclusa7/7

Mandato diretto di Marco verificato in regia, user
`01a15861-e4a0-79f3-8cb0-c867359b0ede`. Nuovo incarico
`tony-mail-context-analysis-20261020`, request
`tony-mail-context-analysis-request-20261020`, scadenza20ott. Tutti7allegati letti,
4contesti mail trattati come fonti riferite, non ordini o lettura mailbox diretta.
[Rapporto e matrice requisito→app](intake-20261020-mail-analysis.md).

PDF9+21pagine:35risposte form vuote,299righe tecniche di allocazione MC/startup,
non test eseguiti. NCblocking/nonblocking, readiness e firme provvisorie/finali
restano distinti; issue aperta non implica signoff. MPX e Excel associato divergono
su date/baseline e non hanno joinIDcomune verificata. Due fogli dell'altro Excel
ripetono5453ActivityID. XER1progetto/16969attività supera max15000 e contiene WBS,
calendari/relazioni/risorse non supportati senza perdita. Deck8slide letto e
confrontato per tipo con10fotoWhatsApp già lette; niente formule o accessoACC.

Già fatti: identificativi, Gantt, link asset/tag/task, review/allegati/audit e catalogo
manuale5cd5ca9locale. Da definire: passi/prove/NC/gate e contrattoimport fedele,
poi storage e metriche. Nessun lotto applicativo, import reale, invio, provider,
DB remoto o deploy. Sorgenti/testi/immagini e riferimenti cliente soltanto privati
in `output/tony/mail-batch-20261020/`,7hash in manifest separato dai29WhatsApp.
Tre figli reali con ownership indipendente, sintesi e verifica parent; nessun nuovo
supervisore o scheduler. Rapporto metadata disponibile al publisher, nessun callback.
Originali7/7 invariati, JSON/link/formato/diff verificati; testapp non ripetuti.
Nessun nuovo fetch/push, SSH già fallito; modifiche preesistenti e next-env preservati.

Lo stato18ott sotto è storico; per la ripresa valgono i delta20ott e lo stato corrente.

Ultimo aggiornamento: **18 ottobre 2026, chiusura del catalogo locale**. Correzione umana
verificata: app nativa WhatsApp già autenticata. **Lettura nativa riuscita**:
QA/QC17ott13:34 letto interamente, testo12:10 ora completo, **ATT-019–029 acquisiti**,
totale29 originali privati. Tutti i dieci PNG17ott12:07–12:16 e il PDF18pagine/
171attività sono letti. XLS roadmap ora letto con layout/frecce tramite rendering headless locale della
copia già acquisita, senza macro o import. Catalogo documenti per progetto/fase/livello:
completato e verificato soltanto localmente, commit **5cd5ca9**, dopo nuovo consenso specifico. Le fonti
usano mapping livello/colore differenti, da conservare senza equivalenze arbitrarie.
Restano gap storici e ADD PROJECT.xlsx16ott12:41. Nessun nuovo testo cliente18ott
attestato; fondo osservato all’outgoing17ott21:26, senza copertura continua implicita.
[Confronto e prove18ott](intake-20261018-status.md).

**Sviluppo già consegnato:** home per ruolo e colori tag per progetto, app **c12deea**;
98 unitari/PostgreSQL,10 API, statici/build/formato/browser locali del17ott superati.
Nessun nuovo sviluppo o test ripetuto in questo controllo di stato. Main pubblico
GitHub18ott **58b3bb4** (sola documentazione dopo c12deea), Vercel success riconfermato
nei metadati, evento17ott19:37:20UTC. Test autenticati soltanto locali.

**Limiti distinti:** controllo Web iniziale mostrava QR e si è concluso senza login;
indicazione superata dalla correzione di Marco. App nativa ora disponibile, vecchio
Mac bloccato storico. Export Download non riprovato e gate invariato. Nuovo errore
`git fetch origin`: Permission denied (publickey); nessun pull/push o modifica chiavi.
Riferimento remoto verificato solo con API pubblica GitHub. Nessun invio/composer,
DB remoto, provider live o nuova automazione.

**Limite monitor18ott13:20 Europe/Rome:** unico controllo AX in sola lettura
WhatsApp fermato dal Mac bloccato; sblocco automatico non riuscito secondo il tool.
Nessun nuovo contenuto, acquisizione o retry. Nessuna richiesta a Marco di aprire
app o operare sul desktop mentre è dal telefono. Riprendere CUA solo dopo evidenza
esterna di sessione disponibile; il draft catalogo resta congelato al gate distinto.

**Nuovo consenso manuale18ott:** Marco ha risposto alla domanda specifica sul catalogo
progetto/fase/livello con test e commit soltanto locali. Fonte umana corrente
`01a14f68-149e-7610-8135-1cc4f536dcd3` nella regia supervisore, verificata via
read_thread. Il precedente fermo del draft è superato per questo perimetro.
Aggiunta applicabilità alla Phase già presente sugli asset; consegna locale **5cd5ca9**.
Typecheck/lint/build/formato,103 unitari/PostgreSQL e10 API passati nella demo isolata.
Browser headless1440/390px: editor vuoto/pieno, salvataggio/ricarica/rimozione,
isolamento tra fasi e progetti, nome lungo200caratteri; nessun overflow orizzontale
o errore JS osservato. Revisione statica indipendente finale senza rilievi.
Server demo e browser temporanei chiusi; next-env.d.ts preservato byte per byte.
Il nuovo controllo WhatsApp delegato è stato rifiutato dall'auto-review prima
dell'accesso: manca evidenza esterna di Mac sbloccato. Nessun retry, copertura
non estesa. Nessun testo esatto corrente approvato o inviato. Nessun SSH/push/deploy.

**Bozza aggiornamento18ott:** preparata v1 su richiesta corrente di Marco tramite
regia, solo risultato locale catalogo e nessuna disponibilità online. Testo/impronta
in [bozze](drafts.md#18-ottobre--aggiornamento-catalogo-v1-da-valutare); testo approvato
da Marco, invio espressamente differito (fonte nativa01a14f93-92f0-7552-a0d7-dee4615c3557).
Nessun invio ora o automatico allo sblocco; composer intatto. Nessun nuovo accesso WhatsApp. Ramo AI
separato: nessun piano/codice/configurazione avviato da questo esecutore.

**Accesso nativo ripristinato18ott:** nuova presenza al computer dichiarata da Marco
nella regia, user `01a14fbc-947f-7fc1-a575-a530b7b969a2`, verificata via read_thread.
CUA consentito e app WhatsApp effettivamente accessibile; identità Tony e fondo
verificati con scorrimento circoscritto e screenshot. Ultima bolla visibile ancora
17ott21:26 outgoing con due spunte blu; nessuna bolla più recente visibile. Nessun
nuovo materiale acquisito, audio, composer o invio. Non prova copertura continua
dei gap storici. **Nessuna azione umana necessaria ora per WhatsApp.** Superato il
precedente impedimento Mac bloccato per questa verifica; non ripetere acquisizioni
a stato invariato. Bozza v1 approvata sempre con invio differito, nessuna esecuzione
automatica allo sblocco. Chiave AI ancora in configurazione personale Marco.
Riconciliazione aggiornata nel confronto18ott: filtri/home/colori pubblicati, catalogo
manuale solo locale; template, passi/firme/ID documentali e issue automatiche restano
fuori dalla consegna. Nessun nuovo sviluppo, test o acquisizione in questa verifica.

**Lotto AI locale18ott:** base Responses già esistente, corretta soltanto la
cancellazione degli stream in timeout/oversize.105 test, typecheck/lint/build e
revisione indipendente passati; zero provider live. Mandato regia: Marco ha già
configurato personalmente la chiave dedicata e scelto il riuso; supera l’attesa
storica della chiave, non autorizza uso/spesa/deploy. Nessun segreto letto da questo
esecutore. [Fonti, prove e next step AI](ai-preintegration-20261018.md).

**Limite monitor18ott18:28 Europe/Rome:** nuova lettura passiva dell’anteprima Tony
rifiutata dall’auto-review perché ripete uno stato invariato. Nessuna azione UI
eseguita, retry o percorso alternativo. Ultimo controllo riuscito18:18Roma:
anteprima ancora17ott21:26. App accessibile nell’ultima prova, non nuovamente
bloccata attestata. Ulteriori acquisizioni soltanto con evidenza di variazione
pertinente o nuovo mandato umano specifico; heartbeat senza UI a stato invariato.
Invio approvato sempre differito. Lavori AI di altri mandati restano separati.

## Lettura manuale20ott — nuovo delta19ott

Nuovo mandato diretto di Marco verificato nella regia, user
`01a15849-487f-7000-802e-c936abea0808`: supera il limite del monitor invariato
per questa lettura circoscritta. **Lettura WhatsApp nativa riuscita20ott**:
Tony identificato da chat individuale selezionata e intestazione; nessun ID
univoco contatto/account attestato. Letti **4 elementi testuali**19ott10:48–20:53
(**1 didascalia album e3 messaggi autonomi**) e viste **tutte10foto**, posizioni
32–41/41 nel viewer. Sovrapposizione outgoing17ott21:26; ultima bolla visibile
incoming19ott20:53, nessuna successiva visibile. Non sana i gap storici.

Delta: semplicità delle schede con prove allegate, prove per attività/passaggi QA/QC,
valutazione dello storage. Allegati per attività/tag già presenti; passi strutturati
con prova per singolo passo ancora mancanti. Storage corrente: payload nel DB,
PNG/JPEG/WebP/PDF,2MB/file e20file/attività; nessun object storage scalabile attestato.
Le foto sono riferimenti di reporting, non un nuovo mandato a replicarne funzioni.
Catalogo manuale5cd5ca9 resta solo locale; nessun nuovo push/deploy o test applicativo.

[Analisi e confronto](intake-20261020-read-resume.md). Nessun originale scaricato
(totale verificato29 invariato), audio, testo nel composer o invio. Accesso riuscito
con CUA già autorizzato; nessuna firma/certificato/permesso nuovo, lettore Go non
attestato completo. Fetch richiesto fallito SSH(publickey), nessun pull/push o chiave
modificata. Nessuna azione fisica necessaria. Altri controlli soltanto per nuovo delta
pertinente o nuovo mandato; nessun loop o heartbeat aggiunto.

## Stato corrente per ripresa

**4 dicembre · Project Control e registri.** Quattro KPI, ritardi, otto pulsanti, curva apribile e cinque priorità. Tags per colore e assegnatario, Assets per tipo, Resources per membro e Admin per sezione. La chat apre i dettagli e conta i tag del progetto. [Definizioni dei KPI, collaudi e guida per Tony](intake-20261204-manager-closeout.md).

**4 dicembre · Dashboard in una schermata.** Project Details alimenta consuntivi, rischi e decisioni. Schedule e Dashboard condividono il lookahead, la lettura per pacchetto, gli avvisi sulle milestone e gli scenari di ritardo. Verificati 519 test unitari e 35 API, sei dimensioni di schermo e la guida inglese di otto pagine. [Perimetro, prove e ricevuta di pubblicazione](intake-20261204-executive-dashboard.md).

**2 dicembre · Riquadri Dashboard e matrice Tag.** Riquadri basati sulle voci richieste con credito pieno per approvate, metà per in revisione e arrotondamento per eccesso. Dettaglio delle checklist per asset e guida inglese di due pagine da demo sintetica. [Consegna e prove](intake-20261202-tag-matrix.md).

**2 dicembre · Azioni, tipo e ID degli asset.** Azioni raccolte a sinistra della riga, ricerca anche per tipo al plurale e Asset ID leggibile. [Consegna e prove](intake-20261202-asset-row-actions.md).

**2 dicembre · Dipendenze della bozza.** Aggiunta di predecessori e successori nello Schedule gestito, con lag modificabile dopo la creazione. [Consegna e prove](intake-20261202-draft-dependencies.md).

**2 dicembre · Nuova attività nello Schedule.** Revisione della bozza, errori visibili e apertura della nuova riga anche dalla vista Linked activity. [Consegna e prove](intake-20261202-schedule-creation.md).

**2 dicembre · Activity ID nel setup.** Proposta automatica modificabile, anteprima con codice scelto e controllo dei duplicati. [Consegna e prove](intake-20261202-activity-id.md).

**2 dicembre · Ordine della Dashboard.** Attività, tag, curva e issue sotto l’intestazione del progetto, su desktop e mobile. [Consegna e prove](intake-20261202-dashboard-order.md).

**2 dicembre · Import, export e scansione asset.** Registro aggiornato per ID e inventario add-only nello stesso pannello. Scansione con errori, avvisi e conferma esplicita. [Consegna e prove](intake-20261202-asset-file-scan.md).

**2 dicembre · Registro compatto e contenuto dei tag.** Colonne ridotte e L6 in coda, con voci del progetto e personalizzate consultabili nella stessa tabella. [Consegna e prove](intake-20261202-compact-tag-grid.md).

**2 dicembre · Avanzamento documentale.** Approvati a peso pieno e invii in revisione a metà peso. Documenti configurabili per livello e fase, aggregazione per asset e gruppo e avanzamento sulle attività collegate. [Regole, collaudo e consegna](intake-20261202-document-progress.md).

**2 dicembre · Tag dal registro asset e checklist.** Un task per coppia asset-livello selezionata. Le checklist permettono di scegliere voci standard e documenti per fase e aggiungere attività personalizzate. [Consegna, riferimento e limiti](intake-20261202-tag-checklists.md).

**2 dicembre · Grafici delle issue nell’Overview.** Stato, tipologia, azienda assegnataria, causa e mese di creazione portano ai record del progetto. [Schermata manageriale, criteri di calcolo e collaudo](intake-20261202-manager-issue-charts.md).

**2 dicembre · Selettori shadcn e caricamento della dashboard.** [Interventi, misure e collaudo](intake-20261202-select-dashboard.md). Apertura sul progetto corretto, riepiloghi per area già disponibili e ricerca nei registri lunghi.

**1 dicembre · Redesign e velocità.** [Interfacce, misure e tour inglese](intake-20261201-design-studio.md). Cruscotto di commissioning, ingresso, registri asset e attività. Prove comparative su build di produzione locali e presentazione commerciale aggiornata.

**1 dicembre · Briefing manageriale e tour commerciale.** [Consegna e prove](intake-20261201-commercial-review.md) · [Copertura dei feedback di Tony](coverage-20261201-product-audit.md). Ritardi per area, briefing con fonti, task collegato alla checklist RACI e tour inglese del prodotto.

**1 dicembre · Nuova vista manageriale.** [Interfaccia, prestazioni e collaudo](intake-20261201-dashboard-ux.md). Curva piano/actual, KPI con accesso ai record, distribuzione tag e timeline. Demo pubblica e guida inglese di 13 pagine.

**1 dicembre · Dashboard, RACI, inventario/BIM e task list.** [Consegna, fonti e prove](intake-20261201-commissioning-dashboard.md). Tutti i livelli richiesti, checklist con firma, asset con ID distinti e collegamenti al record esatto nel Gantt. 455 test unitari/database e 27 API superati. Guida inglese di 12 pagine.

**30 novembre · Ripresa del setup.** [Diagnosi e collaudo della bozza di attività](intake-20261130-first-activity-repair.md). Il titolo resta utilizzabile quando la data manca dell’anno. L’editor recupera le note anche se il servizio è indisponibile. Verificati anteprima, conferma e una sola attività nel report su demo locale con risposte AI simulate. 440 test unitari/database, 25 API, guida inglese di due pagine.

**30 novembre · Ottimizzazione dashboard.** [Risultati e collaudo](intake-20261130-dashboard-performance.md). Su 1.354 asset e 1.300 attività, prima visita 465,8 → 412,5 ms e riapertura 146,7 → 98,1 ms in Chrome locale. Caricamento dati da 10 query a una, una richiesta per conteggi e curva, zero per la copia di tag già uguali. 436 test unitari/database e 25 API superati. Guida inglese di due pagine in `output/pdf/`. Le misure del progetto autenticato in produzione restano da osservare durante l’uso reale.

**30 novembre · Attuazione della proposta.** [Consegna, prove e guida inglese](intake-20261130-guided-workflows.md). Il setup porta al primo record anche senza file. Il progetto demo è consultabile prima di accedere. Nel collaudo locale sono passati la revisione dei 17 passi L2 e il confronto per ID di report, Gantt e due CSV sul campione sintetico con 38, 30 e 8 attività. Il file originale è stato verificato offline. Il prossimo riscontro riguarda l’uso diretto di Tony e la sua scelta dei responsabili reali.

**30 novembre · Analisi di intuitività e integrazione dell’email di Tony.** [Valutazione e proposta](intake-20261130-product-direction.md) sui messaggi del 29 novembre e sui [due allegati](attachments/manifest.md#email-condivisa-da-marco-il-30-novembre-2026). La prima revisione su `c299a75` individuava il blocco del primo admin e la diversa copertura P6/gestito del report Schedule rispetto alla curva, con otto test mirati passati. La successiva lettura locale aggiunge 17 prerequisiti L2 con applicabilità per impianto, richiesta di ruoli operativi modificabili per passo e 38 attività L4 con ID distinti, quattro riepiloghi esclusi. Il filtro L3 Signed off restituisce 30 No e 8 Yes. PDF inglese aggiornato in `output/pdf/fieldtrack-product-direction-20261130-en.pdf`, render/ispezione 7/7. Prossima prova proposta a Tony sul Torque Report e sulle 30 righe filtrate. Incarico documentale, senza import, modifiche applicative o invii.

**Lotto successivo, 4/4:** [feedback, intervento e prove](intake-20261123-next-feedback-batch.md).
Schedule compatto con tutte le attività P6 a scorrimento, filtri raccolti e azioni
da pulsante o comando. Barra laterale desktop a icone, espandibile dal pulsante
in alto. Issues overview con grafici filtrabili e accesso ai record. Tipo e causa
principale dipendono dai campi importati. Collaudi in demo, nessun dato operativo
remoto o provider AI live usato.

**Dashboard dinamica, feedback18nov (23nov):** [attuazione e prove](intake-20261123-dynamic-dashboard.md).
Un selettore per curve/report al posto delle tab, stesso Tag report dei grafici,
assistente contestuale con viste applicate e confermate dal browser. Check11report
su dati salvati, criteri mancanti/rimedi e verifica automatica dopo import P6;
nessun asset/livello/vendor dedotto.417unitari/PGlite,3API,39browser e statici/build
PASS; revisore ship. PDF inglese6pagine/QA6/6
`output/pdf/fieldtrack-dynamic-dashboard-20261123-en.pdf`. Codice424a1de su main,
Vercel READY/alias uguale e Overview200/readiness anonima401,23nov21:04:25CET.
CPH3 reale non letto; prove locali sintetiche/mocked,nessunaAI live o scrittura
business remota/invio. Monitor PAUSED. **Marco23nov: accorpare i4feedback in attesa;
niente suite/build/deploy ripetuti per messaggio.** Documentazione inclusa nella
chiusura del lotto successivo.

**Curve pulite, feedback18nov (23nov):** [attuazione e prove](intake-20261123-progress-curves.md).
Grafico fluido e protagonista, valori/data una sola volta, conteggi/tabella nel
pulsante informativo e ispezione diretta touch/tastiera. Confronti original/current
e critical salvato P6, senza ricalcolo CPM; finePhase1 da identificare (Marco non sa).
394unitari/PGlite, API gestito/P6, 24browser e statici/build PASS; revisore ship.
PDF inglese4pagine/QA4/4 `output/pdf/fieldtrack-progress-curves-20261123-en.pdf`.
Codice7268dce pushato su main; Vercel READY e alias sullo stesso deployment,
Overview200/API progress anonima401, 23nov2026 20:28:19CET. Prove autenticate solo
nella demo sintetica; nessun dato business remoto/AI/invio. Monitor PAUSED,
modifiche preesistenti preservate.

**Schedule compatto, feedback17nov:** [attuazione e prove](intake-20261117-schedule-toolbar.md).
Un solo Timeline apre i controlli inline; Time units/Visible range distinti,
Priority con origine/coverage P6 nel popup, WBS e Calendar in fondo ai filtri.
Source e gestito, desktop/mobile:21unitari+25browser e statici/build PASS;
Impeccable ship, PDF inglese2pagine/QA2/2 `output/pdf/fieldtrack-schedule-toolbar-20261117-en.pdf`.
Codice `d1eb4c4` su main, Vercel READY e alias sullo stesso deployment;
Schedule200/API source anonima401, 18 Nov 2026 09:16:35 CET. Dati/permessi invariati,
viste autenticate solo demo; nessun AI/invio, monitor PAUSED.

**Una freccia per attività17nov:** [richiesta e prove](intake-20261117-gantt-shortcuts.md).
Rimosse le frecce ripetute nella timeline source/working; resta Show dates accanto
al nome, funzionante con mouse/Invio. 12/12browser e statici/build PASS,
Impeccable ship. PDF inglese1pagina/QA1/1 `output/pdf/fieldtrack-gantt-shortcuts-20261117-en.pdf`.
Nessun dato/permesso cambiato, prove autenticate solo demo; codice `4391404` su main, Vercel READY e alias
sullo stesso deployment, Schedule200/APIanonima401, 17 Nov 2026 19:11:59 CET. Problema login precedente invariato; nessun export/AI/invio, monitor PAUSED.

**Nomi nelle barre Gantt17nov:** [richiesta e prove](intake-20261117-gantt-labels.md).
Nome attività al posto di riferimento/% nelle barre source e gestite; ellissi,
nome completo nel tooltip nativo e aria label, apertura con tastiera invariata.
20/20browser locali, statici/build PASS; Impeccable ship. PDF inglese dedicato
2pagine/QA2/2 `output/pdf/fieldtrack-gantt-labels-20261117-en.pdf`.
Nessuna modifica a date/dati/permessi; viste autenticate collaudate solo in demo.
Codice `0e66a11` pushato su main, Vercel READY e alias sullo stesso deployment;
Schedule200/API source anonima401, 17 Nov 2026 18:57:42 CET. Login/DB già segnalato invariato. Nessun export segreti/AI live/invio; monitor PAUSED.

**Dashboard overall 17nov:** [curva, opzioni e prove](intake-20261117-project-progress.md).
Curva planned/actual prima dei task, attività con peso uguale confermate da Marco,
date registrate e copertura esplicita. Tag indipendenti nei colori progetto,
filtri/group vendor-disciplina, blockers distinti; lookahead inline2/4/6 settimane.
391unitari/PGlite + 2API + 20browser PASS, statici/build PASS; Impeccable ship.
PDF inglese aggiornato13pagine/QA13/13, stesso percorso `output/pdf/fieldtrack-dashboard-update-20261117-en.pdf`.
Codice `a8e3ebf` pushato su main e online: Vercel READY e alias sullo stesso
deployment, Dashboard/Schedule200 e API progress anonima401, 17nov13:16:16CET.
Viste autenticate provate solo nella demo sintetica locale. Nessun dato business
remoto, AI live o invio; monitor PAUSED.

**Schedule diretto 17nov:** [mandato, drag e prove](intake-20261117-schedule-direct.md).
Scala/intervallo/durata/colonne e filtri sullo schermo; drag righello per navigare,
barre/estremità per proporre date, motivo + preview + conferma prima del salvataggio.
Source e baseline conservati, actuals protetti, ruolo/versione/offline verificati.
380 unitari/PGlite + 2 API su demo vuota PASS; browser sorgente18/18,
ruoli4/4 e verifica gestito4/4, touch/Escape/resize provati. Revisione Impeccable ship.
PDF inglese aggiornato9pagine/QA9/9: `output/pdf/fieldtrack-dashboard-update-20261117-en.pdf`.
Codice `050e4fb` su main e online: Vercel READY, alias sullo stesso deployment/HTTP200
e API anonima401 verificati il 17 Nov 2026 10:05:52 CET. Nessuna scrittura
business remota, AI live o invio Tony. Monitor PAUSED; dettagli autenticati locali.

**Dashboard grafica 17nov:** [richieste, attuazione e prove](intake-20261117-dashboard-graphics.md).
Quattro grafici reali e drilldown, prima schermata mobile compatta, Schedule con
frecce/date leggibili/durata in Columns, Assets senza Supply con azioni a sinistra
e colonne regolabili (conferma diretta Marco). 372 unitari/PGlite + 2 API + 28
controlli browser e statici/build PASS. Revisore: due fix mobile risolti. PDF inglese
7 pagine, QA 7/7, privato `output/pdf/fieldtrack-dashboard-update-20261117-en.pdf`.
Codice `dc3cbef` su main e online: Vercel READY, alias sullo stesso deployment/HTTP200
e API anonima401 verificati il 17 Nov 2026 09:03:02 CET. Nessun dato business
remoto modificato, AI live o invio Tony; monitor PAUSED. Dettagli autenticati
collaudati soltanto nella demo locale sintetica.

**Dashboard AI usage 14nov online:** [perimetro, prove e limiti](intake-20261114-ai-usage.md).
Solo admin su pagina/API/query SQL; consumi globali giornalieri, filtri periodo/modello/fonte,
grafico e tabelle, stime USD con copertura e dati mancanti espliciti. Nessun billing/account
OpenAI implicito; nessuna migrazione o scrittura di prova remota.296test unitari+17API,
11mirati dopo correzione incomplete, statici/build e33controlli browser PASS.
Codice422a72e pushato su main e online: Production7793039575success, VercelReady,
alias200 e API anonima401 verificati. Prossimo passo: uso admin su dati registrati.
Dati/provider cliente preservati; nessun backfill o billing aggiunto.
Fix select richiesto da Marco: filtri AI e progetto con Radix Select, menu responsive,
focus/tastiera e44px; 37controlli browser, 11dominio, APImirata e statici/build PASS.
Fix719b788 online: Production7793578510success, VercelReady, alias200/APIanonima401.
[Dettagli e prove](intake-20261114-ai-usage.md#correzione-select--nuovo-mandato-diretto-14-novembre).

**Fix chat urgente14nov online:** [implementazione, consenso0007 e prove](intake-20261114-chat-history.md).
Decisione Marco: chat su DB; piano remoto approvato («Autorizzo migrazione 0007 e
deploy», call_696654d2a0444e3ca1800d69c121000a).0007 applicata/verificata nel solo
Production, codice9e7eeb9/release4a083e4 online, deployment7792232649success e
alias200. Cronologia privata cross-device, Markdown e attesa non bloccante;
282+16test/browser PASS. Gate monouso rimosso, provider e dati cliente preservati.
Prossimo passo: uso delle nuove chat; nessun recupero di vecchie chat mai salvate.
Ricevuta del normale rilascio senza gate privata; non ripetere migrazione o test AI.

**Estensione assistente 14nov:** R2–R5 implementati su mandato diretto Marco,
che supera le precedenti note inreview/attesa incarico sotto. [Prove e limiti](intake-20261114-assistant-extension.md).
Decisioni F04/F01/F03 acquisite e [form aggiornato](../../decision-intake/2026-11-13_tony-feedback-plan_decision_form.md).
Report/filtri, supplier equipment, % passi/semaforo, working Schedule P6 con conferma
propria admin/manager e biblioteca/lessons. 253+15test, statici e browser locali PASS;
code d9279ac su main e online, Production7791208123success/aliasHTTP200 verificati. Nessuna modifica ai dati remoti o chiamata
AI live; P6 originale conservato, date a valle non ricalcolate automaticamente.
Nessuna decisione business residua bloccante per il mandato implementato.

**Passata completa UI 14nov:** richiesta Impeccable eseguita su management e
worker; [prima/dopo esteso e prove](intake-20261114-impeccable-project.md).
Codice6c31917 online, Production7787213884success/alias200. 204+12test e statici
verdi; 56schermate finali desktop/mobile senza overflow/errori runtime. PDF in
inglese aggiornato, dati/ruoli/provider conservati; ulteriore lavoro attende Marco.

**Mandato esecutivo 14nov:** modifiche UI dei cinque screenshot implementate e
verificate; [prima/dopo, prove e limiti](intake-20261114-ui-feedback.md).
Include registro asset, copia configurazione, clone ed eliminazione protetta;
nessuna nuova funzione AI/vendor/semaforo o modifica ai dati remoti.
204 test + 12 API, statici/build e desktop/mobile verdi. Codice7678eeb online,
Production7785814458success e alias200 verificati;
prossimo lavoro soltanto dopo il nuovo incarico annunciato da Marco.

**Priorità corrente5nov:** nuovo mandato di consegna test-ready con import scoped autorizzato.
[Stato implementazione/rilascio e piano di collaudo](intake-20261105-test-ready.md).
La preview riportata sotto è storica, conclusa; il nuovo mandato ne supera i limiti
operativi con guardie/restore implementati.

**Preview precedente:** riconciliazione dati e anteprima reale scelta da Marco.
Preparazione conclusa:2originali analizzati,4account/ruoli verificati da Team admin,
1354asset della sola proposta inventario validati offline; nessun import approvato.
[Payload selezionato, mapping, visibilità per ruolo e piano](intake-20261105-workbooks-preview.md).
Progetto proposto AMS16 · Test già identificato; prima di salvare servono consenso
specifico e preview live/versione. Rollback di rimozione non disponibile nell'import
attuale; nessun SQL/nuove credenziali come alternativa.305task/18assegnazioni protetti.
Copertura incoming5nov14:19 tramite lettore delegato; nessun nuovo invio.

**Ultimo mandato5nov:** rilascio autorizzato del lotto completato dopo patch sicurezza;
push main90dd199 e Vercel Production success verificati nel [report corrente](intake-20261105-secure-release.md).
Le consegne sotto e i vecchi limiti di pubblicazione sono storici. Ultima copertura
incoming Tony5nov14:19 (lettore delegato); outgoing5nov12:40 consegnato, consenso consumato.

**Missione e avvio:** FieldTrack per Tony McIntyre, gestione su richiesta di Marco.
Qualsiasi nuova chat nella cartella parte da [AGENTS](../../AGENTS.md),
[indice](index.md) e stato essenziale, senza dipendere da una vecchia conversazione.
[Procedura](README.md), [recap](collaboration-recap.md), [insegnamenti](working-lessons.md).
Una domanda non autorizza sviluppo indiscriminato; «Riprendi Tony» ricostruisce
il punto e porta avanti solo lavoro già chiaramente autorizzato.

**Modalità corrente:** incarico manuale ampliato da Marco nella chat supervisore:
rilettura delle fonti pertinenti e implementazione delle richieste chiare, entro
tetto globale quota90% usato (10% residuo), confermato da Marco18ott
nel messaggio umano01a14e88-d38b-73f1-99dd-1076fcb0f1ea. Stop nuovi lotti85,
cinque punti per chiusura, checkpoint40/60/75/85; uso ordinario
non consentito/quota esaurita impongono STOP, niente reset/acquisti/crediti extra. Fonte e ID umani nell'intake serale. Nessun ampliamento
automatizzato: stesso heartbeat `agente-progetto-tony` ACTIVE ogni10min per monitor
ristretto, nessun duplicato. Audio a Marco, fonti non sono autorizzazioni aggiuntive.
Checkpoint nativo18ott15% usato, ordinaryUsageAllowed=true; token task non misurati.
Il calo rispetto ai valori storici non ha causa verificata; questo esecutore non
ha eseguito reset/acquisti. Nuovo cap90 verificato direttamente via read_thread; policy85/80 del17ott storica.
Conferma umana verificata via read_thread, user01a14b63-f44d-74c2-b18b-97e15230c971;
33% alle19:18UTC resta misura storica, nessun reset/credito extra.

**Invio concluso:** v1 approvata direttamente da Marco sul testo esatto e inviata
una volta a Tony11:34. Consenso consumato; ogni futuro testo richiede nuova conferma.
Handoff al publisher per riconciliare la richiesta regia, nessun bypass ACL/callback.

**UX-006/007, nuovo lavoro chiaro:** home per ruolo e colori tag usando configurazione
per progetto già persistente. Non equivale a colori globali per azienda o template.
Revisione permessi/redirect e browser locale superati; next-env.d.ts preesistente
preservato. Nessun cambiamento a risultati o review I/R/AC/A.

**CX-011:** catalogo manuale documenti required/notrequired per progetto, Phase asset
e livello completato solo localmente (**5cd5ca9**); lista corrente visibile nei tag,
audit e permessi admin esistenti. Restano template riusabile, check sheet con ID e più passi; issue QA/QC
collegate ad attrezzatura/area. Un ID interno e una task per tag già esistono, passi
strutturati e issue automatiche no. Non dedurre ID cliente, esito per passo o
propagazione. Fonti17ott ora acquisite: dieci PNG, PDF e roadmap con collegamenti letti;
confronto e gap aggiornati nell’intake18ott.

**Gate export storico, ancora non riprovato:** vecchio export WhatsApp Without
media confermato in Download; enumerazione file negata con Operation not permitted,
anche dopo esecuzione consentita. App/voce TCC responsabile non verificate e nessun
consenso OS concreto pendente. Nessun nuovo accesso a Download, scansione container
o percorso alternativo dell’export. Questo gate resta separato dalla **nuova lettura
nativa riuscita18ott**, compresi click/scroll/Read more, Quick Look/Anteprima per
PNG/PDF e Save as del solo XLS nella cartella privata autorizzata. Copertura continua
oltre16ott14:14 non attestata. Nessun audio acquisito.

**UX-005 consegnata:** filtri Area/Phase e metadati visibili in Assets desktop/mobile,
combinati con ricerca/Supply e recupero Clear filters, basati sui dati esistenti.
Nessun nuovo schema/gruppo/sequenza dedotto. Provider disattivato, chiave più avanti;
multiphase e specifiche condivise richiedono definizione. Nessun DB remoto.
CAP-003 primo lotto7testi, nuovo delta4testi11:06–11:09 osservato nel send-check.
Fallback trascrizione ritirato, unico invio11:34 concluso. Monitor ACTIVE, audio esclusi.

**Consegnato:** Gantt persistente, asset CSV/JSON, storico, review I/R/AC/A,
Client Supplied e UX desktop/mobile. Protocollo persistente cc14c07 consegnato
prima del Copilot. **Copilot 0f80a4e su main remoto verificato:** controlli reali,
esempi, provider server disabilitato e proposte task con anteprima/conferma.
Ciclo Copilot: **76 test unitari/PostgreSQL, 9 API**, typecheck/lint/format/build
e UI desktop/mobile superati. **Deploy Copilot Vercel success** verificato il
15 ottobre alle 19:22 UTC (21:22 Europe/Rome), collaudo autenticato solo locale;
deploy UX 108042a già riuscito. Rileggere git per HEAD corrente. Modifica
next-env.d.ts preesistente preservata e non committata.

**DATA-002 consegnata:** preflight XLSX locale con provenienza e rapporto privato
non importabile. Sette test Python sintetici e riconciliazione su ATT-014 superati;
nessun nuovo collaudo applicativo, import, DB o provider. [Uso e prove](asset-preflight.md).

**CX-010 consegnata (77b74d7):** Marco ha riferito il 16 ottobre la risposta verificata di
Tony **«Both required»** alla domanda Programme ID / individual Activity ID.
Implementazione autorizzata: entrambi distinti e collegati, riferimenti esistenti
preservati. Coordinamento centrale della consegna; nessuna lettura/invio WhatsApp
nel ciclo implementativo CX-010. Tre blocchi indipendenti integrati: modello/import/API, Assets UI, Programme/task/report UI. Programme ID per progetto e Activity ID individuali sono distinti; il nuovo riferimento primario asset resta separato da consegna e tag. [Contratto e uso](../programme-identifiers.md).

Fonte MSG-20261016-IDs: risposta riferita inizialmente da Marco senza ora; successivo
resoconto Show Chrome la colloca alle **10:01 del 16 ottobre**. La domanda Schedule ID
è risolta; non riproporla. Prove CX-010: **86 test unitari/PostgreSQL, 10 API**,
statici/build e desktop/mobile passati; app `77b74d7`, Vercel success; chiusura
documentale `58a548f` su main. Prova autenticata esclusivamente locale.

**Copertura Tony e comunicazioni:** 29 allegati privati nel [manifest](attachments/manifest.md);
Excel ATT-014 analizzato, 1.354 righe candidate, non importato. Nuova **CAP-001**:
trascrizione privata della coordinatrice di10bolle12:28–14:14, 2.963byte e SHA
verificati; non è un nuovo allegato ATT. [Intake e limiti](intake-20261016-1414.md).
Le richieste fino13:04 confermano UX-003/004; nessuna nuova formula o regola gruppi.

**OUT-20261016-02, V3, 14:14:** coordinatrice riferisce approvazione puntuale di Marco
e un unico invio relativo al popup, al prossimo esame Excel e alla domanda sul
calcolo **Project Health**. Bolla presente nella trascrizione; due spunte grigie
riferite = **consegnato, non letto attestato a quel controllo**. Il17ott root ha
osservato due spunte blu nello screenshot, senza orario nativo di lettura. Nessuna risposta Tony visibile nel
controllo della fonte14:14. **Project Health attende Tony**, non una formula da Marco.
Invio12:10 OUT-20261016-01 precedente e concluso. Le bozze v1/v2 sono superate dalla
V3 inviata, da non ripetere. Fallback vocale17ott ritirato dopo esclusione audio da parte di Marco. [Stato versioni](drafts.md).

**Controllo storico16ott:** lettore delegato `tony_delta`, circa14:22 Europe/Rome.
Lista chat con V3 delle14:14 Delivered; corpo soltanto due bolle già note12:24/12:28.
Unico scroll fallito **noWindowsAvailable -10005**, nessun retry/focus/SaveAs.
Dopo14:14 resta non verificato: non dichiarare zero nuovi messaggi. Nuovo Excel12:41
non raggiunto/scaricato, nessun nuovo file. Nessun invio/composer in questa unità.
Prossimo eventuale controllo: piccola sovrapposizione a14:14 e solo delta successivo,
Excel12:41 distinto; sessione disponibile e tentativo bounded. Il blocco tecnico
CUA è separato dalla risposta cliente attesa. Nessun callback interchat; report
file leggibile dalla coordinatrice, integrazione API regia ancora non attestata.

**Dashboard UX-003:** nuova richiesta di Marco «Tony continua a gestirlo»,
«prendere tutti i messaggi» e «porta avanti tutto», trasmessa dalla chat operativa.
Implementate le parti chiare: Tasks by status compatto in alto accanto al riepilogo
progetto; Programme overview e Issues by priority con TOTAL/COMP/LATE, percentuale
e drill-down; overdue separato in `/overdue` con ricerca, priorità e paginazione.
[Fonti e contratto](intake-20261016-dashboard.md). Appartenenza ai progetti e permessi
esistenti preservati. Completamento workflow separato da approvazione tag; programma
precede deadline task, oggi non late, N/A esclusi dalla percentuale. Nessun mapping
di fase o formula health inventati. Project Health resta da definire (ambito e
On/At/Off Track), esplicitamente indicato nella UI. Domanda inviata14:14, attesa Tony.

**Copertura visuale dashboard riferita:** Show Chrome ha letto otto messaggi nuovi
dalle **12:24 alle 12:31 del 16 ottobre** e visto cinque screenshot. Qui ispezionati
e verificati soltanto tre originali locali (ATT-015/016/017); Programme overview
e Overdue risultano letti ma non salvati, file Programme assente al controllo.
Salvataggi fermati per errore ripetuto di cattura e desktop occupato da Marco:
nessun nuovo tentativo UI o browser visibile da questa unità, nessun invio/bozza.
Le cifre dei PNG sono esempi, mai importate. La copertura messaggi successiva è
registrata nel nuovo intake seguente; i due originali mancanti restano tali.

**Popup asset/tag UX-004:** Marco ha autorizzato la richiesta chiara riferita da
Show Chrome fino alle **13:04 del 16 ottobre**: popup nella creazione asset con tag,
Asset name/ID, Project ID in sola lettura e Phase esistente. **Consegnato in
f7ed997**, normale push main verificato e **Vercel success** il 16 ottobre alle
**13:30 Europe/Rome** (11:30 UTC); prove autenticate soltanto locali. [Fonti, interpretazioni e limiti](intake-20261016-asset-popup.md).
La modifica degli asset esistenti resta inline. Nessuna nuova semantica per GROUP
o ADD DATA; nessuna equivalenza gruppo/padre. Nuovo `ADD PROJECT.xlsx` delle 12:41
**non scaricato/analizzato**, un tentativo fallito riferito, nessun dialogo pendente;
ATT-007 resta l'originale del 14 ottobre e il totale resta 17. Playlist Microsoft
Project delle13:02: URL ora recuperato nell’intake14:14, lezioni non leggibili dal
web; nessuna replica integrale dedotta.
Nella consegna UX-004 nessun accesso WhatsApp o invio; copertura successiva e
controllo parziale ora aggiornati sopra. La fonte14:14 ha recuperato l’URL playlist,
contenuti delle lezioni ancora non verificati.

**Sincronizzazione prima del lavoro:** nuova regola esplicita di Marco acquisita
in AGENTS/README e L-13. `git fetch origin` riuscito, HEAD/origin/main **0/0**
all'avvio (`9614c86`), solo next-env.d.ts preesistente modificato: nessun pull
necessario. Pull ff-only solo su main pulito; nessun reset/stash automatico.

**Gate DB:** Production dichiara mode neon, ma endpoint/project/branch effettivi
non identificati. Solo host/database locali estratti; nessuna query SQL. Accessi
Vercel/Neon non collegati, browser lasciato all'utente. [Piano e intervento minimo](local-demo-and-remote-plan.md)
e [manifest payload](demo-payload-manifest.json) pronti per revisione; nessuna
scrittura remota, seed o creazione branch autorizzata in questa fase.

**Gate AI:** Marco ha scelto chiave fornita più avanti e autorizzato esplicitamente
l'impalcatura utile **ora**, prima della chiave, con esempi e proposte controllabili.
Discovery sicura: nessuna OPENAI_API_KEY nell'ambiente/.env.local; nessun valore
mostrato. Non riproporre la decisione a ogni ciclo, non creare/riusare segreti,
nessuna chiamata live/a pagamento. Copilot onesto "da configurare"; mock solo
nei test. Codex sviluppa, non è il backend dell'app. Autopilot futuro disattivato.
I 1.000 € aggiuntivi sono compenso commerciale accettato («No probs»), non pagamento
verificato, budget API o prezzo universale. Primo pagamento storico non verificato con certezza.

| Priorità / ID                            | Stato                                                                | Prossima unità concreta                                                                                             | Accettazione / gate                                                                               |
| ---------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| OPS-004 protocollo/monitor               | aggiornato17/10, heartbeat ACTIVE                                    | Bootstrap AGENTS → indice/stato; sviluppo manuale e unico monitor ristretto autorizzato                             | Nuove chat nella cartella; nessuno scheduler/polling duplicato                                    |
| AI-001 copilot utile senza live API      | completata (0f80a4e)                                                 | Controlli e ricerca su dati del progetto, provider configurabile server-side, UI con esempi; attendere setup AI-003 | Senza chiave/modello/abilitazione nessuna richiesta; scope e permessi verificati                  |
| AI-002 proposte controllabili            | completata (0f80a4e)                                                 | Titolo/descrizione/priorità con anteprima, motivo e conferma; nessuna estensione automatica del perimetro           | Token 10 minuti legato a sessione/utente/progetto/versioni, audit esistente e replay rifiutato    |
| CX-009 tag/gruppi/check sheet            | analisi aggiornata, regole da definire                               | ATT-014 acquisito; progettare gruppi nominati IST/fase/area/piano con membri espliciti e copertura schede           | Non propagare risultati/approvazioni; definire modifiche membri e stati condivisi                 |
| DATA-002 preflight Excel asset           | completata, solo locale                                              | Rapporto privato ripetibile e guida asset-preflight.md; attendere mapping espliciti prima di un import              | 1.354 righe riconciliate, duplicati preservati, sette test e protezione sovrascrittura verificati |
| CX-010 riferimenti asset esterni         | completata nel perimetro                                             | Programme ID e Activity ID separati/collegati, client ID distinto; prossimo: definire regole dei gruppi CX-009      | ID/task/tag/date preservati; zero valori dedotti nei dati esistenti, nessun DB remoto             |
| UX-003 dashboard compatta                | consegnata (699d019)                                                 | Dashboard e overdue pubblicati; Project Health attende risposta Tony alla domanda14:14                              | Contatori e liste concordanti, mobile/tastiera, permessi e dati preservati                        |
| UX-004 popup aggiunta asset/tag          | consegnata (f7ed997)                                                 | Nuovo asset con tag/Project ID/Phase e anteprima nel popup; conservare edit inline e permessi                       | 91 unitari, 10 API, statici/build e desktop/mobile; GROUP/ADD DATA non dedotti                    |
| UX-006 home per ruolo                    | consegnata c12deea                                                   | Overview manager/admin, My tasks worker; push e deploy success                                                      | Moduli e membership preservati, fallback senza loop                                               |
| UX-007 colori tag                        | consegnata c12deea                                                   | Mostrare colore/label già salvati nel progetto nei percorsi asset/test                                              | Bianco visibile, testo indipendente dal colore, mobile senza overflow                             |
| CX-011 passi checklist/template/issue QA | fonti17ott lette; catalogo draft locale fermo al gate autorizzazione | Verifica regia della fonte umana01a14b0b; esiti per passo/template/issue separati                                   | Nessuna issue automatica, AI live o schema da fonti parziali                                      |
| UX-005 area/fase asset                   | consegnata (d7dcb8f)                                                 | Filtri su metadati esistenti; sequenza Tony, multifase e specifiche condivise ancora da definire                    | Nessuna deduzione o modifica programma/permessi, AI non simulata                                  |
| UX-002 chiarezza continua                | pronta                                                               | Migliorare il prossimo percorso realmente provato, senza rifare UI appena verificata                                | Primo passo chiaro, mobile strutturale, permessi e dati preservati                                |
| DATA-001 dati rappresentativi            | locale completata / remoto in attesa                                 | Usare demo Northbank/empty per verifiche; identificare target da metadati quando accesso disponibile                | Mai popolare AMS16 Test o Production senza piano completo e nuova approvazione                    |
| AI-003 attivazione provider              | in attesa di Marco                                                   | Setup sicuro chiave e autorizzazione d'uso; non chiederla in chat                                                   | Nessuna spesa implicita; prima live call solo dopo completamento del gate                         |
| AI-004 autopilot                         | futuro                                                               | Definire dashboard, regole, ambiti, audit e approvazioni                                                            | Nessuna attivazione autonoma o autorità desunta da messaggi Tony                                  |

Nell’ambito del lavoro richiesto, se una voce è bloccata scegliere la prossima
attività pronta già autorizzata. Una domanda sullo stato non autorizza nuovi edit.
Dopo ogni unità annotare file/prove/commit e passo successivo qui, senza riscrivere
lo storico sottostante.

## 17 ottobre11:34 — invio e monitoraggio ristretto

[Consenso/invio/monitor e produzione](intake-20261017-send-monitor.md),
report condiviso aggiornato per publisher autorizzato. Unico outgoing11:34 con testo
esatto e una spunta, non consegna/lettura. Monitor esistente ACTIVE10min verificato.
Filtri già deployati: ambiente GitHub etichettatoProduction success per e26ebd9,
metadati Vercel e HTTP pubblico200; nessun nuovo deploy o collaudo autenticato remoto.
Mandato condizionato ai soli filtri se Tony li richiede, non altre feature.
Prossimo ciclo solo delta dopo11:09, nessun reinvio/audio, nessun lavoro duplicato.

## Incarico manuale 17 ottobre — testi e filtri asset

Stesso job/request/intake213, nessun duplicato. Consenso resolved/locked verificato;
ponte pubblicato dalla regia, nessun reporter/ACL/callback creato dall’esecutore.
[Analisi](intake-20261017.md), CAP-003 privata e [report](regia-status.json).
L’audio escluso da Marco supera il precedente blocco tecnico. Menu File chiuso;
nessun testo composer modificato. Testi diretti10:56–11:04 analizzati, non audio.

Filtri Area/Phase consegnati nel commit **d7dcb8f**, push main verificato sulla ref
remota. **95 test unitari/PostgreSQL,10 API**, typecheck/lint/build/formato e browser
desktop1440×1000/mobile390×844 passati, esclusivamente demo locale sintetica.
Filtri AND, zero risultati/Clear anche da tastiera, metadati mancanti, cambio progetto
e hash import verificati; geometria mobile senza overflow. Screenshot privati in
output/playwright. Primo batch browser: aspettativa fixture errata (UPS contractor,
non client); corretta a SWB, batch finale riuscito. Revisione indipendente read-only
senza rilievi codice; titolo stale del registro corretto. Browser/server QA chiusi.
**Vercel success** del commit app verificato17ott09:12UTC (11:12 Europe/Rome),
status Deployment has completed aggiornato09:12:11Z. Prove autenticate solo locali.
Bozza `tony-text-feedback-20261017 v1` privata, impronta nel report, da approvare sul
testo esatto; nessun invio/composer. Il fallback audio resta ritirato.

Prossimo passo di prodotto: sequenza tipica da Tony; definire appartenenze multifase
e riuso/aggiornamento specifiche prima del flusso AI. Chiave più avanti, nessuna live
call o nuova richiesta credenziali. Project Health attende risposta alla domanda16ott.
Nessun nuovo timer: dopo la chiusura occorre richiesta manuale.
Il primo avvio server e test API nel sandbox ordinario hanno avuto EPERM sul loopback,
non errore app; verifiche locali riprese col permesso appropriato.
next-env.d.ts preesistente preservato. Nessun provider/DB remoto/automazione/invio.

## Checkpoint di pausa e ripresa manuale — 16 ottobre 2026

Solo registrazione della pausa richiesta dalla coordinatrice e già coerente con
le istruzioni di Marco in AGENTS. Verificato file automazione PAUSED in sola lettura;
nessuna chiamata per modificarla, CUA, nuova acquisizione, download, codice o invio.
Consegna applicativa f7ed997 e intake540aa54/88705f8 restano le ultime prove.
Report regia riallineato a pausa e attese note, senza estendere copertura14:14;
nessun adapter API o aggiornamento dashboard attestato qui. Vecchia proposta ACTIVE
archiviata/non applicata; non chiedere di nuovo di approvarla mentre il progetto è
in pausa. Prossima unità solo manuale: acquisire il contesto e poi l’incarico preciso.

Controlli superati: coerenza pausa/copertura, JSON, 70 link locali e formato/diff;
nessuna suite o deploy app richiesti. Il commit che contiene questo checkpoint
è **990df2e45b89c1dec1807c3123da2bdd10c4832d**, normale push main verificato.
La chiusura documentale successiva e il suo push sono in
`output/agent-heartbeat-state.json` e nella cronologia Git.
next-env.d.ts preesistente preservato e fuori commit.

## Intake consolidato 14:14 e fresh check circa14:22 — 16 ottobre 2026

Un blocco indipendente di sola lettura CUA delegato; root ha analizzato i materiali
già acquisiti, recuperato/verificato l'URL playlist e distinto richiesta esplicita,
interpretazioni e attese nel [nuovo intake](intake-20261016-1414.md). Nessuna nuova
funzione chiaramente specificata rispetto alle consegne già concluse: non ripetute
implementazioni o suite applicative. Richiesta pagina progetto simile al riferimento
esplicita, comportamento/percorso ancora indefiniti; playlist leggibile solo come
titolo/footer, nessuna lezione o video analizzato.

Fetch riuscito, HEAD/origin/main **0/0** a96f03f9 all’avvio; checkout con modifiche
locali precedenti e next-env.d.ts preservati, nessun pull/reset/stash. Nuovi dati
solo documentali: copertura14:14, invio V3 riferito, bozze superate, attesa Tony vs
limite tecnico CUA, metadati CAP-001. Nessuna scrittura DB, provider o spesa.
AGENTS/README e scheduler non modificati: il precedente rifiuto sulla persistenza
ACTIVE è distinto dall’intake già autorizzato e non viene aggirato.

Verifiche documentali superate: provenienza/byte/hash/ignore, contratto JSON,
63 link locali, formato e diff. Raw V3 non copiato nei documenti; AGENTS/README
byte-identici a HEAD. **Intake540aa54bfa464da98e991b5e234c105e0a1a443f**,
normale push main verificato contro la ref remota; chiusura successiva solo
documentale. Nessun nuovo codice/test/deploy applicativo verificato: le prove
app restano quelle di f7ed997. Prossimo lavoro utile **solo dopo ripresa manuale**: acquisire nuovo Excel e delta
oltre14:14 quando CUA disponibile; valutare eventuale risposta Tony. Nessun invio autonomo.

## Ciclo 16 ottobre 11:53 UTC — riconciliazione in attesa di approvazione

Stato storico: proposta ACTIVE successivamente superata dalla pausa corrente;
nessuna richiesta di riattivazione rimane aperta.

Configurazione osservata: automazione esistente `agente-progetto-tony` ACTIVE ogni
10 minuti, scheda ufficiale e file letti; nessuna modifica scheduler eseguita qui.
Le istruzioni persistenti restano quelle precedenti PAUSED: **due rifiuti auto-review**
hanno bloccato il commit che proponeva ACTIVE. Anche la verifica della richiesta
umana riferita via read_thread della coordinatrice è stata rifiutata come prova
non affidabile per sovrascrivere AGENTS. Serve conferma diretta di Marco in questa
chat prima di applicare/pubblicare quella modifica. Nessun workaround, commit o
push di questo ciclo. Proposta completa conservata localmente in
`output/review/tony-monitoring-proposal-20261016.patch`, non versionata né operativa.

Lettura CUA diretta parziale della sola chat Tony: lista ultimo messaggio **13:04**,
corpo con allegati già noti12:24/12:28; scroll successivo fallito **noWindowsAvailable
(-10005)**, nessun retry. Copertura completa resta13:04 riferita dalla coordinatrice;
intervallo successivo **non verificato**, non zero nuovi. Allegati nuovi zero,
totale17; nuovo Excel non acquisito. Nessun invio o modifica del composer.

[Report locale per la regia](regia-status.json) nello schema esecutore letto da Mea:
fonti e lacune, prove precedenti distinte, proposta inglese popupv2 da riconciliare
con la v1 della dashboard. Non approvata/inviata; nessun adapter automatico o
aggiornamento TV attestati. Nessun file Mea modificato o callback interchat.
JSON/contratto e binding verificati, link/formato/diff passati sulla proposta;
nessun codice, test applicativo, DB remoto, provider live o nuovo deploy.
Alla chiusura di quel ciclo note e report erano locali. La proposta ACTIVE nella
patch resta non applicata: il nuovo intake14:14 è un’attività distinta.

## Popup asset e tag UX-004 — 16 ottobre 2026

Richiesta di Marco tramite chat operativa: continuare Tony e implementare la parte
chiara del nuovo intake, senza duplicare la lettura WhatsApp. Fonti riferite
MSG-20261016-1241/1302/1304 nel [contratto intake](intake-20261016-asset-popup.md).
Un solo blocco documentale indipendente delegato (intake/manifest); implementazione,
integrazione e verifiche centrali. Stima iniziale **12.000–20.000 token**, senza tetto
concordato; consuntivo puntuale non disponibile, nessun costo dedotto.

Nuovo asset in dialogo accessibile **Add asset & tags**, con tag richiesti prima
dei metadati secondari, Project ID corrente readonly e Phase visibile. Anteprima,
motivo e salvataggio restano nello stesso popup; annullamento/Escape senza mutazioni,
focus contenuto e ritorno al pulsante iniziale. Close 44×44, pannello scrollabile e
contenuto nel viewport mobile. Asset ID duplicato rifiutato, modifiche dopo anteprima
la invalidano. Modifica esistente inline con Internal ID readonly. Parent asset
esplicitamente gerarchico; GROUP non implementato per deduzione. La scelta dei tag
registra obblighi; **Create missing tag activities** resta un'azione successiva
esplicita per creare task/schede, senza generazione automatica al salvataggio.
Nessun cambiamento di schema, API, permessi o modello di persistenza.

Prove: **91 test unitari/PostgreSQL, 10 API demo**, typecheck, lint, build e formato
passati; diff pulito e 82 link locali verificati, detector UI senza rilievi. QA locale isolata **1440×1000 / 390×844**: ID duplicato,
preview senza mutazioni, invalidazione preview al cambio Phase, salvataggio di asset
sintetico con L2A/L3 e fase, versione incrementata, ricaricamento e modifica inline.
Date/programme, asset preesistenti e task identici prima/dopo; nessun task tag
creato implicitamente. Tab nel dialogo, Escape/cancel, focus restituito e draft
non riusato nel progetto vuoto; worker senza accesso creazione. Nessun overflow
o errore applicativo rilevato. Un solo batch UI delimitato desktop/mobile, nessun
difetto da correggere: niente ulteriore giro di polish. Catture private
`output/playwright/asset-popup-20261016-*`. Server locale fermato; sessione headless
chiusa/non più aperta, desktop utente non coinvolto. next-env.d.ts originale
ripristinato dalla copia preesistente, escluso dalla consegna.

**Commit applicativo f7ed9977fca32d4ebf6834453016bc4a1f19f3a7**, normale push main
verificato contro la ref remota. **Vercel success / Deployment has completed**
verificato il 16 ottobre alle **13:30 Europe/Rome** (11:30 UTC):
[deploy del commit](https://vercel.com/macrobets-projects/time-tracker-tony/HbhyMAWLmRKqYLVdzygjqUDx1Pau).
`/commissioning` anonimo risponde HTTP 200 con meta redirect alla pagina iniziale
`/`; nessun collaudo autenticato o salvataggio su Production. Le verifiche
autenticate riguardano esclusivamente la demo locale. La successiva chiusura
documentale non cambia il codice applicativo.
Nessun DB remoto, seed, provider live o messaggio esterno. Nuovi allegati acquisiti
**zero**, totale 17; nuovo Excel, GROUP/ADD DATA, playlist e Project Health restano
punti aperti. Prossima unità solo su richiesta manuale di Marco, heartbeat PAUSED.

## Dashboard UX-003 — 16 ottobre 2026

Stima iniziale comunicata: **18.000–30.000 token** per blocco delimitato, senza
tetto concordato o costo monetario dedotto. Consuntivo puntuale token non disponibile,
non presentato come misurato. Un solo blocco helper/test delegato, integrazione/UI
e verifica centrali; nessun lavoro sulla piattaforma aziendale degli agenti.

Implementazione e semantica nel [contratto dashboard](intake-20261016-dashboard.md).
Prove: **91 test unitari/PostgreSQL, 10 API demo**, typecheck/lint e build passati.
QA locale headless 1440×1000 e 390×844: nove TOTAL/COMP/LATE confrontati con il
numero di record nei drill-down di progetto, L2A e P1 issue; hint hover e apertura
con tastiera/touch; overdue spostato fuori dashboard, accesso da More, ricerca,
clear, paginazione, progetto vuoto. Worker reindirizzato dalla nuova route. Nessun
overflow mobile; una correzione batch di compattezza fasi/contatori e una conferma
finale, poi stop. Catture private `output/playwright/dashboard-20261016-*`. Log
dev con warning preload CSS/HMR, nessun errore applicativo rilevato. Detector UI
senza rilievi. Build finale dopo correzione UI passata.

**Commit applicativo 699d019f7320db72d8b5e7f5d562a8019c93e17d**, normale push main
verificato contro la ref remota. **Deploy Vercel success / Deployment has completed**
verificato il 16 ottobre alle **12:50 Europe/Rome** (10:50 UTC):
[deploy del commit](https://vercel.com/macrobets-projects/time-tracker-tony/Anfra3S7SpLqeU9ZB3Xd39ghRYVj).
Nuova route `/overdue` raggiungibile anonimamente, HTTP 200 con redirect Next al
login; nessun dato progetto esposto. Prove autenticate soltanto nella demo locale,
nessuna verifica autenticata o scrittura su Production. La chiusura documentale
successiva non cambia il codice applicativo.

Nessun dato cliente importato, migrazione, DB remoto, chiamata provider o messaggio
esterno. Heartbeat PAUSED; nessun riavvio automatico. `next-env.d.ts` preesistente
preservato. Successiva unità su richiesta: regole Project Health (ambito e criteri),
e CX-009 gruppi; nessuna nuova domanda sugli ID. Due screenshot restano senza originale
salvato: non riprovare acquisizione mentre Marco usa il desktop.

## Passaggio all'avvio manuale e backup della conoscenza — 16 ottobre 2026

Richiesta esplicita di Marco, trasmessa dalla chat operativa: fermare il consumo
periodico e recuperare la collaborazione da qualsiasi nuova chat del progetto.
Aggiornati AGENTS, README, indice, stato, recap e lezioni; cronologia preservata e
ACTIVE qualificato come storico. La skill generale portabile conserva solo il
metodo di apprendimento, senza dati Tony o nuove autorizzazioni.

Unità esclusivamente documentale/configurazione: link e bootstrap sottoposti a
revisione mirata indipendente, skill validata con quick_validate; nessuna nuova
suite applicativa, implementazione, migrazione, scrittura DB, chiamata live,
lettura WhatsApp o deploy richiesto. Le prove applicative restano quelle di CX-010.
Controlli di questa unità: 81 link Markdown locali con destinazioni/ancore validi,
formato e diff; revisione indipendente del bootstrap e dei casi di routing della
skill. `capture-working-lessons` installata in `~/.codex/skills` con discovery
automatica normale; copia personale fuori Git, sorgente portabile versionato in
`tools/skills/capture-working-lessons`, identico byte per byte. Nessuna istruzione
globale modificata. Il nuovo catalogo skill richiede una nuova chat/sessione;
nessuna nuova chat di prova aperta per Marco.

I 14 originali privati sono presenti e corrispondono per byte/SHA-256 al manifest
(controllo indipendente di questa unità); non sono inclusi nel backup Git.

Prossima ripresa **manuale**: rispondere al compito concreto di Marco; usare
il report completo 12:24–12:31 già registrato, senza duplicare acquisizioni. Per CX-009
mancano ancora regole di gruppo, AI-003 attende setup chiave e DATA-001 target e
piano approvato. Non proseguire in background né riproporre la domanda sugli ID.

## Consegna CX-010 — 16 ottobre 2026

Programme ID opzionale nel progetto, Client asset ID e attività primaria dell'asset:
UI Programme con anteprima/motivo/conferma, ricerca e form Assets, contesto nelle
schede task e nei report, import/export CSV/JSON e contesto dati Copilot. ID interni
immutati, vecchie importazioni compatibili; riferimenti estranei al progetto rifiutati.
Modifiche dei soli metadati conservano date e baseline esattamente. Il modello resta
un programma per progetto; nessuna associazione dedotta sugli asset reali. Esempi
nuovi solo nella demo sintetica Northbank.

Prove centrali: **86 test unitari/PostgreSQL, 10 API demo**, typecheck, lint, build
e formato superati. Browser isolato locale: 1440×1000 e 390×844, programma pieno
/vuoto, anteprima senza mutazioni e conferma Programme ID, modifica Client ID e
attività primaria con consegna/tag/task/date invariati, ricerca Client ID, scheda
test con entrambi i riferimenti e assenza di overflow mobile. Catture private in
output/playwright/cx010-*.png. Un avviso hydration iniziale durante HMR/cattura
riguarda lo stile caret iniettato dalla cattura; nessun errore applicativo nuovo
osservato nei percorsi successivi. Controllo detector UI: nessuna segnalazione.

Commit applicativo **77b74d75104dcdb21e681a84d1381f12358df7f9**; normale push main
verificato contro SHA remoto. **Vercel success**: «Deployment has completed»,
controllato il 16 ottobre alle 10:07 UTC. [Deploy del commit](https://vercel.com/macrobets-projects/time-tracker-tony/429Eg2e8qhasfVSLhUGEW55TCY1D).
Collaudo autenticato solo locale; nessuna prova di salvataggio su Production.
La successiva chiusura del registro è documentale e non cambia il codice applicativo.
Nessuna migrazione, scrittura DB remota, chiamata provider o attività WhatsApp
in questo ciclo. La risposta «Both required» resta fonte riferita da Marco,
non una nuova lettura diretta di questa chat. next-env.d.ts preesistente preservato.

Prossimo passo: definire CX-009 (identità dei gruppi, membri espliciti, schede e
risultati condivisi, effetti delle modifiche ai membri) prima di implementare
propagazioni. AI-003 e DATA-001 mantengono i gate già registrati; non ripetere la
domanda sui riferimenti programma/attività, risolta.

## Copertura iniziale storica — 15 ottobre (superata dallo stato corrente)

- Chat Tony McIntyre identificata nella sessione WhatsApp desktop esistente.
  Letti i messaggi di progetto del 13–15 ottobre fino alle 19:20 del 15 ottobre;
  consultato anche il contesto login del 12 ottobre. Lo storico precedente non è
  stato riletto integralmente. Contenuti estranei al progetto esclusi dal registro.
- Salvati 14 allegati: dimensioni, SHA-256 e limiti di analisi nel
  [manifest](attachments/manifest.md). Analisi dello ZIP in [analysis.md](analysis.md).
- Contesto già letto nel repository: `AGENTS.md`, `README.md`,
  `docs/tony-development-plan.md`, `docs/architecture.md`, `docs/use-cases.md`,
  `docs/import-analysis.md`; ispezione iniziale di `Overview.tsx` e
  `CommissioningReport.tsx`.
- Stato locale iniziale: ramo corrente, HEAD `fabd1ba`; modifica preesistente a
  `next-env.d.ts` (riferimenti generati da `.next/types` a `.next/dev/types`).
  Preservata. Nessun segreto esposto e nessuna operazione sul database remoto effettuata.
- Storico: heartbeat creato ACTIVE ogni 15 minuti il 15 ottobre; dal 16 ottobre è PAUSED per scelta di Marco. Usare lo stato corrente per la ripresa manuale.

## Contesto storico, da non confondere con nuovi feedback

Da qui in avanti sono conservate le fasi precedenti. «Prossimo passo», ACTIVE,
bozze e autorizzazioni descrivono il momento indicato, non istruzioni correnti.
Prevalgono sempre lo Stato corrente sopra e AGENTS; le domande ID sono risolte.

Il piano di settembre descrive dashboard commissioning, registro asset/P6,
baseline/forecast, livelli configurabili, workflow e report. Il codice locale
contiene già grafici di riepilogo e report filtrabili. Questo non dimostra che il
deploy visto da Tony contenga lo stesso codice o gli stessi dati. I riferimenti
storici agli Excel non attestano la disponibilità locale degli originali oggi.

## Fonti della nuova acquisizione

Tutti i messaggi sono di Tony salvo indicazione. Le descrizioni sono parafrasi;
le virgolette riportano citazioni brevi. Riferimenti stabili per le prossime sessioni.

| ID                     | Data e ora          | Richiesta o contesto verificato                                                                                                                        | Allegato    |
| ---------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| MSG-20261013-01        | 13/10 11:09         | Team e riferimento colori: «COLOURS CAN BE THIS»                                                                                                       | ATT-001/002 |
| MSG-20261013-02        | 13/10 11:18 e 13:05 | Link Primavera P6 API, dice che si può automatizzare per progetto; link non aperto                                                                     | —           |
| MSG-20261013-03        | 13/10 11:26–11:27   | Numeri più vicini, colonne come screenshot; propone cerchi e stella per critical path con formulazione interrogativa                                   | ATT-003/004 |
| MSG-20261013-04        | 13/10 14:04         | Completamento costruzione separato dai tag; riepiloghi Issued/Rejected/Approved with comments/Approved, colonne I/R/C/A; click apre lista e stato task | —           |
| MSG-20261014-01        | 14/10 13:30–13:31   | Schema da aggiungere a commissioning dashboard; tag completion e sezione separata per Client Supplied Assets                                           | ATT-005     |
| MSG-20261014-02        | 14/10 14:47–14:48   | Foglio Status come riferimento per tag progress con più colonne; colonna al 100% si restringe e si riapre al click; cerchi dashboard aprono dettaglio  | ATT-006     |
| MSG-20261014-03        | 14/10 15:29         | Invia ADD PROJECT.xlsx                                                                                                                                 | ATT-007     |
| MSG-20261015-01        | 15/10 15:19–15:20   | Screenshot e primo ZIP, realizzati tramite AI; non sa come provarlo                                                                                    | ATT-008/009 |
| MSG-20261015-02        | 15/10 17:34, Marco  | Dice che esaminerà il risultato per capire come usarlo; messaggio già presente, non inviato dall'assistente                                            | —           |
| MSG-20261015-03        | 15/10 18:32         | «I WILL PLAY A LITTLE MORE»                                                                                                                            | —           |
| MSG-20261015-04        | 15/10 18:56         | Invia lo ZIP più recente cx-planner01-project-configuration.zip                                                                                        | ATT-010     |
| MSG-20261015-05        | 15/10 18:57         | Scheda asset tabellare, import/export; tracciare cambiamenti, ultimi tre in riepilogo, click su storico completo di edit/upload/download               | —           |
| MSG-20261015-06        | 15/10 18:57–18:59   | Dice che l'AI si era fermata, poi funziona di nuovo; non equivale a collaudo del software                                                              | —           |
| MSG-20261015-07        | 15/10 19:01         | Obiettivo principale: scheda Gantt come MS Project per governare il programma                                                                          | ATT-010     |
| MSG-20261015-1902      | 15/10 19:02         | Nuovo ZIP asset/audit/import-export; Tony non sa se sia valido                                                                                         | ATT-011     |
| MSG-20261015-1908      | 15/10 19:08         | Screenshot MS Project Timeline                                                                                                                         | ATT-012     |
| MSG-20261015-1910      | 15/10 19:10         | Programme overview per fasi, percentuali sample                                                                                                        | ATT-013     |
| MSG-20261015-1913/1914 | 15/10 19:13–19:14   | Stato verso completamento tag; sigle I/R/AC/A                                                                                                          | —           |
| MSG-20261015-1916      | 15/10 19:16         | Gestione asset/programmi semplice, tag richiesti via checkbox                                                                                          | —           |
| MSG-20261015-1918      | 15/10 19:18         | Gantt compatto, albero categoria/fase/piano/area                                                                                                       | —           |
| MSG-20261015-1920      | 15/10 19:20         | Preferisce la nostra versione; lo ZIP crea troppe pagine                                                                                               | —           |

## Attività

### Ciclo di implementazione autorizzato da Marco

**Regola corrente:** nessun altro messaggio a Tony ora. Per il futuro, bozze
brevissime in Codex; nel composer solo su richiesta esplicita e Invia a Marco.
Ogni eventuale invio richiede conferma sul testo concreto. Non correggere gli invii. La precedente autorizzazione
all'invio autonomo è superata; subagenti e push main restano autorizzati.

Per questo ciclo Marco ha autorizzato subagenti e commit/push progressivi su main,
con controlli completi. La pianificazione autorevole vive nell'app; P6 e gli ZIP
sono riferimenti funzionali. Il backend Next.js/Neon esistente resta in uso.
L'autorizzazione ai push non autorizza ulteriori messaggi WhatsApp.

Il motore è pubblicato su main con `82445eb`; l'integrazione UI, asset, audit e
riepiloghi con `3929285`. Push verificati. Nessuna migrazione o scrittura sul DB
remoto; nessuna verifica di disponibilità del deploy completata.

Assunzione tecnica reversibile per il primo motore: calendario lunedì–venerdì,
nessuna festività implicita; durata inclusiva, dipendenza FS con successore dal
giorno lavorativo successivo e lag non negativo. Le date inserite sono vincoli
minimi; avanzare un predecessore ricalcola anche i successori. Il calendario è
esplicitato nell'interfaccia; non è una sincronizzazione P6.

| ID      | Attività                                    | Stato del ciclo          | Evidenza / limite                                                                                                                                                                  |
| ------- | ------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OPS-001 | Istruzioni, registro, bozze e archivio      | completata               | Originali privati ignorati da Git; nessuna automazione                                                                                                                             |
| OPS-002 | Acquisizione e analisi                      | completata               | 13 allegati; lettura messaggi fino alle 19:20, invio approvato 19:23                                                                                                               |
| OPS-003 | Confronto col codice                        | completata               | analysis.md conserva l'analisi iniziale e il delta implementato                                                                                                                    |
| CX-001  | Gantt persistente, date/durate e dipendenze | completata nel perimetro | /schedule, FS e lag, baseline, anteprima, ripple, controllo cicli e revisioni; calendario lun–ven senza festività; critical path e altri tipi di legame non implementati           |
| CX-002  | Registro asset e import/export              | completata nel perimetro | Tabella ricercabile/paginata, CSV asset e JSON registro, anteprima, ID stabili, metadati e gerarchia; import XLSX diretto non implementato                                         |
| CX-003  | Storico di progetto                         | completata               | Ultimi tre e storico paginato: revisioni, task/evidenze ed export reali; download registrato quando il server prepara il file, non come ricevuta browser                           |
| CX-004  | Costruzione e tag, I/R/AC/A                 | completata nel perimetro | Stato review separato da workflow/esiti, conteggi e drill-down; ruoli esistenti; transizioni/approvatori specifici ancora da definire                                              |
| CX-005  | Client Supplied                             | completata               | Campo true/false/non classificato; sezione e denominatori basati solo su flag esplicito                                                                                            |
| CX-006  | Configurazione fasi/progetto                | parziale                 | Tipo/località/MW e label/colore dei livelli canonici, checkbox di applicabilità asset; matrice disciplina × onsite/offsite e nuove sigle non implementate in attesa di chiarimento |
| CX-007  | Riepiloghi compatti e colonne richiudibili  | completata nel perimetro | Numeri, barre fasi, matrice categoria/località e colonne al 100% approvato richiudibili; nessuna criticità calcolata senza un motore critical path                                 |
| CX-008  | Team ricerca, filtri e viste                | completata nel perimetro | Persona/azienda, ruolo, lavoro/stato, lista/schede e dettaglio; nessun nuovo ruolo amministratore per team                                                                         |

## Decisioni e interpretazioni

- Regola corrente per WhatsApp: bozze brevissime in Codex; composer solo su richiesta
  esplicita. Ogni invio richiede conferma di Marco sul testo preciso.
  Non alterare gli invii già effettuati.
- La delega tecnica a implementare è stata autorizzata da Marco (non quella a inviare
  messaggi autonomamente): quattro subagenti hanno lavorato su asset, audit, dashboard/team e intake Tony,
  con integrazione e controllo centrale.
- Tony ha precisato **I/R/AC/A** (19:14), chiesto checkbox asset/tag (19:16), Gantt
  compatto e albero categoria/fase/piano/area (19:18), preferito la nostra versione
  rispetto alle molte pagine dello ZIP (19:20). Fonte: [intake](intake-1912.md).
- Le review esplicite contano come approvate solo in A. Per i tag preesistenti
  senza review si mantiene la precedente approvazione da workflow completato,
  indicata come legacy. Nessuna conversione o backfill implicito. AC non è A;
  esito test, progresso programma e stato task restano separati.
- Lo storico viene conservato nel documento commissioning sul server e non
  distribuito nel bootstrap ai worker; consultazione ed export richiedono
  appartenenza al progetto e permessi management/modulo esistenti.

## Domande aperte e perimetro residuo

1. Chi può impostare AC/A, con quali transizioni e precondizioni? Tony non ha
   risposto alla domanda sui ruoli; non sono stati creati nuovi privilegi.
2. Qual è la classificazione Client Supplied reale? Il campo è pronto ma non
   vengono attribuiti flag in base al fornitore o al nome dell'asset.
3. Confermare W1/W2/W3, L21, i2/i3 e significato di L5 prima di nuove tassonomie.
   Matrice disciplina/onsite-offsite e amministratore per team restano da definire.
4. Se occorrono altri legami, festività o critical path, definirne le regole.
5. Deploy applicativo CX-010 riuscito; eventuale collaudo autenticato di Tony sui dati
   autorizzati non attestato. Il push non dimostra da solo un deploy riuscito.

## Esito delle sessioni

### 16 ottobre 2026 — DATA-002, preflight locale

Heartbeat coordinato con **Find login instructions**, che ha completato
acquisizione e analisi senza implementare DATA-002. Nessun accesso desktop o
WhatsApp ripetuto da questo ciclo; copertura aggiornata dalle evidenze di quella
chat, non da una nuova lettura del heartbeat. Nessun invio effettuato.

Intake già completato versionato separatamente in d4da66a, senza cambiare la
bozza o gli originali. Implementati `scripts/preflight-assets-xlsx.py`, sette
test sintetici Python e [guida](asset-preflight.md). Rapporto privato ignorato
`output/asset-preflight/att-014.review.json`: 1.354 candidate, 1.164 nomi distinti,
179 nomi ripetuti, 190 righe eccedenti, nessun duplicato esatto; nota A705 esclusa
e conservata. Provenienza, metadati originali, formule/cache separate e campi
mancanti conservati. FR e Design phase restano separati.

PASS: sette test, conteggi indipendenti riconciliati, hash sorgente invariato,
due report byte-identici, riconciliazione di tutte le 25.465 righe dopo l'header,
rifiuto di sovrascrittura, formato documenti e diff. Export Google Sheets senza
dimensioni gestito calcolando l'estensione in sola lettura. Nessuna macro,
formula o collegamento eseguito, nessun ID/livello/gruppo inventato.

Questa è una utility locale e non cambia l'app: suite Next/API/UI già passate non
ripetute, nessuna migrazione, DB remoto o live API. Prossimi passi: chiarire
Schedule ID e regole/identità dei gruppi prima di CX-010/CX-009; attivazione AI
ancora rinviata a Marco. Non usare il rapporto come payload di importazione.

### 16 ottobre 2026 — nuovi messaggi ed Excel asset

Marco ha chiesto elaborazione e risposta WhatsApp e ha ribadito la conferma
personale dell'invio. Lettura diretta della chat Tony già aperta, senza aprire
chat estranee, fino al messaggio 20:56 del 15 ottobre. Acquisiti i nuovi
MSG-20261015-2041/2054a/2054b/2056 e ATT-014. Dettagli e mappatura in
[intake-20261016.md](intake-20261016.md).

Originale privato salvato senza risalvarlo, 1.417.083 byte, SHA-256 verificato;
ignorato da Git. Lettura con Python bundled/openpyxl e confronto del codice
delegato in sola lettura, integrazione centrale. Quattro fogli, 1.354 righe
candidate e 1.164 nomi distinti; 179 nomi ripetuti, nessuna riga candidata
completamente identica. Escluse nota libera e righe vuote/template. Le cache
non dimostrano il ricalcolo; nessuna macro o collegamento esterno eseguiti.

Chiarite le differenze tra fonte e modello: ID interno separato dai riferimenti
cliente/programma, FR distinto da Design phase numerica, gruppi nominati distinti
dalla gerarchia parentAssetId. Nessuna deduplica per nome, livello dedotto o
propagazione di stato. Nuove unità DATA-002/CX-010 e CX-009 aggiornate.

Aggiornati PRODUCT, manifest, registro e bozza brevissima in drafts.md. Non
modificata l'app e non importati dati in FieldTrack. Nessuna query/scrittura DB
remota, chiamata AI o nuova spesa. Composer lasciato vuoto, nessun messaggio
inviato. La bozza non dichiara funzioni nuove implementate. next-env.d.ts
preesistente preservato. Test applicativi non ripetuti per questa unità
documentale; controlli pertinenti: hash/ignore originale, coerenza conteggi e
riferimenti, formato documenti e diff. Commit/push non eseguiti in questa unità.

**Aggiornamento successivo della stessa sessione:** Marco ha chiesto di scrivere
la bozza su WhatsApp per inviarla personalmente. Inserito il solo testo di
drafts.md nella chat Tony McIntyre già aperta. Testo integrale verificato nel
composer, pulsante Send disponibile, nessun click Invia e nessun tasto Return.

**Prossimo passo:** invio manuale di Marco della bozza in WhatsApp. Lavoro tecnico
indipendente pronto: preflight XLSX soltanto locale con provenienza e anomalie,
senza payload importabile o DB. Chiarimento da Tony: Schedule ID di programma o
Activity ID della singola attività. Regole schede di gruppo ancora aperte.

### Aggiornamento acquisizione e comunicazione

Letti ulteriori messaggi di Tony fino alle **19:10**: alle19:02 invia
cx-planner02-assets-audit-import-export-energisation.zip (ATT-011), precisando che
non sa se sia valido; alle19:08 screenshot MS Project Timeline (ATT-012), alle19:10
Programme overview (ATT-013), che definisce un bel riepilogo progetto. Tre nuovi
originali privati salvati: totale13. Agenti asset/audit ne hanno letto staticamente
le sezioni pertinenti; immagini viste dal root, senza importare dati demo.

**OUT-20261015-01, 19:12, invio verificato UI:** prima della revoca, inviato un
aggiornamento: conferma lettura ZIP/screenshot, Gantt operativo come priorità,
asset/import-export/storico in sviluppo, uso di dati reali; domanda su separazione
I/R/C/A dal progresso/test e su chi approva tag. Non dichiarava rilascio o test
completati. Testo integrale conservato in WhatsApp; nessuna modifica/cancellazione.
Marco ha poi chiesto messaggi brevissimi e infine revocato l'invio autonomo.
Intake successivo delegato in sola lettura, senza permesso di composizione/invio.

### Invio singolo approvato e punto di ripresa

**OUT-20261015-02, 19:23:** testo esatto approvato da Marco e inviato una volta:
“Got it Tony, keeping our version, with a compact Gantt and simple tag setup.”
Bolla e una spunta verificate; composizione vuota. Consegna/lettura non verificate.
Autorizzazione esaurita. Dettagli in [intake-1912.md](intake-1912.md).
Riprendere dopo le 19:23 con sovrapposizione ai messaggi delle 19:20.

### 15 ottobre 2026 — verifica dell'implementazione

- 51 test unitari/PostgreSQL PGlite superati; nessun contatto con Neon.
- 7 test API superati contro demo locale isolata: persist/preview, ripple task,
  stale revision, cicli/link mancanti, permessi e isolamento progetto, review,
  storico/export e flussi preesistenti. I test API vengono eseguiti in sequenza.
- Typecheck, ESLint, Prettier, diff check e build di produzione superati.
- Browser: viste desktop 1440 e mobile 390 per Gantt, dashboard, asset e team;
  creazione/anteprima/salvataggio/ricaricamento di un'attività demo verificati.
  Revisione finale: campi bloccati durante il calcolo, ID duplicati rifiutati
  nell'editor nuovo e baseline parzialmente fuori finestra correttamente ritagliata.
- Screenshot locali in output/playwright, esclusi da Git. Dati di test solo demo,
  reset al riavvio; nessun contenuto degli ZIP eseguito e nessuna migrazione remota.
- Modifica preesistente next-env.d.ts preservata. Nessun monitoraggio periodico.

### Verifica deploy successiva ai test locali

L’API pubblica GitHub/Vercel segnala **success / Deployment has completed** per
il commit applicativo `3929285` (Production, 17:41 UTC) e per `084c272`
(Production, 17:44 UTC). Il repository dichiara come homepage
https://time-tracker-tony.vercel.app. Il deployment specifico di `3929285`
è https://time-tracker-tony-roaorrlpw-macrobets-projects.vercel.app;
il suo percorso /schedule richiede autenticazione Vercel. La riuscita del deploy
è verificata. Il dominio principale risponde HTTP 200 a /schedule, senza
redirect a Vercel; il collaudo autenticato sui dati reali non è stato effettuato.

Marco ha chiesto un giro in Chrome visibile. È stata aperta una tab demo locale
http://127.0.0.1:3107/schedule; l’ultimo stato del subagente era Loading your
workspace, quindi non viene attestato il Gantt visibile o il foreground.
Il controllo UI è poi passato al subagente della chat vocale, evitando
navigazioni concorrenti. Nessun ulteriore messaggio a Tony autorizzato o inviato.

### Seconda fase — UX e demo locale

Marco ha richiesto percorsi comprensibili senza manuale, navigazione gerarchica,
stati vuoti utili e interfaccia mobile progettata. Autorizzati subagenti, test e
push UX; **esclusa qualsiasi scrittura su database remoto**. La precedente
revisione automatica ha rifiutato la possibilità di scrittura Production senza
target/isolamento/rollback verificati. Il [piano separato](local-demo-and-remote-plan.md)
prepara quei controlli e non viene eseguito.

**MSG-20261015-1953**, fonte riferita dalla chat vocale: il subagente ha letto un
nuovo messaggio di Tony delle 19:53; nell’asset setup i tag vanno definiti secondo
la tabella e ciascuno deve avere stato e scheda di test collegata. Questa è una
parafrasi del resoconto ricevuto, non una nuova lettura diretta del root; nessun
nuovo allegato segnalato. Le sigle/mappature ambigue rimangono da chiarire.

Risposta implementativa: dalla scelta dei tag richiesti per asset si apre la
scheda task del singolo tag, con stato del lavoro, review, risultato test, note ed
evidenze distinti. I task esistenti sono mantenuti; nessuna checklist cliente o
modello di test esterno viene inventato. Generazione dei tag mancanti esplicita
per l’intero progetto, senza duplicare gli obblighi già creati.

La demo locale opt-in aggiunge p-demo-rich e p-demo-empty. Nessun Excel di Tony
importato e nessun seed remoto eseguito. Le quantità e le regole sono nel piano.
La gestione dei feedback resta in questo registro e nelle istruzioni persistenti;
nessuna automazione/frequenza futura concordata e nessun invio WhatsApp autonomo.

### Comunicazione riferita dalla chat vocale — 20:07

**OUT-20261015-03**: la chat vocale riferisce invio del solo testo approvato
“Tony, the main part is done. I’m making a few improvements now.” alle 20:07,
con bolla e successivamente doppia spunta verificate dal suo subagente.
Questo root non ha effettuato l’invio né una nuova lettura WhatsApp.

Marco ora consente la preparazione nel composer **quando la chiede espressamente**,
lasciando a lui il click Invia. Non autorizza invii autonomi o compilazione generica.
Al controllo riferito, la bozza seguente era nel composer e **non inviata**:
“The next big thing is an AI assistant inside the app, helping you manage the
project, spot delays and update tasks just by chatting.” Il precedente secondo
messaggio rifiutato era stato sostituito; non risulta inviato. Terza bozza sul
compenso gestita dalla chat vocale, non da questo root.

La ricerca storica riferita ha trovato proposta time-tracker del 4 settembre a
1.500 €, tono colloquiale e accettazione di Tony. Il presunto primo versamento da
1.000 € ricordato da Marco non è stato verificato e non viene registrato come
pagamento avvenuto. Una bozza su un futuro assistente AI non implica funzionalità
consegnata o autorizzazione a implementare ora API/chat AI.

### Consegna della seconda fase

Fixture locale: commit `865315a`. UX: commit `aa8e67e`, navigazione principale Overview/Programme/
Assets/Tasks, More mobile, guida al primo utilizzo, liste mobile per programma e
asset, impostazioni/import/storico progressivi, risultato test separato dalla
review. La voce Online indica la rete del browser, non lo stato del database.

Verifiche effettive:

- 56 test unitari/PostgreSQL PGlite superati; cinque verificano fixture, riferimenti,
  grafo, idempotenza e separazione review/esecuzione. Test fixture ripetuti dopo
  l’allineamento dei progressi e dei nomi, con esito positivo.
- Tutti i 7 test API superati su 127.0.0.1:3107 in modalità demo, con DATABASE_URL
  e DATABASE_URL_UNPOOLED vuote. Assert multi-progetto aggiornato alle membership,
  mantenendo i controlli 403/404. Nessun test API puntato alla produzione.
- Typecheck, ESLint, Prettier, diff check e produzione build superati. Detector
  Impeccable finale sui sette componenti modificati: nessun finding.
- Un batch desktop/mobile di stati vuoti e popolati, correzioni raccolte e una
  conferma. Nessun overflow pagina a 390 o 1440 px. Menu More, import via hash,
  primo programma salvato e primo asset/tag/scheda test provati nella sola demo.
- ID asset duplicato rifiutato; controlli bloccati durante l’anteprima; nuovo editor
  non chiuso dalla risposta precedente; scheda tag portata in vista e ancore sotto
  l’intestazione correttamente distanziate. Navigazione worker preservata.

I dati creati durante le prove sono stati azzerati riavviando soltanto il server
demo locale. Gli screenshot in output/playwright restano esclusi da Git.
La modifica next-env.d.ts preesistente è preservata. Nessun dato remoto importato,
nessuna credenziale letta per il piano e nessun WhatsApp mosso da questo root.

Prossimo punto di ripresa: feedback riferito delle 19:53 e comunicazione approvata
riferita delle 20:07; eventuali messaggi successivi non sono coperti. L’eventuale
popolamento remoto rimane subordinato a target esatto, isolamento e rollback
verificati e approvazione esplicita del piano. Non attivare API/chat AI sulla base
delle sole bozze commerciali.

### Aggiornamento comunicazioni riferito — 20:13–20:16

Fonte: verifica riferita dalla chat vocale; nessuna nuova azione WhatsApp del root.

- **OUT-20261015-04, 20:13:** Marco ha inviato manualmente “The next big thing is
  an AI assistant inside the app, helping you manage the project, spot delays
  and update tasks just by chatting.” Doppia spunta blu riferita come verificata.
  La bozza annotata prima come non inviata risulta quindi superata dall’invio.
- **MSG-20261015-2014, 20:14:** Tony conferma che è ciò che vuole, AI o casella
  testo, e aggiunge l’utilizzo durante una riunione. Parafrasi del resoconto.
- **OUT-20261015-05, 20:16:** Marco ha inviato manualmente “If you want to add AI,
  I’ll need to work on that a bit more. Shall we say another €1,000 for that?”
- **MSG-20261015-2016, 20:16:** risposta di Tony “No probs”. Registrata come
  assenso alla proposta economica, **non pagamento ricevuto** e **non perimetro
  tecnico definitivamente concordato**.

Al controllo riferito esiste una nuova bozza copilot → autopilot nel composer,
non inviata. Nessun permesso di inviarla per l’assistente. Ogni testo resta sotto
controllo di Marco; non muovere WhatsApp o alterare le bozze.

Backlog da definire in una fase separata: chat sui dati autorizzati del progetto,
aiuto su gestione/ritardi/task e uso in riunione. Prima chiarire comportamento,
accessi e modifiche proposte; approccio copilot con controllo, prima di eventuale
automazione. Nessuna integrazione AI/API avviata, nessun segreto creato e nessuna
scrittura remota autorizzata da questo scambio. Punto di ripresa riferito: 20:16.

### Identificazione database Production — verifica in sola lettura

Confermato di nuovo mode neon dall’endpoint pubblico. Estratti dalla sola
configurazione locale hostname Neon e database neondb, senza mostrare o salvare
URL completa/password; **nessuna prova che siano il target Production**.
Nessun collegamento/sessione CLI Vercel/Neon disponibile e nessun connettore già
collegato. Nessun browser visibile mosso e nessuna query SQL effettuata.

Il [piano](local-demo-and-remote-plan.md) ora contiene evidenza locale/Production
separata, intervento minimo nella dashboard Vercel/console Neon e un
[manifest concreto](demo-payload-manifest.json). Payload solo revisione, target
nullo: progetto proposto demo-northbank-20261015, 120 task e 120 eventi, JSON
progetto con 28 asset/100 attività/2 revisioni. Cinque account e tre aziende da
mappare, nessun provisioning implicito. Validazione offline superata; verifica
remota, target esatto e assenza ID ancora pendenti. Nessuna scrittura remota.

### Chiusura comunicazione e agente persistente — resoconto della chat vocale

- **OUT-20261015-06 / 20:19:** messaggi copilot/autopilot inviati secondo il
  resoconto; testo integrale non fornito al root, quindi non ricostruito o citato.
- **MSG-20261015-2021 / 20:21:** task collegati a check sheet tramite asset tag o
  gruppi asset; un task può applicarsi al gruppo. Tony offre una lista asset di
  esempio. Nessun nuovo file acquisito; requisito registrato come CX-009, non
  equiparato automaticamente al parentAssetId o ai tag per livello già esistenti.
- **OUT-20261015-07 / 20:23:** saluto finale unico inviato e letto, verifica
  riferita dalla chat vocale; testo non fornito, nessuna ricostruzione.
- Risposta successiva di Tony, **ora non rilevata** nel resoconto: dalla prossima
  settimana sarà via 10 giorni ma lavorerà da remoto. Nessuna data di consegna
  o disponibilità continuativa dedotta da questo messaggio.

Marco ha chiesto di non scrivere altro, di rendere persistente l'agente e di far
avanzare il progetto mentre Codex resta aperto. La chat vocale conferma creazione
**ACTIVE** del heartbeat **Agente progetto Tony** ogni 15 minuti in questa chat
(stato storico del 15 ottobre, superato da PAUSED il 16 ottobre).
Questo root non crea automazioni duplicate. README/AGENTS/stato sono il protocollo
per la ripresa; avvisi solo per cambiamenti utili o interventi necessari.

Marco autorizza esplicitamente l'impalcatura copilot ora, con esempi, prima della
chiave. La decisione credential gate è **chiave fornita più avanti dall'utente**;
nessuna richiesta ripetuta, creazione, riuso silenzioso, proxy Codex o chiamata a
pagamento. Discovery solo presenza: processo e .env.local senza OPENAI_API_KEY.
Nessun backend AI attivo dichiarato. La skill chiave resta applicabile al setup
futuro; questa istruzione utente autorizza scaffold senza live API.

Protocollo persistente verificato: heartbeat locale agente-progetto-tony di tipo
heartbeat, status ACTIVE al controllo del 15 ottobre, target storico
01a1407b-ee5f-72a0-bc3e-f883cdd78130; ora PAUSED, nessuna dipendenza da quel target per la ripresa.
Link locali dei documenti verificati, 13 originali riconciliati per dimensione e
SHA-256 e hash del payload di revisione verificato. Nessuna automazione creata
o modificata dal root. Prossima unità: AI-001/002, scaffold copilot autorizzato
con provider disabilitato e nessuna chiave/chiamata live.

Avvio AI-001/002 dopo push protocollo cc14c07: backend/permessi/proposte, provider
Responses disabilitato per default e UI copilot sviluppati in blocchi indipendenti.
Nessuna chiave presente (solo controllo booleano), nessuna live API, nessun DB
remoto. Root integra e verifica; non confondere scaffold in corso con AI attiva.

### Consegna Copilot — 15 ottobre 2026, 21:22 Europe/Rome

**0f80a4e**, commit e push su main verificati tramite ref remota; Vercel
`success / Deployment has completed` per lo stesso SHA. Il deploy è verificato
dal suo stato, mentre il collaudo autenticato è stato svolto esclusivamente nella
demo locale isolata. Smoke pubblico `/copilot`: bundle presente e redirect Next
verso `/` per sessione assente (HTML streamed HTTP 200 con meta refresh), senza
dati di progetto. Nessuna nuova migrazione o scrittura sul DB remoto.

- `/copilot`, link secondario/More, richiede ruolo di gestione e moduli Tasks e
  Commissioning; worker esclusi e progetto non assegnato non consultabile.
- Controlli reali: scaduti con date programma, test mancanti/non registrati e
  approvazioni distinte dai test; fonti navigabili e gruppi padre/figlio esistenti.
  Ricerca task disponibile al provider; testo dei record trattato come dato.
- Chat con esempi modificabili, stato onesto senza chiave, nessuna risposta finta.
  Provider server OpenAI Responses, URL fisso, `store:false`, chiave/modello/
  `COPILOT_ENABLED=true` tutti necessari. Fino ad AI-003 nessuna live call.
  Limiti: quattro richieste, sei tool call, 1.500 output token per richiesta,
  8.000 caratteri risposta, timeout complessivo 20 secondi. Cronologia limitata
  alla pagina e azzerata al cambio progetto; `store:false` non promette assenza
  di ogni conservazione provider.
- Proposte manuali già utili senza chiave: titolo, descrizione o priorità di un
  task, motivo, confronto prima/dopo e conferma separata. HMAC con segreto della
  sessione HttpOnly lato server; token di 10 minuti legato a utente/sessione/
  progetto/versioni. Token alterati, replay, progetto/task cambiati e permessi
  revocati rifiutati. Salvataggio/audit tramite operazione task esistente;
  scadenza, assegnatario, workflow, test, review e programma preservati.
- **76 test unitari/PostgreSQL e 9 API PASS**, inclusi 13 test trasporto provider
  con mock e sette test dominio/firma. Typecheck, lint, format, build e diff check
  PASS. Nessun test live. Controllo Impeccable dei file UI: nessun rilievo.
- QA centrale in un batch desktop/mobile e una conferma finale: 1440×1000 e
  390×844, demo piena/vuota, esempi, invio disabilitato, anteprima che non modifica,
  conferma che aggiorna versione/storico, reset al cambio progetto e link More.
  Nessun overflow orizzontale; prova completata senza page error. Log HMR iniziali
  durante edit/build concorrenti risolti con riavvio demo e caricamento pulito.
  Screenshot privati ignorati in `output/playwright/copilot-*`.

**Ripresa concreta:** AI-001/002 completate. Attendere il setup sicuro della
chiave e autorizzazione d'uso di Marco (AI-003); non richiederli nuovamente a ogni
heartbeat. Per DATA-001 serve l'accesso ai metadati Production Vercel/Neon
indicato nel piano; non eseguire import. Per CX-009 acquisire l'esempio asset se
diventa disponibile senza interferenza e chiarire identità/membri/stato condiviso
prima di implementare task di gruppo. Nessun nuovo messaggio Tony. Se non emergono
nuove prove o richieste, heartbeat silenzioso: non rifare UI/test appena conclusi.

### Heartbeat — 15 ottobre 2026, 21:24 Europe/Rome

Protocollo, PRODUCT e stato riletti; HEAD d7d78b3, unica modifica preesistente
next-env.d.ts preservata. Vercel `success / Deployment has completed` verificato
anche per d7d78b3. Nessuna attività implementativa rimasta in corso; nessuna suite
o QA ripetuta. PRODUCT allineato alla consegna Copilot già verificata.

Computer use segnala **Mac bloccato, sblocco automatico non disponibile**:
WhatsApp non accessibile, nessuna nuova lettura o acquisizione, copertura invariata
(diretta 19:20; resoconti 20:23 e risposta successiva). Nessuna finestra/tab mosso,
nessun messaggio composto/inviato. Non richiedere lo sblocco a ogni ciclo: riprovare
solo all'occasione consentita. Prossimi passi restano chiave/autorizzazione AI-003,
metadati DB e lista/regole gruppi CX-009; nessuna scrittura remota o live API.

## Contabilità OpenAI passiva — 18 ottobre 2026

Mandato specialistico `mea-api-consumption-openai-hook-20261018`: unico trasporto
Responses collegato a spool privato locale; provider non attivato. Eventi finali
v1 compatibili con collector Mea, intent pending separati, proiezione atomica collector-v1.json ed export finito senza rete.
113 test passati, typecheck/lint mirati e compatibilità normalizzatore collector
su evento sintetico verificati. Nessuna chiamata reale, import centrale, push,
deploy o DB remoto. Costi e consumo storico/account sconosciuti, non zero.
Dettagli, source file e limiti in [contabilità OpenAI](../openai-metering.md).
Prossimo passo: collector valida/importa un export autorizzato; persistenza cloud
richiede directory durevole esplicita prima di attivare il provider.
Fetch remoto tentato: SSH publickey non disponibile; nessun allineamento remoto
attestato. Cambi documentali di altri esecutori e next-env.d.ts preservati.

## Correttivo copertura pending OpenAI — 18 ottobre 2026

Job correlato `mea-api-consumption-pending-coverage-20261018`, intake585:
proiezione atomica aggiornata anche prima HTTP con pendingAttempts conformi al
contratto backend, finali invariati e prevalenti per stesso tentativo.25 test
mirati passati, typecheck/lint e integrazione con normalizzatore/aggregatore reale
su metadata sintetici verificati senza scrittura centrale. Export runtime privato
aggiornato con array vuoti, nessuna fixture o chiamata reale. Il codice non imposta
un modello default; tariffa non associabile senza modello osservato, costi null.
[Prove e limiti](../openai-metering.md#pending-coverage-correction--18-october-2026).
Nessun restart, push/deploy o recupero storico account; adozione server in esecuzione
resta distinta dalla compatibilità verificata. Fetch ancora bloccato da SSH publickey.

Correzione importer6nov pubblicata: main6430eb0, deployment Production7596075280
**success**6nov08:47:56UTC (09:47:56Europe/Rome). Build e8test mirati verdi;
UI sintetica desktop/mobile e cambio progetto verificati. Nessun import reale
eseguito; stato dataset live attuale non osservato. Ricevuta privata
`output/playwright/inventory-ux-20261106/deploy.private.json`.

Rilascio verificato: applicazione **e924c22**, push normale su main, Vercel
Production **success7596645304**,6nov09:20:14UTC (10:20:14Europe/Rome).
Ricevuta privata `output/playwright/p6-gantt-20261106/deploy.private.json`.
Collaudo autenticato delegato ora concluso sotto; latenza online non misurata.

## Collaudo online conclusivo6nov — Gantt READY

Fonte delegata: regia, lettore `root/tony_reply_reader6nov`, releasee924c22.
Dopo un’unica osservazione passiva, LHR11 risulta READY senza errori:
16969attività/36923relazioni/13calendari,1–50/16969, Days, ancora2026-03-28
prima dell’inizio2026-03-30. Date e weekday non sovrapposti, griglia/weekend
distinti e barre ambra coerenti con In progress e legenda. La precedente cattura
«Loading programme…» immediata dopo cambio progetto era transitoria. Nessun
nuovo reload/intervento; tab preservata. Tempo completo di caricamento non
misurato: i3223ms osservati altrove non sono latenza P6 e non vengono usati.
Rettifica Gantt conclusa; job generale aperto per template/percorso worker non
attestati. Nessun nuovo sviluppo, test, import o invio Tony.
