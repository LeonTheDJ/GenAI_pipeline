#Bearbeitungsschritte

1. Sichtung der Aufgabe 
2. Erstellung dieses privaten Projektes auf Github und initialisierung auf dem PC.
3. Öffnen mit Antigravity.
4. history.md erstellt
5. planning/task.md erstellt und die Aufgabe als Markdown gespeichert und formatiert mit Überschriften fettgedruckt etc.
6. planning/task.md ergänzt durch in eckigen Klammern [] stehende Anweisungen für die Planung mit der KI Später. Dafür wurden dann documentation\genAiUsage.md und documentation\interactions.md erstellt
7. gitignore und git attributes erstellt.
8. Eigene Skills ins Projekt gezogen.
9. Brainstorming mit der KI zu Aufgabe, UI, Skills, Frameworks.Erstellen von wireframes.md und architecture.md basierend auf den Brainstorming-Ergebnissen.
10. Erster Prototyp
11. Erstellung der nodes Color Correct, Image Blend, text, image load und remove background
12. Shortcuts implementiert für nodes Canavas und Verbindung zu Studio Seite geschaffen. Beschränkung für Inputs: Es darf immer nur einen geben.
13. remove background changed by adding ai background removal
14. restructured UI. Effect Settings on left side and improved zooming in canvas
15. Nodes added: Blur, Add Text, multidot wiring 
16. added zooming capability in studio
17. changed position of in and output, naming input and outputs
18. refresh UI button due to bad behaviour of UI
19. fixed blend node bug: Not synch between studio and canvas and not giving correct output without refreshing
20. The token usage was way to high, so i discussed how to lower it. Beside using /compact more often and restructure the way I use antigravity, I decided to refactor the code and break the super classes appart into smaller ones. This way the ai can change code much more effectively and I can be more precise which code i want to change, so that there is less token usage. I discussed and researched available skills to get cleaner code and make it more human readable and editable. I used especially the skills "code-simplifier", "vercel-composition-patterns" and implemented a workspace rules in my antigravity: ".agents\rules\code-style.md":
"- Prefer small, single-purpose files (<250 lines); extract subcomponents instead of growing large switch/conditional blocks.
- Optimize for human readability over cleverness: use early returns, descriptive names, and avoid nested ternaries.
- Derive state during render rather than syncing state with `useEffect` where possible."
Also the skill "react-flow-canvas" that asured a good quality implementation of the nodes in the canvas view.
21. After that I discussed with gemini, the pros and cons of the data storage used in our app. We decided to not save the data in the browser local storag but to leave it like it is. After that I also refactored the backend useStudioStore.ts by breaking it apart into smaller slices, so that we can work better.
22. The color picker in the Add Styled Text node was very slow in performance. I decided to give it a throttle, so the live update does not happens every tick but every few milliseconds. This way we now have a performant color picker that is also reponsive and can be reused thanks to our well refactored code.
23. Upsacle image implementiert. Zugrunde liegen dort andere Modelle als bisher, da die bisherigen keine upscale funktion liefern.
24. Reworked UI styling with introduced corporate colors in  tailwind.config.js
25. Enabled a nice way to deploy the app. At first I wanted to deploy it to use docker but decided to add a setup.bat file for initialising the repo by installing all missing programming languages etc.
 