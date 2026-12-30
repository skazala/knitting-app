export type Lang = 'uk' | 'en'

const plural = (n: number, one: string, few: string, many: string) => {
  const d = n % 10
  const h = n % 100
  return `${n} ${d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`
}

const uk = {
  appName: 'Рядок за рядком',
  shortName: 'Рядок',
  close: 'Закрити',
  cancel: 'Скасувати',
  save: 'Зберегти',
  remove: 'Видалити',
  opening: 'Відкриваю…',

  // Бібліотека
  projects: 'Мої проєкти',
  empty:
    'Додайте PDF зі схемою. Додаток знайде ряди за номерами й підсвітить той, який ви в’яжете. Текстові описи англійською теж підходять, а скан або схему без номерів можна обвести рамкою.',
  addPdf: 'Додати PDF',
  openingPdf: 'Відкриваю PDF…',
  scanning: (n: number, total: number) => `Шукаю схеми: сторінка ${n} з ${total}`,
  charts: (n: number) => plural(n, 'схема', 'схеми', 'схем'),
  drawFrameFirst: 'Обведіть схему рамкою, щоб почати',
  projectName: 'Назва проєкту',
  rename: 'Назвати',
  confirmProject: (name: string) => `Видалити «${name}» разом із прогресом?`,
  noStorage: 'Не вдалося відкрити сховище. У приватному режимі Safari дані не зберігаються.',
  password: 'Цей PDF захищено паролем.',
  noSpace: 'На пристрої бракує місця для цього файлу.',
  badPdf: 'Не вдалося прочитати файл. Перевірте, що це PDF.',

  // Перегляд
  backToProjects: '‹ Проєкти',
  pickOther: (title: string) => `Обрати іншу схему. Зараз: ${title}`,
  pickChart: 'Обрати схему',
  size: 'Розмір',
  page: 'Сторінка',
  chart: 'Схема',
  of: (n: number) => `з ${n}`,
  previous: 'Назад',
  next: 'Наступний',
  again: 'Повторити',
  done: 'Готово',
  repeatOf: (n: number, total: number) => `повтор ${n} з ${total}`,
  row: (n: number) => `Ряд ${n}`,
  rowOf: (n: number, total: number) => `ряд ${n} з ${total}`,
  stepOf: (n: number, total: number) => `крок ${n} з ${total}`,
  rightToLeft: '← справа наліво',
  leftToRight: 'зліва направо →',
  stitches: 'петель:',
  stitchGroups: 'петлі:',
  patternRepeat: 'рапорт',
  zoomIn: 'Збільшити',
  zoomOut: 'Зменшити',
  cannotOpen: 'Не вдалося відкрити PDF. Спробуйте додати його ще раз.',
  notSaved: 'Прогрес не зберігається: сховище пристрою недоступне або заповнене.',
  linkRows: (n: number) => `Зробити ряд ${n} спільним`,
  linkedWith: (names: string) => `Спільний ряд: ${names}`,

  // Список схем
  whichChart: 'Яку схему в’яжемо?',
  textGroup: 'Текст',
  myGroup: 'Мої',
  pageShort: (n: number) => `с. ${n}`,
  finished: 'завершено',
  rowCount: (n: number) => `рядів: ${n}`,
  repeatCount: (n: number) => `повторів: ${n}`,
  fixRows: 'Виправити ряди',
  editFrame: 'Змінити рамку',
  frameAnother: 'Обвести ще одну схему',
  confirmChart: (title: string) => `Видалити схему «${title}» і її прогрес?`,

  // Ряди
  rows: 'Ряди',
  textRepeats: 'Скільки разів в’язати ці ряди',
  chartRepeats: 'Повторів схеми у висоту',
  fewerRepeats: 'Менше повторів',
  moreRepeats: 'Більше повторів',
  howWorked: 'Як в’яжемо',
  round: 'По колу: усі ряди справа наліво',
  flat: 'Поворотні ряди: непарні справа наліво',
  flatReversed: 'Поворотні ряди: непарні зліва направо',

  // Нотатки
  note: 'Нотатка',
  noteFor: (row: string) => `Нотатка: ${row}`,
  noteText: 'Текст нотатки',
  notePlaceholder: 'напр. перейти на спиці 4 мм',
  removeNote: 'Видалити нотатку',

  // Лічильники
  counters: 'Лічильники',
  counter: 'Лічильник',
  newCounter: 'Новий лічильник',
  counterPlaceholder: 'напр. Рапорт у колі',
  target: 'Мета',
  noTarget: 'без мети',
  howToCount: 'Як рахувати',
  addCounter: 'Додати лічильник',
  countManual: 'Дотиком: +1',
  countEachRow: 'Сам додає +1 після кожного ряду',
  countPerRow: 'Дотиком, з нуля в кожному ряді',
  addOne: (name: string, value: number) => `${name}: ${value}, додати один`,
  minusOne: (name: string) => `${name}: мінус один`,
  plusOne: (name: string) => `${name}: плюс один`,
  reset: 'Обнулити',
  confirmCounter: (name: string) => `Видалити лічильник «${name}»?`,

  // Вигляд
  look: 'Вигляд',
  theme: 'Тема',
  themeAuto: 'Як на пристрої',
  themeLight: 'Світла',
  themeDark: 'Темна',
  markColour: 'Колір підсвітки',
  colours: ['Помаранчевий', 'Рожевий', 'Блакитний', 'Жовтий'],

  // Рамка
  drawFrame: 'Обведіть схему',
  drawFrameHint: 'Поставте кути рамки на кути сітки',
  frameHere: 'Обвести схему на цій сторінці',
  corners: ['Лівий верхній кут', 'Правий верхній кут', 'Правий нижній кут', 'Лівий нижній кут'],
  name: 'Назва',
  rowsField: 'Рядів',
  howMany: 'скільки?',
  stitchesField: 'Петель',
  optional: 'можна пропустити',
  firstRowNumber: 'Номер першого ряду',
  firstRowPlace: 'Перший ряд',
  atBottom: 'унизу',
  atTop: 'угорі',
  myChart: (n: number) => `Моя схема ${n}`,
  untitledChart: (n: number, page: number) => `Схема ${n}, с. ${page}`,
  untitledText: (page: number) => `Опис, с. ${page}`,

  // Текстові описи
  mySize: 'Мій розмір',
  pickSize: 'Обрати мій розмір',
  fixTitle: (title: string) => `${title}: ряди`,
  fixHint: 'Тут можна виправити, якщо додаток неправильно поділив опис на ряди.',
  splitHere: 'Розділити тут',
  joinPrevious: 'Приєднати до попереднього',
  removeRow: 'Прибрати',
  continued: (label: string) => `${label} (далі)`,

  // Резервна копія
  backup: 'Резервна копія',
  backupLast: (date: string) => `остання ${date}`,
  backupNever: 'ще не було',
  backupAbout:
    'Копія — один ZIP-файл з усіма PDF, рядами, рамками, нотатками й лічильниками. Збережіть його у «Файли», найкраще в iCloud Drive.',
  backupSave: (mb: string) => `Зберегти копію (${mb} МБ)`,
  backupNothing: 'Ще немає чого зберігати',
  backupPreparing: 'Готую копію…',
  backupRestore: 'Відновити з копії',
  backupSaved: 'Готово. Перевірте, що файл з’явився там, куди ви його зберегли.',
  backupRestored: (n: number, total: number) => `Відновлено проєктів: ${n} з ${total}.`,
  backupPrepareFailed: 'Не вдалося підготувати копію.',
  backupSaveFailed: 'Не вдалося зберегти копію.',
  backupReplace: (name: string, now: string, date: string, then: string) =>
    `«${name}» уже є на цьому пристрої.\n\nЗараз: ${now}\nУ копії від ${date}: ${then}\n\nЗамінити версією з копії?`,
  notStarted: 'не розпочато',
  deviceFull: 'На пристрої бракує місця.',
  backupUnreadable: 'Це не резервна копія додатка або файл пошкоджено.',
  backupForeign: 'Це не резервна копія додатка.',
  backupNewer: 'Копію зроблено в новішій версії. Спершу оновіть додаток.',
  backupBroken: 'Резервна копія пошкоджена.',
}

