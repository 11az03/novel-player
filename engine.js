const CONFIG = {
  imageDirectory: './assets/images/'
};

const elements = {
  novel: document.getElementById('novel'),
  chapterScreen: document.getElementById('chapter-screen'),
  chapterList: document.getElementById('chapter-list'),
  readerScreen: document.getElementById('reader-screen'),
  backButton: document.getElementById('back-button'),
  sceneLabel: document.getElementById('scene-label'),
  stage: document.getElementById('stage'),
  dialogue: document.getElementById('dialogue'),
  image: document.getElementById('character-image'),
  placeholder: document.getElementById('character-placeholder'),
  speaker: document.getElementById('speaker'),
  message: document.getElementById('message'),
  progress: document.getElementById('progress'),
  lineNumber: document.getElementById('line-number'),
  status: document.getElementById('status'),
  indicator: document.querySelector('.next-indicator'),
  endHomeButton: document.getElementById('end-home-button')
};

let scenario = [];
let currentIndex = 0;
let finished = false;
let activeChapter = null;

// CSV parser: quoted fields, commas and line breaks are supported.
function parseCSV(source) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  source = source.replace(/^\uFEFF/, '');

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    const next = source[i + 1];

    if (char === '"' && quoted && next === '"') {
      field += '"';
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(field);
      field = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && next === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }

  const headers = (rows.shift() || []).map(h => h.trim());

  return rows
    .filter(row => row.some(cell => cell.trim() !== ''))
    .map(row => Object.fromEntries(
      headers.map((header, index) => [
        header,
        (row[index] || '').trim()
      ])
    ));
}

function renderChapterList() {
  elements.chapterList.replaceChildren();

  CHAPTERS.forEach((chapter, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chapter-card';
    button.innerHTML = `
      <span class="chapter-number">CHAPTER ${String(index + 1).padStart(2, '0')}</span>
      <span class="chapter-card-title"></span>
      <span class="chapter-card-description"></span>
      <span class="chapter-card-action">READ STORY <span aria-hidden="true">↗</span></span>
    `;
    button.querySelector('.chapter-card-title').textContent = chapter.title;
    button.querySelector('.chapter-card-description').textContent =
      chapter.description || 'この物語を読む';
    button.addEventListener('click', () => loadChapter(chapter));
    elements.chapterList.appendChild(button);
  });

  if (CHAPTERS.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'chapter-empty';
    empty.textContent = 'チャプターがまだ登録されていません。';
    elements.chapterList.appendChild(empty);
  }
}

async function loadChapter(chapter) {
  elements.status.textContent = 'LOADING...';
  elements.chapterScreen.hidden = true;
  elements.readerScreen.hidden = false;
  elements.sceneLabel.textContent = chapter.title;
  elements.speaker.textContent = 'SYSTEM';
  elements.message.textContent = '物語を読み込んでいます...';
  elements.lineNumber.textContent = 'LINE 001';
  elements.indicator.textContent = '▼';
  elements.endHomeButton.hidden = true;
  elements.image.classList.remove('visible');
  elements.placeholder.classList.remove('visible');
  elements.image.removeAttribute('src');

  try {
    const response = await fetch(chapter.csv);

    if (!response.ok) {
      throw new Error(`CSV読み込み失敗: ${response.status} (${chapter.csv})`);
    }

    const csvText = await response.text();
    const loadedScenario = parseCSV(csvText);

    if (!loadedScenario.length) {
      throw new Error('シナリオが空です。');
    }

    if (!['character', 'image', 'text'].every(
      key => Object.hasOwn(loadedScenario[0], key)
    )) {
      throw new Error('CSVの列名は character,image,text にしてください。');
    }

    activeChapter = chapter;
    scenario = loadedScenario;
    currentIndex = 0;
    finished = false;
    elements.status.textContent = 'READY';
    showLine(0);
  } catch (error) {
    console.error(error);
    scenario = [];
    elements.speaker.textContent = 'LOAD ERROR';
    elements.message.textContent = error.message;
    elements.lineNumber.textContent = 'PLEASE TRY AGAIN';
    elements.status.textContent = 'LOAD FAILED';
  }
}

function showLine(index) {
  const line = scenario[index];

  if (!line) {
    showEnd();
    return;
  }

  elements.speaker.textContent = line.character || '';
  elements.message.textContent = line.text || '';
  elements.lineNumber.textContent =
    `LINE ${String(index + 1).padStart(3, '0')}`;
  elements.progress.textContent =
    `${String(index + 1).padStart(3, '0')} / ${String(scenario.length).padStart(3, '0')}`;

  showCharacter(line.image);
}

function showCharacter(filename) {
  elements.image.classList.remove('visible');
  elements.placeholder.classList.remove('visible');
  elements.image.removeAttribute('src');

  if (!filename) return;

  const imagePath = CONFIG.imageDirectory + filename;

  elements.image.onload = () => {
    elements.placeholder.classList.remove('visible');
    elements.image.classList.add('visible');
  };

  elements.image.onerror = () => {
    elements.image.classList.remove('visible');
    elements.placeholder.classList.add('visible');
  };

  elements.image.src = imagePath;
}

function showEnd() {
  finished = true;
  elements.speaker.textContent = 'THE END';
  elements.message.textContent = '最後まで読んでくれてありがとう。';
  elements.lineNumber.textContent = 'STORY COMPLETE';
  elements.indicator.textContent = '↻';
  elements.status.textContent = 'COMPLETED';
  elements.endHomeButton.hidden = false;
}

function nextLine() {
  if (elements.readerScreen.hidden || scenario.length === 0) return;

  if (finished) {
    currentIndex = 0;
    finished = false;
    elements.indicator.textContent = '▼';
    showLine(currentIndex);
    return;
  }

  currentIndex++;

  if (currentIndex >= scenario.length) {
    showEnd();
  } else {
    showLine(currentIndex);
  }
}

function returnToChapterSelect() {
  scenario = [];
  currentIndex = 0;
  finished = false;
  activeChapter = null;
  elements.readerScreen.hidden = true;
  elements.chapterScreen.hidden = false;
  elements.sceneLabel.textContent = 'CHAPTER SELECT';
  elements.status.textContent = 'SELECT A CHAPTER';
  elements.image.classList.remove('visible');
  elements.placeholder.classList.remove('visible');
  elements.image.removeAttribute('src');
}

elements.stage.addEventListener('click', nextLine);
elements.dialogue.addEventListener('click', nextLine);
elements.backButton.addEventListener('click', returnToChapterSelect);
elements.endHomeButton.addEventListener('click', event => {
  event.stopPropagation();
  returnToChapterSelect();
});

document.addEventListener('keydown', event => {
  if (event.code === 'Space' || event.code === 'Enter' ||
      event.code === 'ArrowRight') {
    if (elements.readerScreen.hidden) return;
    event.preventDefault();
    nextLine();
  }

  if (event.code === 'Escape' && !elements.readerScreen.hidden) {
    returnToChapterSelect();
  }
});

renderChapterList();
