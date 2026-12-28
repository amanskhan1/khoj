# Task 06 integration

The game reuses `InvestigationEngine`, `LocalCaseProvider`, case001 and `BrowserRepository`. Rahul's visible questions come from `publicView()`, and `ASK` obtains the invoice through the existing engine. The evidence desk and notebook read the engine's public view. The constable can queue supported record requests and complete queued commands. The separate local station save references the existing investigation ID and does not duplicate evidence.

New Game confirms replacement of an existing investigation. This browser's storage keeps case progress separately per origin; the development and production preview ports do not share localStorage. Position, door state and introduction completion are saved; player facing, room label and arbitrary NPC positions are not yet saved. Full in-browser save/reload and visual gameplay remain unverified.
