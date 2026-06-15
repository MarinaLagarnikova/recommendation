const SAMPLE_JSON = JSON.stringify([
  {"baseAR":0.074,"description":"Стандартный текущий AR","execStrategy":null,"expectedAR":0.074,"name":"BASE_AR","priority":0,"value":null},
  {"baseAR":0.074,"description":"Погасить текущую задолженность БКИ: ","execStrategy":"single","expectedAR":0.074,"name":"BKI_REC","priority":1,"value":116257.35},
  {"baseAR":0.074,"description":"Увеличить до 30%: ","execStrategy":"pack","expectedAR":0.074,"name":"PAYMENT_REC","priority":2,"value":"до 30%"},
  {"baseAR":0.074,"description":"Привлечь созаемщика с доходом","execStrategy":"pack","expectedAR":0.491,"name":"PDN_REC","priority":3,"value":1177648},
  {"baseAR":0.074,"description":"Привлечь созаемщика со скором от 601+ баллов","execStrategy":"pack","expectedAR":0.074,"name":"COBORROWER_REC","priority":4,"value":610},
  {"baseAR":0.074,"description":"Привлечь созаемщика со скором от 791+ баллов","execStrategy":"pack","expectedAR":0.074,"name":"COBORROWER_REC","priority":5,"value":791},
  {"baseAR":0.074,"description":"Привлечь созаемщика со скором от 851+ баллов","execStrategy":"pack","expectedAR":0.074,"name":"COBORROWER_REC","priority":6,"value":851},
  {"baseAR":0.074,"description":"Привлечь созаемщика со скором от 901+ баллов","execStrategy":"pack","expectedAR":0.074,"name":"COBORROWER_REC","priority":7,"value":901},
  {"baseAR":0.074,"description":"Снизить сумму кредита до:","execStrategy":"pack","expectedAR":0.074,"name":"CREDIT_REC","priority":8,"value":4000000}
], null, 2);

// ── Static subtitle texts per recommendation name ────────────────────────────
const SUBTITLES = {
  BANK_REC:        'Заблокированный счёт — стоп-фактор для банка. Одобрение невозможно до его снятия.',
  BKI_REC:         'Активная просрочка — главная причина отказа. Банк не одобрит заявку пока долг не погашен.',
  PAYMENT_REC:     'Больший взнос снижает сумму кредита и долговую нагрузку — банк видит меньший риск.',
  PDN_REC:         'Банк считает текущую долговую нагрузку, ее снижение — ключевое условие для одобрения.',
  COBORROWER_REC:  'Человек со стабильным доходом и чистой кредитной историей снижает риск для банка.',
  CREDIT_REC:      'Меньшая сумма снижает ежемесячный платёж, банк охотнее одобряет такие заявки.',
};

// Format value: if string — use as-is, if number — format with locale + units
// Ignore values containing '|' (pipe-separated metadata)
function formatValue(name, value) {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'string') {
    if (value.includes('|')) return '';
    return value;
  }
  if (name === 'COBORROWER_REC') return `${Math.round(value)} баллов`;
  return `${Math.round(value).toLocaleString('ru-RU')} ₽`;
}

// Convert raw JSON array to cards array
function mapJsonToCards(items) {
  if (!Array.isArray(items)) return [];

  // Skip BASE_AR (execStrategy null), sort by priority
  const recs = items
    .filter(item => item.execStrategy !== null)
    .sort((a, b) => a.priority - b.priority);

  // Group COBORROWER_REC — keep only the first (lowest value)
  const seen = new Set();
  const unique = [];
  for (const item of recs) {
    if (item.name === 'COBORROWER_REC') {
      if (seen.has('COBORROWER_REC')) continue;
      seen.add('COBORROWER_REC');
    }
    unique.push(item);
  }

  return unique.map(item => {
    const isImportant = item.expectedAR > item.baseAR;
    const isCoborrower = item.name === 'COBORROWER_REC';
    const formattedValue = formatValue(item.name, item.value);
    const desc = (item.description || item['='] || '').trim();
    const title = isCoborrower
      ? 'Добавьте созаемщика с хорошим рейтингом'
      : (formattedValue ? `${desc} ${formattedValue}` : desc);

    return {
      priority: isImportant ? 'important' : 'additional',
      title,
      description: SUBTITLES[item.name] || '',
    };
  }).sort((a, b) => (a.priority === b.priority ? 0 : a.priority === 'important' ? -1 : 1));
}

