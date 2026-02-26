// script.js – interactive dashboard with local storage

/**********  DATA & STATE  **********/
const STORAGE_KEY = 'paper_docs';
let documents = [];               // array of { id, title, content }
let currentDocId = null;

// DOM elements
const docListEl = document.getElementById('docList');
const newDocBtn = document.getElementById('newDocBtn');
const titleInput = document.getElementById('docTitleInput');
const editorEl = document.getElementById('editorContent');
const wordCountEl = document.getElementById('wordCount');

/**********  INIT / LOAD FROM LOCALSTORAGE  **********/
function loadFromStorage() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      documents = JSON.parse(stored);
    } catch (e) {
      documents = [];
    }
  }
  // if empty, seed a welcome document
  if (!documents || documents.length === 0) {
    const now = Date.now();
    documents = [
      {
        id: 'doc-' + now,
        title: 'Welcome',
        content: '<h1>👋 welcome to paper</h1><p>This is a <strong>minimal</strong> note app. Use the toolbar to <em>style</em> text, create <u>underlines</u>, lists:</p><ul><li>bullet points</li><li>and more</li></ul><p>Your notes live in <strong>local storage</strong> — no signup, no cloud.</p>'
      },
      {
        id: 'doc-' + (now + 1),
        title: 'Formatting demo',
        content: '<h2>headings · bold · italic</h2><p>You can <span style="background-color: #f0f0f0;">highlight</span> or <s>strikethrough</s> text. Everything stays in your browser.</p>'
      }
    ];
  }
  // ensure each doc has title and content (if old schema)
  documents = documents.map(d => ({
    id: d.id || 'doc-' + Date.now() + Math.random(),
    title: d.title || 'untitled',
    content: d.content || ''
  }));
}

function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
}

/**********  RENDER DOCUMENT LIST  **********/
function renderList() {
  if (!docListEl) return;
  docListEl.innerHTML = '';
  if (documents.length === 0) {
    docListEl.innerHTML = '<div class="text-muted small p-2 text-center">✨ no notes — create one</div>';
    return;
  }
  documents.forEach(doc => {
    const item = document.createElement('div');
    item.className = `list-group-item d-flex justify-content-between align-items-center p-2 ${currentDocId === doc.id ? 'active' : ''}`;
    item.dataset.docId = doc.id;

    // title span
    const titleSpan = document.createElement('span');
    titleSpan.className = 'text-truncate';
    titleSpan.textContent = doc.title || 'untitled';
    titleSpan.style.maxWidth = 'calc(100% - 40px)';

    // delete button (with icon)
    const delBtn = document.createElement('span');
    delBtn.className = 'delete-doc text-secondary';
    delBtn.innerHTML = '<i class="bi bi-x-lg"></i>';
    delBtn.setAttribute('role', 'button');
    delBtn.setAttribute('aria-label', 'delete note');
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();  // prevent triggering load
      deleteDocument(doc.id);
    });

    item.appendChild(titleSpan);
    item.appendChild(delBtn);

    // click to load document
    item.addEventListener('click', () => loadDocument(doc.id));
    docListEl.appendChild(item);
  });
}

/**********  CRUD OPERATIONS  **********/
function createNewDocument() {
  // save current before creating new
  saveCurrentDocument();

  const newId = 'doc-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
  const newDoc = {
    id: newId,
    title: 'new note',
    content: '<p style="color: #555;">start typing...</p>'
  };
  documents.push(newDoc);
  saveToStorage();
  renderList();
  loadDocument(newId);
}

function deleteDocument(docId) {
  if (!confirm('Delete this note?')) return;
  const index = documents.findIndex(d => d.id === docId);
  if (index === -1) return;
  documents.splice(index, 1);
  saveToStorage();

  if (currentDocId === docId) {
    // if deleted current, load first available or clear
    if (documents.length > 0) {
      loadDocument(documents[0].id);
    } else {
      // empty state
      currentDocId = null;
      titleInput.value = '';
      editorEl.innerHTML = '';
      updateWordCount();
      renderList();
    }
  } else {
    renderList();
  }
}

// load document into editor + title
function loadDocument(docId) {
  // first, save any unsaved changes in current doc
  saveCurrentDocument();

  const doc = documents.find(d => d.id === docId);
  if (!doc) return;

  currentDocId = doc.id;
  titleInput.value = doc.title || '';
  editorEl.innerHTML = doc.content || '';
  updateWordCount();
  renderList(); // re-render to update active class
}

// save current editor content and title to current document
function saveCurrentDocument() {
  if (!currentDocId) return;

  const doc = documents.find(d => d.id === currentDocId);
  if (!doc) return;

  const newTitle = titleInput.value.trim() || 'untitled';
  const newContent = editorEl.innerHTML;

  if (doc.title !== newTitle || doc.content !== newContent) {
    doc.title = newTitle;
    doc.content = newContent;
    saveToStorage();
    // only update list if title changed
    if (doc.title !== newTitle) renderList();
  }
  updateWordCount();
}

// word count (rough)
function updateWordCount() {
  const text = editorEl.innerText || '';
  const words = text.split(/\s+/).filter(w => w.length > 0).length;
  wordCountEl.innerText = `${words} word${words !== 1 ? 's' : ''}`;
}

/**********  FORMATTING (using document.execCommand)  **********/
function applyFormat(command, value = null) {
  // special handling for undo/redo (contenteditable history)
  if (command === 'undo' || command === 'redo') {
    document.execCommand(command, false, null);
    return;
  }
  // headings: use formatBlock
  if (command === 'heading') {
    document.execCommand('formatBlock', false, value);
    return;
  }
  // all other (bold, italic, lists, underline, strike, removeFormat)
  document.execCommand(command, false, value);
  editorEl.focus(); // keep focus after click
}

/**********  AUTO-SAVE DEBOUNCE  **********/
let autoSaveTimer;
function triggerAutoSave() {
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => {
    saveCurrentDocument();
  }, 400);
}

/**********  EVENT LISTENERS  **********/
// new document button
newDocBtn.addEventListener('click', createNewDocument);

// editor content changes -> auto-save
editorEl.addEventListener('input', () => {
  triggerAutoSave();
  updateWordCount();
});

// title input changes
titleInput.addEventListener('input', () => {
  triggerAutoSave();
  // live update list title (optional)
  if (currentDocId) {
    const doc = documents.find(d => d.id === currentDocId);
    if (doc) {
      doc.title = titleInput.value.trim() || 'untitled';
      renderList(); // reflect new title immediately
    }
  }
});

// toolbar buttons (event delegation)
document.querySelector('.btn-toolbar').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  e.preventDefault();

  const format = btn.dataset.format;
  if (!format) return;

  const value = btn.dataset.value || null;
  applyFormat(format, value);
});

// also handle keyboard shortcuts? not necessary, browser does basic.
// but we want to keep saving on blur
window.addEventListener('blur', () => saveCurrentDocument());

// before unload save (just in case)
window.addEventListener('beforeunload', () => saveCurrentDocument());

// initialise
loadFromStorage();
if (documents.length > 0) {
  loadDocument(documents[0].id); // load first by default
} else {
  // edge case: no documents (should not happen because seed)
  currentDocId = null;
  renderList();
}

// extra: ensure editor always has focus when clicked away
editorEl.addEventListener('focus', () => {}); // no-op

// update word count on any change
setInterval(() => {
  if (currentDocId) updateWordCount();
}, 1000); // gentle background sync

// graceful handling if contenteditable loses selection for toolbar
// no extra needed, execCommand uses current selection.