export type Messages = typeof uk

const en: Messages = {
  appName: 'Row by Row',
  shortName: 'Row by Row',
  close: 'Close',
  cancel: 'Cancel',
  save: 'Save',
  remove: 'Delete',
  opening: 'Opening…',

  projects: 'My projects',
  empty:
    'Add a PDF pattern. The app finds the rows by their numbers and highlights the one you are knitting. Written instructions in English work too, and you can draw a frame around a scan or a chart without row numbers.',
  addPdf: 'Add PDF',
  openingPdf: 'Opening PDF…',
  scanning: (n, total) => `Looking for charts: page ${n} of ${total}`,
  charts: (n) => (n === 1 ? '1 chart' : `${n} charts`),
  drawFrameFirst: 'Draw a frame around a chart to start',
  projectName: 'Project name',
  rename: 'Rename',
  confirmProject: (name) => `Delete “${name}” and its progress?`,
  noStorage: 'Storage is unavailable. Safari does not keep data in Private Browsing.',
  password: 'This PDF is password-protected.',
  noSpace: 'There is not enough space on the device for this file.',
  badPdf: 'The file could not be read. Check that it is a PDF.',

  backToProjects: '‹ Projects',
  pickOther: (title) => `Choose another chart. Current: ${title}`,
  pickChart: 'Choose a chart',
  size: 'Size',
  page: 'Page',
  chart: 'Chart',
  of: (n) => `of ${n}`,
  previous: 'Back',
  next: 'Next',
  again: 'Repeat',
  done: 'Finish',
  repeatOf: (n, total) => `repeat ${n} of ${total}`,
  row: (n) => `Row ${n}`,
  rowOf: (n, total) => `row ${n} of ${total}`,
  stepOf: (n, total) => `step ${n} of ${total}`,
  rightToLeft: '← right to left',
  leftToRight: 'left to right →',
  stitches: 'sts:',
  stitchGroups: 'sts:',
  patternRepeat: 'repeat',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  cannotOpen: 'The PDF could not be opened. Try adding it again.',
  notSaved: 'Progress is not being saved: device storage is unavailable or full.',
  linkRows: (n) => `Share row ${n}`,
  linkedWith: (names) => `Shared row: ${names}`,

  whichChart: 'What are you knitting?',
  textGroup: 'Text',
  myGroup: 'Mine',
  pageShort: (n) => `p. ${n}`,
  finished: 'finished',
  rowCount: (n) => `rows: ${n}`,
  repeatCount: (n) => `repeats: ${n}`,
  fixRows: 'Fix rows',
  editFrame: 'Edit frame',
  frameAnother: 'Frame another chart',
  confirmChart: (title) => `Delete “${title}” and its progress?`,

  rows: 'Rows',
  textRepeats: 'Times to work these rows',
  chartRepeats: 'Vertical repeats',
  fewerRepeats: 'Fewer repeats',
  moreRepeats: 'More repeats',
  howWorked: 'Direction',
  round: 'In the round: every row right to left',
  flat: 'Flat: odd rows right to left',
  flatReversed: 'Flat: odd rows left to right',

  note: 'Note',
  noteFor: (row) => `Note: ${row}`,
  noteText: 'Note text',
  notePlaceholder: 'e.g. change to 4 mm needles',
  removeNote: 'Delete note',

  counters: 'Counters',
  counter: 'Counter',
  newCounter: 'New counter',
  counterPlaceholder: 'e.g. Repeats in the round',
  target: 'Target',
  noTarget: 'no target',
  howToCount: 'How to count',
  addCounter: 'Add counter',
  countManual: 'Tap: +1',
  countEachRow: 'Adds 1 after every row',
  countPerRow: 'Tap, back to zero on every row',
  addOne: (name, value) => `${name}: ${value}, add one`,
  minusOne: (name) => `${name}: minus one`,
  plusOne: (name) => `${name}: plus one`,
  reset: 'Reset',
  confirmCounter: (name) => `Delete the counter “${name}”?`,

  look: 'Appearance',
  theme: 'Theme',
  themeAuto: 'Match device',
  themeLight: 'Light',
  themeDark: 'Dark',
  markColour: 'Highlight color',
  colours: ['Orange', 'Pink', 'Blue', 'Yellow'],

  drawFrame: 'Frame the chart',
  drawFrameHint: 'Put the corners on the corners of the grid',
  frameHere: 'Frame a chart on this page',
  corners: ['Top left corner', 'Top right corner', 'Bottom right corner', 'Bottom left corner'],
  name: 'Name',
  rowsField: 'Rows',
  howMany: 'how many?',
  stitchesField: 'Stitches',
  optional: 'optional',
  firstRowNumber: 'First row number',
  firstRowPlace: 'First row is',
  atBottom: 'at the bottom',
  atTop: 'at the top',
  myChart: (n) => `My chart ${n}`,
  untitledChart: (n, page) => `Chart ${n}, p. ${page}`,
  untitledText: (page) => `Instructions, p. ${page}`,

  mySize: 'My size',
  pickSize: 'Choose my size',
  fixTitle: (title) => `${title}: rows`,
  fixHint: 'Fix the rows here if the app split the instructions incorrectly.',
  splitHere: 'Split here',
  joinPrevious: 'Join to previous',
  removeRow: 'Remove',
  continued: (label) => `${label} (cont.)`,

  backup: 'Backup',
  backupLast: (date) => `last on ${date}`,
  backupNever: 'none yet',
  backupAbout:
    'A backup is one ZIP file with all your PDFs, rows, frames, notes and counters. Save it to Files, ideally in iCloud Drive.',
  backupSave: (mb) => `Save backup (${mb} MB)`,
  backupNothing: 'Nothing to back up yet',
  backupPreparing: 'Preparing backup…',
  backupRestore: 'Restore from backup',
  backupSaved: 'Done. Check that the file is where you saved it.',
  backupRestored: (n, total) => `Projects restored: ${n} of ${total}.`,
  backupPrepareFailed: 'The backup could not be prepared.',
  backupSaveFailed: 'The backup could not be saved.',
  backupReplace: (name, now, date, then) =>
    `“${name}” is already on this device.\n\nNow: ${now}\nIn the backup of ${date}: ${then}\n\nReplace it with the backup?`,
  notStarted: 'not started',
  deviceFull: 'There is not enough space on the device.',
  backupUnreadable: 'This is not a backup from this app, or the file is damaged.',
  backupForeign: 'This is not a backup from this app.',
  backupNewer: 'This backup was made in a newer version. Update the app first.',
  backupBroken: 'The backup is damaged.',
}

