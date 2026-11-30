# Ripresa della prima attività nel setup

Marco ha segnalato l’errore di **Suggest activity** al secondo passo del progetto. Nel periodo 13:21–13:27 Europe/Rome del 30 novembre, i metadati Vercel mostrano un POST al servizio delle bozze con esito 503. La versione in uso restituiva lo stesso messaggio per diversi errori del provider. La causa del singolo tentativo resta quindi indeterminata.

Due difetti erano riproducibili sulla versione `06972b3` con la frase dello screenshot, “Inspect conditioning system of data center until 30 december”. Una data parziale nella risposta simulata faceva scartare anche un titolo utilizzabile. Con una bozza valida, un guasto della successiva richiesta di sola narrazione annullava l’intera risposta.

## Comportamento verificato

- La prima attività usa istruzioni dedicate al modulo. Una sola chiamata con campi validati restituisce la bozza. Il server registra il tentativo e ricontrolla l’accesso prima di consegnare i campi.
- Con “30 december” il titolo è disponibile, il campo di fine rimane libero e l’editor indica dove completare l’anno. “30 december 2026” consente di mantenere il 30 dicembre 2026 proposto. La stessa frase priva di anno non giustifica un anno suggerito dal modello.
- In caso di indisponibilità del servizio l’editor recupera la descrizione come titolo modificabile. Le note più lunghe del campo titolo restano consultabili per intero. Un nuovo tentativo esplicito conserva i campi già modificati dalla persona. Un 401, 403 o 404 mantiene il blocco di accesso.
- L’anteprima lascia il programma intatto. Nel test la persona ha scelto il 30 dicembre 2026 e confermato. Il report del progetto sintetico conteneva una sola attività con quella data.

## Prove

Chrome desktop e viewport mobile da 390 pixel, route e modulo applicativi reali su demo locale, risposte del modello simulate a livello HTTP. Verificati anche richiesta di chiarimento, inserimento manuale, indisponibilità del servizio, ripetizione della richiesta e sessione scaduta. Superati 440 test unitari/database e 25 test API, TypeScript, ESLint e build di produzione. La chiamata a un modello live resta fuori dal collaudo. La guida ufficiale di riferimento è [OpenAI Function calling](https://developers.openai.com/api/docs/guides/function-calling).

[Guida inglese di due pagine](../../output/pdf/fieldtrack-first-activity-fix-20261130-en.pdf). Misure, immagini, esiti browser e ricevuta di pubblicazione sono raccolti in `output/tony/setup-repair-20261130/`.
