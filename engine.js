const CONFIG = {
  csv: './scenario.csv',
  imageDirectory: './assets/images/'
};

const elements = {
  novel: document.getElementById('novel'),
  image: document.getElementById('character-image'),
  placeholder: document.getElementById('character-placeholder'),
  speaker: document.getElementById('speaker'),
  message: document.getElementById('message'),
  progress: document.getElementById('progress'),
  lineNumber: document.getElementById('line-number'),
  status: document.getElementById('status'),
  indicator: document.querySelector('.next-indicator')
};

let scenario = [];
let currentIndex = 0;
let finished = false;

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
}

function nextLine() {
  if (scenario.length === 0) return;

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

async function init() {
  try {
    const response = await fetch(CONFIG.csv);

    if (!response.ok) {
      throw new Error(`CSV読み込み失敗: ${response.status}`);
    }

    const csvText = await response.text();
    scenario = parseCSV(csvText);

    if (!scenario.length) {
      throw new Error('シナリオが空です。');
    }

    if (!['character', 'image', 'text'].every(
      key => Object.hasOwn(scenario[0], key)
    )) {
      throw new Error('CSVの列名は character,image,text にしてください。');
    }

    elements.status.textContent = 'READY';
    showLine(0);
  } catch (error) {
    console.error(error);
    elements.speaker.textContent = 'ERROR';
    elements.message.textContent = error.message;
    elements.status.textContent = 'LOAD FAILED';
  }
}

// Tap/click anywhere to advance.
elements.novel.addEventListener('click', nextLine);

// Keyboard support.
document.addEventListener('keydown', event => {
  if (event.code === 'Space' || event.code === 'Enter' ||
      event.code === 'ArrowRight') {
    event.preventDefault();
    nextLine();
  }
});

init();
