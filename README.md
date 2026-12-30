# Row by Row · Рядок за рядком

**[Open the app / Відкрити додаток](https://skazala.github.io/knitting-app/)**

A web app (PWA) for knitters, made for iPhone and iPad. Open a PDF pattern and the app finds the chart rows
by their numbers and highlights the one you are on.

- Scans and charts without row numbers: draw a frame around the grid.
- Written instructions in English: highlights the current row and shows the numbers for your size.
- Sleeves and body charts worked in the same round share one row.
- Repeats, counters, notes, dark theme, ZIP backup. Interface in English and Ukrainian.
- Works offline. PDFs and progress stay on your device; there is no server.

To install it, open the link in Safari and choose Share → Add to Home Screen.

## Українською

Вебдодаток (PWA) для айфона й айпада: відкриває PDF зі схемою для в’язання, сам знаходить ряди
за їхніми номерами та підсвічує поточний. Скани й схеми без номерів можна обвести рамкою.
У текстових описах англійською підсвічує поточний ряд і підставляє числа для обраного розміру.
Схеми рукавів і тулуба, які в’яжуть одним колом, мають спільний ряд. Є повтори, лічильники, нотатки,
темна тема, резервна копія в ZIP та англійський інтерфейс. PDF і прогрес зберігаються лише на пристрої.

## Development

    npm install
    npm run dev     # open the "Network" address on a phone in the same Wi-Fi network
    npm test
    npm run build   # the finished site is in dist

Patterns are protected by copyright, so `.gitignore` keeps PDF files out of the repository.