// ── Editor page: textarea + live preview ──────────────────────────────────────
function renderEditor() {
  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Редактор рекомендаций</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"/>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Inter', sans-serif;
      background: #f5f6f8;
      min-height: 100vh;
    }

    /* ── JSON editor bar ── */
    .editor-bar {
      background: #1e2329;
      width: 100%;
      padding: 16px 24px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .editor-bar-inner {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .editor-label {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.8px;
      text-transform: uppercase;
      color: #6b7280;
    }

    .editor-textarea {
      width: 100%;
      height: 300px;
      background: #111418;
      border: 1px solid #2d3340;
      border-radius: 8px;
      color: #e2e8f0;
      font-family: 'JetBrains Mono', 'Fira Code', 'Courier New', monospace;
      font-size: 13px;
      line-height: 1.6;
      padding: 12px 14px;
      resize: vertical;
      outline: none;
      transition: border-color 0.15s;
    }

    .editor-textarea:focus { border-color: #5392f7; }
    .editor-textarea.error  { border-color: #ea4310; }

    .editor-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .btn-apply {
      background: #5392f7;
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      padding: 10px 20px;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s;
    }
    .btn-apply:hover { background: #2474f5; }
    .btn-apply:disabled { opacity: 0.7; cursor: not-allowed; }

    @keyframes spin {
      from { transform: rotate(0deg); }
      to   { transform: rotate(360deg); }
    }
    .spinner {
      display: inline-block;
      width: 14px;
      height: 14px;
      border: 2px solid rgba(255,255,255,0.3);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
      vertical-align: middle;
      margin-right: 6px;
    }

    .btn-reset {
      background: transparent;
      color: #6b7280;
      border: 1px solid #2d3340;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 500;
      padding: 10px 16px;
      cursor: pointer;
      transition: color 0.15s, border-color 0.15s;
    }
    .btn-reset:hover { color: #a0aec0; border-color: #4b5563; }

    .btn-copy-link {
      background: rgba(255,255,255,0.07);
      color: #a0aec0;
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 8px;
      font-size: 14px;
      font-weight: 500;
      padding: 10px 16px;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s;
    }
    .btn-copy-link:hover { background: rgba(255,255,255,0.12); }
    .btn-copy-link.copied { color: #4ade80; border-color: #4ade80; }

    .error-msg {
      color: #f87171;
      font-size: 12px;
      min-height: 16px;
    }

    /* ── Page preview ── */
    .preview {
      background: white;
    }

    /* ── Product page styles ── */
    :root {
      --white: #ffffff;
      --bg: #f5f6f8;
      --font-title: #32393e;
      --font-base: #32393e;
      --font-subtitle: #858585;
      --font-muted: #a4adb2;
      --primary: #5392f7;
      --primary-darken: #2474f5;
      --green-900: #019d3f;
      --orange-800: #ea4310;
      --orange-400-bg: rgba(234, 67, 16, 0.15);
      --border-radius-xs: 8px;
      --border-radius-m: 16px;
      --shadow-card: 0px 15px 15px rgba(71,103,136,0.06), 0px 8px 7.5px rgba(71,103,136,0.03), 0px 4px 2.5px rgba(71,103,136,0.04);
    }

    .content-wrap {
      width: 800px;
      margin: 0 auto;
      padding: 40px 0 64px;
    }

    .participant { display: flex; flex-direction: column; gap: 32px; }
    .participant-top { display: flex; flex-direction: column; gap: 16px; }
    .participant-date { color: var(--font-subtitle); font-size: 12px; }
    .participant-name-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; }
    .participant-name { font-size: 26px; font-weight: 700; color: var(--font-title); letter-spacing: -0.53px; line-height: 1.3; }
    .update-hint { display: flex; align-items: center; gap: 4px; color: var(--font-subtitle); font-size: 12px; }

    .banner { background: var(--orange-400-bg); border-radius: var(--border-radius-xs); padding: 16px; }
    .banner-inner { display: flex; gap: 8px; align-items: flex-start; }
    .banner-icon { width: 24px; height: 24px; flex-shrink: 0; }
    .banner-title { font-size: 16px; font-weight: 600; color: #32383d; letter-spacing: -0.18px; line-height: 1.4; }
    .banner-desc { font-size: 14px; font-weight: 500; color: #32383d; line-height: 1.4; margin-top: 2px; }

    .indicators-row { display: flex; gap: 24px; }
    .indicator { display: flex; flex-direction: column; gap: 2px; flex: 1; }
    .indicator-header { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
    .indicator-label { font-size: 14px; color: var(--font-title); line-height: 1.4; }
    .indicator-value { font-size: 24px; font-weight: 600; color: var(--font-base); letter-spacing: -0.47px; line-height: 1.3; white-space: nowrap; }
    .indicator-bar { height: 6px; display: flex; align-items: center; gap: 2px; margin: 4px 0; }
    .bar-segment { height: 6px; flex: 1; }
    .bar-segment:first-child { border-radius: 8px 0 0 8px; }
    .bar-segment:last-child  { border-radius: 0 8px 8px 0; }
    .bar-marker { width: 6px; height: 16px; background: white; border-radius: 2px; flex-shrink: 0; }
    .indicator-note { font-size: 14px; color: var(--font-title); line-height: 1.4; }

    .divider { width: 100%; height: 1px; background: rgba(5,31,81,0.08); }

    .recommendations-block { display: flex; flex-direction: column; gap: 16px; }
    .recommendations-title { font-size: 24px; font-weight: 700; color: var(--font-title); letter-spacing: -0.47px; line-height: 1.3; }
    .recommendations-subtitle { font-size: 14px; color: var(--font-base); line-height: 1.4; margin-top: 4px; }

    .cards-grid { display: flex; flex-wrap: wrap; gap: 8px; }

    .card {
      background: var(--white);
      border: 1px solid rgba(5,31,81,0.04);
      border-radius: var(--border-radius-m);
      box-shadow: var(--shadow-card);
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      min-width: calc(50% - 4px);
      max-width: calc(50% - 4px);
      flex: 1 0 0;
    }

    .card-label { font-size: 12px; font-weight: 600; letter-spacing: 0.96px; text-transform: uppercase; line-height: 1.5; }
    .card-title { font-size: 14px; font-weight: 600; color: var(--font-base); line-height: 1.4; }
    .card-description { font-size: 14px; font-weight: 400; color: var(--font-base); line-height: 1.4; margin-top: 2px; }
    .empty-recommendations { color: var(--font-muted); font-size: 14px; padding: 8px 0; }

    @media (max-width: 840px) {
      .content-wrap { width: 100%; padding: 24px 16px 48px; }
      .card { min-width: 100%; max-width: 100%; }
      .indicators-row { flex-direction: column; }
    }
  </style>
</head>
<body>

<!-- JSON editor bar -->
<div class="editor-bar">
  <div class="editor-bar-inner">
    <div class="editor-label">JSON</div>
    <textarea id="json-input" class="editor-textarea" spellcheck="false" placeholder="Вставьте JSON сюда..."></textarea>
    <div id="error-msg" class="error-msg"></div>
    <div class="editor-actions">
      <button class="btn-apply" onclick="applyJson()">Применить</button>
      <button class="btn-reset" onclick="document.getElementById('json-input').value='';applyJson();">Сбросить</button>
    </div>
  </div>
</div>

<!-- Product page preview -->
<div class="preview" id="preview">
  ${productPageHtml('')}
</div>

<script>
  // Show placeholder on load
  window.addEventListener('DOMContentLoaded', () => {
    document.getElementById('cards-grid').innerHTML =
      '<div class="empty-recommendations">Вставьте JSON</div>';
  });

  const SUBTITLES = {
    BANK_REC:       'Заблокированный счёт — стоп-фактор для банка. Одобрение невозможно до его снятия.',
    BKI_REC:        'Активная просрочка — главная причина отказа. Банк не одобрит заявку пока долг не погашен.',
    PAYMENT_REC:    'Больший взнос снижает сумму кредита и долговую нагрузку — банк видит меньший риск.',
    PDN_REC:        'Банк считает текущую долговую нагрузку, ее снижение — ключевое условие для одобрения.',
    COBORROWER_REC: 'Человек со стабильным доходом и чистой кредитной историей снижает риск для банка.',
    CREDIT_REC:     'Меньшая сумма снижает ежемесячный платёж, банк охотнее одобряет такие заявки.',
  };

  function formatValue(name, value) {
    if (value === null || value === undefined || value === '') return '';
    if (typeof value === 'string') {
      if (value.includes('|')) return '';
      const num = Number(value.replace(/\s/g, ''));
      if (!isNaN(num) && value.trim() !== '') {
        if (name === 'COBORROWER_REC') return Math.round(num) + ' баллов';
        return Math.round(num).toLocaleString('ru-RU') + ' ₽';
      }
      return value;
    }
    if (name === 'COBORROWER_REC') return Math.round(value) + ' баллов';
    return Math.round(value).toLocaleString('ru-RU') + ' ₽';
  }

  function mapToCards(items) {
    if (!Array.isArray(items)) return [];
    const recs = items.filter(i => i.execStrategy !== null).sort((a,b) => a.priority - b.priority);
    const seen = new Set();
    const unique = [];
    for (const item of recs) {
      if (item.name === 'COBORROWER_REC') { if (seen.has('COBORROWER_REC')) continue; seen.add('COBORROWER_REC'); }
      unique.push(item);
    }
    return unique.map(item => {
      const desc = (item.description || item['='] || '').trim();
      const fv = formatValue(item.name, item.value);
      const title = item.name === 'COBORROWER_REC'
        ? 'Добавьте созаемщика с хорошим рейтингом'
        : (fv ? desc + ' ' + fv : desc);
      return {
        priority: (item.expectedAR - item.baseAR) > 0.02 ? 'important' : 'additional',
        title,
        description: SUBTITLES[item.name] || '',
      };
    }).sort((a, b) => (a.priority === b.priority ? 0 : a.priority === 'important' ? -1 : 1));
  }

  function applyJson() {
    const textarea = document.getElementById('json-input');
    const errorMsg = document.getElementById('error-msg');
    const btn = document.querySelector('.btn-apply');
    textarea.classList.remove('error');
    errorMsg.textContent = '';

    if (!textarea.value.trim()) {
      document.getElementById('cards-grid').innerHTML =
        '<div class="empty-recommendations">Вставьте JSON</div>';
      return;
    }

    // Show spinner
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span>Применить';

    setTimeout(() => {
      _doApply(textarea, errorMsg);
      btn.disabled = false;
      btn.innerHTML = 'Применить';
    }, 400);
  }

  function _doApply(textarea, errorMsg) {

    let raw;
    try {
      const text = textarea.value;
      const start = text.indexOf('[');
      let cleaned = (start > 0 ? text.slice(start) : text).replace(/\\\\_/g, '_').trim();
      if (!cleaned.endsWith(']')) cleaned += ']';
      raw = JSON.parse(cleaned);
    } catch (e) {
      textarea.classList.add('error');
      // Extract position from error message to show context
      const posMatch = e.message.match(/position (\\d+)/);
      let hint = '';
      if (posMatch) {
        const pos = parseInt(posMatch[1]);
        const text = textarea.value;
        const start = text.indexOf('[');
        const cleaned = (start > 0 ? text.slice(start) : text).replace(/\\\\_/g, '_');
        hint = ' → «' + cleaned.slice(Math.max(0, pos - 20), pos + 20) + '»';
      }
      errorMsg.textContent = 'Ошибка: ' + e.message + hint;
      return;
    }

    const cards = mapToCards(raw).map(card => {
      const isImportant = card.priority === 'important';
      const labelColor = isImportant ? '#019d3f' : '#a4adb2';
      const labelText  = isImportant ? '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#019d3f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>ГЛАВНОЕ' : 'ДОПОЛНИТЕЛЬНО';
      return \`<div class="card">
        <div class="card-label" style="color:\${labelColor}">\${labelText}</div>
        <div>
          <div class="card-title">\${escape(card.title || '')}</div>
          <div class="card-description">\${escape(card.description || '')}</div>
        </div>
      </div>\`;
    }).join('');

    document.getElementById('cards-grid').innerHTML =
      cards || '<div class="empty-recommendations">Рекомендации отсутствуют</div>';
  } // end _doApply

  function escape(str) {
    return String(str)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  // Apply on Ctrl+Enter / Cmd+Enter
  document.getElementById('json-input').addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') applyJson();
  });
</script>

</body>
</html>`;
}

function productPageHtml(cardsHtml) {
  return `
  <div class="content-wrap">
    <div class="participant">
      <div class="participant-top">
        <div class="participant-date">Рекомендации от 19 января</div>
        <div class="participant-name-row">
          <div class="participant-name">Ермолаев Евгений Федорович</div>
          <div class="update-hint">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M1 4v6h6M23 20v-6h-6" stroke="#858585" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" stroke="#858585" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            Обновить можно c 5 июня 12:00
          </div>
        </div>

        <div class="banner">
          <div class="banner-inner">
            <svg class="banner-icon" viewBox="0 0 24 24" fill="none">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" fill="#ea4310"/>
              <line x1="12" y1="9" x2="12" y2="13" stroke="white" stroke-width="2" stroke-linecap="round"/>
              <line x1="12" y1="17" x2="12.01" y2="17" stroke="white" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <div>
              <div class="banner-title">Предварительно не одобрен</div>
              <div class="banner-desc">Банк не одобрит клиента, изучите рекомендации</div>
            </div>
          </div>
        </div>

        <div class="indicators-row">
          <div class="indicator">
            <div class="indicator-header">
              <span class="indicator-label">Средняя долговая нагрузка</span>
              <span class="indicator-value">35%</span>
            </div>
            <div class="indicator-bar">
              <div class="bar-segment" style="background:#04b44a; flex:2;"></div>
              <div class="bar-segment" style="background:#ffc533; flex:1.5; border-radius:0;"></div>
              <div class="bar-marker"></div>
              <div class="bar-segment" style="background:#ffc533; flex:1.5; border-radius:0;"></div>
              <div class="bar-segment" style="background:#ce6809; flex:1.5; border-radius:0;"></div>
              <div class="bar-segment" style="background:#ea4310; flex:1.5; border-radius:0 8px 8px 0;"></div>
            </div>
            <div class="indicator-note">С учетом кредита увеличится до 15%</div>
          </div>
          <div class="indicator">
            <div class="indicator-header">
              <span class="indicator-label">Средний финансовый рейтинг</span>
              <span class="indicator-value">453</span>
            </div>
            <div class="indicator-bar">
              <div class="bar-segment" style="background:#ea4310; flex:2;"></div>
              <div class="bar-segment" style="background:#ffc533; flex:1; border-radius:0;"></div>
              <div class="bar-marker"></div>
              <div class="bar-segment" style="background:#ffc533; flex:1; border-radius:0;"></div>
              <div class="bar-segment" style="background:#04b44a; flex:1.5; border-radius:0;"></div>
              <div class="bar-segment" style="background:#019d3f; flex:2; border-radius:0 8px 8px 0;"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="divider"></div>

      <div class="recommendations-block">
        <div>
          <div class="recommendations-title">Рекомендации</div>
          <div class="recommendations-subtitle">Вот что может повлиять на решение банка</div>
        </div>
        <div class="cards-grid" id="cards-grid">
          ${cardsHtml || '<div class="empty-recommendations">Рекомендации отсутствуют</div>'}
        </div>
      </div>
    </div>
  </div>
  `;
}

// ── Standalone page (for /view/:id links) ────────────────────────────────────
function renderCard(card) {
  const isImportant = card.priority === 'important';
  return `<div class="card">
    <div class="card-label" style="color:${isImportant ? '#019d3f' : '#a4adb2'}">${isImportant ? '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#019d3f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>ГЛАВНОЕ' : 'ДОПОЛНИТЕЛЬНО'}</div>
    <div>
      <div class="card-title">${escapeHtml(card.title || '')}</div>
      ${card.description ? `<div class="card-description">${escapeHtml(card.description)}</div>` : ''}
    </div>
  </div>`;
}

function renderPage(data) {
  // data may be a raw string with prefix text before the JSON array
  if (typeof data === 'string') {
    const start = data.indexOf('[');
    try { data = JSON.parse(start > 0 ? data.slice(start) : data); } catch(e) { data = []; }
  }
  const items = Array.isArray(data) ? data : (Array.isArray(data.recommendations) ? data.recommendations : []);
  const cardsHtml = mapJsonToCards(items).map(renderCard).join('');

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Прескоринг</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"/>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Inter', sans-serif; background: white; color: #32393e; display: flex; flex-direction: column; align-items: center; }
    :root {
      --white:#ffffff; --bg:#f5f6f8; --font-title:#32393e; --font-base:#32393e;
      --font-subtitle:#858585; --font-muted:#a4adb2; --primary:#5392f7;
      --primary-darken:#2474f5; --green-900:#019d3f; --orange-800:#ea4310;
      --orange-400-bg:rgba(234,67,16,0.15); --border-radius-xs:8px; --border-radius-m:16px;
      --shadow-card:0px 15px 15px rgba(71,103,136,0.06),0px 8px 7.5px rgba(71,103,136,0.03),0px 4px 2.5px rgba(71,103,136,0.04);
    }
    .page-header{background:var(--bg);width:100%;height:80px;display:flex;align-items:center;padding:0 48px;border-bottom:1px solid rgba(5,31,81,0.06);}
    .header-logo{font-size:20px;font-weight:700;color:var(--font-title);letter-spacing:-0.4px;}
    .page-container{max-width:1520px;width:100%;display:flex;align-items:flex-start;justify-content:space-between;padding:0 0 64px;}
    .main{width:886px;display:flex;flex-direction:column;gap:64px;padding:0 8px;}
    .form-container{display:flex;flex-direction:column;gap:40px;}
    .toolbar{display:flex;align-items:center;gap:4px;color:var(--font-muted);font-size:12px;font-weight:600;cursor:pointer;}
    .page-heading{display:flex;align-items:center;justify-content:space-between;}
    .page-title{font-size:36px;font-weight:700;color:var(--font-title);letter-spacing:-0.79px;line-height:1.3;}
    .page-subtitle{display:flex;align-items:center;gap:4px;color:var(--font-subtitle);font-size:12px;}
    .participant{display:flex;flex-direction:column;gap:32px;}
    .participant-top{display:flex;flex-direction:column;gap:16px;}
    .participant-date{color:var(--font-subtitle);font-size:12px;}
    .participant-name-row{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;}
    .participant-name{font-size:26px;font-weight:700;color:var(--font-title);letter-spacing:-0.53px;line-height:1.3;}
    .update-hint{display:flex;align-items:center;gap:4px;color:var(--font-subtitle);font-size:12px;}
    .banner{background:var(--orange-400-bg);border-radius:var(--border-radius-xs);padding:16px;}
    .banner-inner{display:flex;gap:8px;align-items:flex-start;}
    .banner-icon{width:24px;height:24px;flex-shrink:0;}
    .banner-title{font-size:16px;font-weight:600;color:#32383d;letter-spacing:-0.18px;line-height:1.4;}
    .banner-desc{font-size:14px;font-weight:500;color:#32383d;line-height:1.4;margin-top:2px;}
    .indicators-row{display:flex;gap:24px;}
    .indicator{display:flex;flex-direction:column;gap:2px;width:423px;}
    .indicator-header{display:flex;align-items:center;justify-content:space-between;gap:4px;}
    .indicator-label{font-size:14px;color:var(--font-title);line-height:1.4;}
    .indicator-value{font-size:24px;font-weight:600;color:var(--font-base);letter-spacing:-0.47px;line-height:1.3;white-space:nowrap;}
    .indicator-bar{height:6px;display:flex;align-items:center;gap:2px;margin:4px 0;}
    .bar-segment{height:6px;flex:1;}
    .bar-segment:first-child{border-radius:8px 0 0 8px;}
    .bar-segment:last-child{border-radius:0 8px 8px 0;}
    .bar-marker{width:6px;height:16px;background:white;border-radius:2px;flex-shrink:0;}
    .indicator-note{font-size:14px;color:var(--font-title);line-height:1.4;}
    .divider{width:100%;height:1px;background:rgba(5,31,81,0.08);}
    .recommendations-block{display:flex;flex-direction:column;gap:16px;}
    .recommendations-title{font-size:24px;font-weight:700;color:var(--font-title);letter-spacing:-0.47px;line-height:1.3;}
    .recommendations-subtitle{font-size:14px;color:var(--font-base);line-height:1.4;margin-top:4px;}
    .cards-grid{display:flex;flex-wrap:wrap;gap:8px;}
    .card{background:var(--white);border:1px solid rgba(5,31,81,0.04);border-radius:var(--border-radius-m);box-shadow:var(--shadow-card);padding:16px;display:flex;flex-direction:column;gap:16px;min-width:431px;max-width:431px;flex:1 0 0;}
    .card-label{font-size:12px;font-weight:600;letter-spacing:0.96px;text-transform:uppercase;line-height:1.5;}
    .card-title{font-size:14px;font-weight:600;color:var(--font-base);line-height:1.4;}
    .card-description{font-size:14px;color:var(--font-base);line-height:1.4;margin-top:2px;}
    .empty-recommendations{color:var(--font-muted);font-size:14px;padding:8px 0;}
    .approval-section{display:flex;flex-direction:column;gap:12px;padding:8px 0;}
    .approval-title{font-size:24px;font-weight:700;color:var(--font-title);letter-spacing:-0.47px;line-height:1.3;}
    .approval-amounts{display:flex;align-items:flex-end;gap:12px;font-size:36px;font-weight:600;letter-spacing:-1px;line-height:1.4;}
    .approval-main{color:var(--font-base);}
    .approval-monthly{color:var(--font-subtitle);}
    .approval-note{font-size:14px;color:var(--font-base);line-height:1.4;display:flex;flex-wrap:wrap;gap:4px;align-items:center;}
    .approval-delta{color:var(--green-900);font-weight:600;}
    .approval-rate{font-weight:600;}
    .details-toggle{display:flex;align-items:center;gap:8px;color:var(--primary-darken);font-size:14px;font-weight:600;cursor:pointer;padding:4px;}
    .footer{display:flex;flex-direction:column;gap:32px;}
    .btn-row{display:flex;gap:14px;}
    .btn-group{flex:1;display:flex;flex-direction:column;gap:9px;align-items:center;}
    .page-btn{width:100%;height:56px;border-radius:var(--border-radius-xs);font-size:16px;font-weight:600;letter-spacing:-0.18px;cursor:pointer;border:none;display:flex;align-items:center;justify-content:center;}
    .page-btn-secondary{background:#f5faff;color:var(--primary-darken);}
    .page-btn-primary{background:var(--primary);color:white;}
    .btn-hint{font-size:12px;font-weight:500;color:var(--font-subtitle);text-align:center;}
    .sidebar{width:488px;padding:32px 8px 0;display:flex;flex-direction:column;gap:30px;position:sticky;top:0;}
    .client-name-row{display:flex;gap:4px;font-size:14px;font-weight:500;line-height:1.4;white-space:nowrap;overflow:hidden;}
    .client-name{color:#000;} .client-age{color:var(--font-muted);}
    .client-phone{font-size:12px;color:var(--font-base);line-height:16px;}
    .client-status{display:inline-flex;align-items:center;background:#f7effe;border-radius:4px;padding:2px 4px;font-size:12px;font-weight:500;color:#6f658c;}
    .sidebar-actions{display:flex;gap:8px;}
    .icon-btn{background:rgba(5,31,81,0.04);border-radius:var(--border-radius-xs);border:none;cursor:pointer;display:flex;align-items:center;gap:4px;padding:9px 12px;font-size:12px;font-weight:600;color:var(--font-base);}
    .icon-btn-square{width:36px;height:36px;padding:9px;justify-content:center;}
    .nav{display:flex;flex-direction:column;gap:8px;}
    .nav-product{display:flex;align-items:center;gap:12px;position:relative;padding-left:20px;}
    .nav-dot{position:absolute;left:0;top:8px;width:8px;height:8px;background:#e84e0e;border-radius:2px;}
    .nav-product-name{font-size:16px;font-weight:600;color:#e84e0e;letter-spacing:-0.26px;}
    .nav-tag{border:1.33px solid #e84e0e;color:#e84e0e;font-size:10px;font-weight:500;padding:2px 5px;border-radius:4px;}
    .substeps{display:flex;flex-direction:column;gap:10px;padding-left:14px;}
    .substep{font-size:14px;font-weight:400;color:#4c555b;padding-left:14px;position:relative;}
    .substep::before{content:'';position:absolute;left:0;top:50%;transform:translateY(-50%);width:5px;height:3px;background:#e84e0e;border-radius:0 1px 1px 0;}
    .substep-active{font-weight:600;color:#e84e0e;}
    .substep-inactive{color:var(--font-muted);}
    .page-footer{background:var(--bg);width:100%;height:100px;display:flex;align-items:center;justify-content:center;}
    .powered-by{display:flex;align-items:center;gap:4px;font-size:14px;color:var(--font-subtitle);}
    .powered-logo{font-weight:700;}
    @media(max-width:1200px){.page-container{padding:0 16px 64px;}.main{width:100%;}.sidebar{display:none;}.card{min-width:calc(50% - 4px);max-width:calc(50% - 4px);}}
    @media(max-width:768px){.card{min-width:100%;max-width:100%;}.indicators-row{flex-direction:column;}.indicator{width:100%;}}
  </style>
</head>
<body>
  ${productPageHtml(cardsHtml)}
</body>
</html>`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

module.exports = { renderPage, renderEditor };