const KEY = 'lang'
const listeners = new Set<() => void>()

export let lang: Lang = 'uk'
/** Тексти поточною мовою. Читати під час малювання, а не зберігати в константах модуля. */
export let t: Messages = uk

export const getLang = () => lang
export function onLang(f: () => void) {
  listeners.add(f)
  return () => void listeners.delete(f)
}

function use(l: Lang) {
  lang = l
  t = l === 'en' ? en : uk
  if (typeof document !== 'undefined') {
    document.documentElement.lang = l
    document.title = t.appName
    // Звідси iOS бере назву й підпис іконки під час додавання на початковий екран.
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', t.shortName)
    document
      .querySelector('link[rel="manifest"]')
      ?.setAttribute('href', l === 'en' ? './manifest.en.webmanifest' : './manifest.webmanifest')
  }
  listeners.forEach((f) => f())
}

export function setLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l)
  } catch {
    // Без сховища вибір діє до закриття додатка.
  }
  use(l)
}

/** Мова першого запуску. Хто вже має проєкти, користувався українською версією, тож її й лишаємо. */
export async function initLang(hasProjects: () => Promise<boolean>) {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(KEY)
  } catch {
    // Обираємо мову так, ніби її ще не зберігали.
  }
  if (saved === 'uk' || saved === 'en') return use(saved)
  const ukrainian = navigator.languages.some((l) => l.toLowerCase().startsWith('uk'))
  setLang(ukrainian || (await hasProjects().catch(() => false)) ? 'uk' : 'en')
}
