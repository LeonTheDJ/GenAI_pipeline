# Aufgabenstellung vom Unternehmen

## DEINE AUFGABE
Entwickle innerhalb von sieben Tagen einen **funktionsfähigen Prototyp mit Web-Interface** zur Generierung und iterativen Bearbeitung von KI-Bildern.
Die Anwendung soll **lokal** auf deinem Rechner laufen und über **APIs** **mindestens zwei unterschiedliche Bildgenerierungsmodelle** einbinden.
Nutze für die Modellintegration die Plattform **fal.ai**. Du erhältst mit der Einladungsmail einen API-Key mit einem Nutzungsbudget von maximal 30 Euro. **Beschränke den Workflow auf Bilder** und verzichte auf die kostspielige Generierung von Videos. Der API-Key soll im Prototyp **austauschbar** sein.
Frontend- und Backend-Technologie, Programmiersprache, Frameworks und Libraries kannst du **frei wählen**. Gleiches gilt für GenAI- und Coding-Tools.

## ZIEL DER ANWENDUNG

Stell dir einen **Creative- oder Marketing-User** vor, der visuelle Ideen mithilfe generativer KI entwickeln 
möchte. Der User soll nicht nur einmal einen Prompt eingeben und ein Bild erhalten. Er soll einen **einfachen kreativen Workflow** erhalten, in dem er Ergebnisse **beurteilen**, **verändern** und **weiterentwickeln** kann.
Die Leitfrage lautet:
**Wie gestaltest du einen möglichst intuitiven Workflow, mit dem Nutzer:innen unterschiedliche GenAI-Bildmodelle einsetzen und Bilder iterativ entwickeln können?**

## VERBINDLICHE MINDESTANFORDERUNGEN
1. **Prompting und Bildgenerierung**
Die Anwendung muss ermöglichen einen Prompt-Text einzugeben 
und dieses für eine Bildgeneration abzusenden.
2. **Integration von mindestens zwei Modellen**
Integriere mindestens zwei unterschiedliche 
Bildgenerierungsmodelle.
Beispielsweise könnten dies Modelle von Anbietern wie Black 
Forest Labs, Google, OpenAI oder anderen Anbietern sein. Der 
User muss im Interface zwischen den verfügbaren Modellen 
wechseln können.
Dabei interessiert uns insbesondere auch, wie du **unterschiedliche API-Strukturen und Modellparameter in einer gemeinsamen Anwendung abstrahierst**.
3. **Iterativer Workflow**
Ein erzeugtes Ergebnis soll Ausgangspunkt einer weiteren 
Iteration sein können. Entwickle dafür einen sinnvollen Workflow. 
Deine Lösung muss einen **nachvollziehbaren iterativen Workflow** über eine einfache Neugenerierung hinaus ermöglichen. Uns interessiert, welches **Interaktionskonzept du dafür entwickelst und warum**.
[Notiere das Interaktionskonzept, wieso wir uns für etwas entschieden haben etc. in der Datei "documentation\interactions.md". Besprich speziell diesen Punkt mit mir im Chat.]
4. **Generation History**
Innerhalb einer Session soll nachvollziehbar sein, welche Bilder 
erzeugt wurden. Für ein Ergebnis sollten **mindestens folgende Informationen** verfügbar sein:
• **generiertes Bild**
• **verwendeter Prompt**
• **verwendetes Modell**
Wie du diese Historie visuell und technisch realisierst, ist dir 
überlassen.
5. **Frontend / UX/UI**
Das Interface soll als nutzbarer, intuitiver Prototyp umgesetzt werden. 
Das visuelle Design soll **hochwertig** genug sein, um **dein UX-Konzept beurteilen** zu können. Wir erwarten aber kein vollständig 
ausgearbeitetes Corporate Design oder pixelperfektes Produktdesign.
6. **Backend und API-Integration**
Die Kommunikation mit den Modell-APIs soll technisch sinnvoll 
umgesetzt werden. Die konkrete Architektur bleibt dir überlassen.


## NUTZUNG VON GENAI UND AGENTIC CODING
Die Nutzung von generativer KI ist bei dieser Aufgabe ausdrücklich erlaubt und erwünscht. 
Du kannst beispielsweise Coding Agents, AI IDEs, LLMs oder andere KI-Werkzeuge einsetzen. Wir möchten im 
anschließenden Gespräch allerdings verstehen:
1. Welche Tools hast du eingesetzt?
2. Wofür hast du sie eingesetzt?
3. Welche Teile wurden wesentlich durch KI erzeugt?
4. Welche Entscheidungen hast du selbst getroffen?
5. Wie hast du KI-generierten Code überprüft?
6. Wo musstest du eingreifen oder die Lösung korrigieren?
7. Welche Teile der implementierten Architektur hältst du selbst für besonders kritisch?
[Diese Punkte bitte dokumentieren, zum Nachlesen documentation\genAiUsage.md]


Du solltest den Code deiner Anwendung soweit verstehen, dass du wesentliche Komponenten erklären, 
hinterfragen und weiterentwickeln könntest.


## NICHT ERFORDERLICH
Um den Umfang realistisch zu halten, erwarten wir keine produktionsreife Anwendung. Nicht erforderlich sind 
beispielsweise:
1. User Management
2. Login / SSO
3. komplexes Rollen- und Rechtemanagement
4. vollständige Datenbankarchitektur
5. Cloud Deployment
6. CI/CD Pipeline
7. Corporate Design
8. vollständige Security- oder Compliance-Architektur
9. Video-Generierung

## TECHNISCHE DOKUMENTATION
Bitte ergänze deine Lösung um eine **kurze README**. Diese sollte **mindestens folgende Punkte** enthalten:

### Architektur
Kurze Beschreibung der gewählten Architektur, beispielsweise:
Frontend → Backend/API Layer → GenAI Provider → GenAI Model
### Technologieentscheidungen
Welche Technologien, Frameworks und Libraries hast du gewählt und warum?

### Modellintegration
Welche Modelle und APIs hast du integriert?

### Agentic Coding / AI Usage
Welche KI-Werkzeuge hast du verwendet und für welche Aufgaben?

### Setup
Wie können wir die Anwendung lokal starten?

## ERGEBNIS UND ABGABE
Bitte stelle uns zur Verfügung:
1. den vollständigen Source Code
2. eine **README mit Setup-Anleitung**
3. eine lauffähige Version der Anwendung bzw. eine Möglichkeit, diese **lokal** zu starten
4. Nutze den API-Key den wir Dir für diese Aufgabe geben, aber **ermögliche trotzdem, dass dieser von uns gewechselt werden kann.**