# Istoricul fișierelor JSON

## 2027-01-27

- `data/titleAliases.json` centralizează denumirile alternative pe slujbă și moment. Include stihirile Învierii, Theotokion, Aposticha, Laudele, Antifoanele treptelor și Binecuvântările. Pentru titlurile generice, regulile pot cere duminica și anumite stihuri în ordine.
- `data/titleAliases.json` asociază ambele grupe de Kathismata de duminică aceleiași partituri pentru glasul indicat. Pentru Troparionul Învierii păstrează incipitul „After rising from the tomb”.
- `data/liturgical-service-file-list.json` include cele trei slujbe bilingve din 3 ianuarie 2027, în ordinea Divine Liturgy, Great Vespers, Orthros. Indexul se regenerează cu `npm run update-files`.
- `package.json` adaugă la `npm test` verificările datelor liturgice, formatelor de fișiere, echivalențelor și generatorului pentru Google Apps Script.
- `package.json` include în `npm test` verificarea automeloanelor pentru ambele formate de antet și selecția între partituri cu titlu identic.
