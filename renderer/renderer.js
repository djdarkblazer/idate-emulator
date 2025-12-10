const tabs  = document.querySelectorAll('.tab-btn');
const views = document.querySelectorAll('.view');

const startBtn   = document.getElementById('start-btn');
const logOutput  = document.getElementById('log-output');
const saveLogBtn = document.getElementById('save-log-btn');

const charNameInput  = document.getElementById('char-name');
const genderSelect   = document.getElementById('gender');
const honeyNameInput = document.getElementById('honey-name');
const eventSelect    = document.getElementById('event-id');

const hairSelect      = document.getElementById('hair-id');
const faceSelect      = document.getElementById('face-id');
const jacketSelect    = document.getElementById('jacket-id');
const glovesSelect    = document.getElementById('gloves-id');
const pantsSelect     = document.getElementById('pants-id');
const shoesSelect     = document.getElementById('shoes-id');
const braceletSelect  = document.getElementById('bracelet-id');
const bagSelect       = document.getElementById('bag-id');
const glassesSelect   = document.getElementById('glasses-id');
const earringSelect   = document.getElementById('earring-id');
const titleSelect     = document.getElementById('title-id');
const petSelect       = document.getElementById('pet-id');
const nicknameColorSelect = document.getElementById('nicknamecolor-id');
const chatColorSelect     = document.getElementById('chatcolor-id');
const setItemSelect       = document.getElementById('setitem-id');
const resetAvatarBtn      = document.getElementById('reset-avatar-btn');

const browseBtn     = document.getElementById('browse-path-btn');
const launcherInput = document.getElementById('launcher-path');

const MAX_LINE_LENGTH = 200;

let currentState = 'start';
let logBuffer = [];
let avatarCategories = [];
let initialSettings = null;

/* ------------------------------------------------------------------ */
/*  Promo carousel                                                     */
/* ------------------------------------------------------------------ */
function initPromoCarousel() {
  const slidesContainer = document.getElementById('carousel-slides');
  const dotsContainer   = document.getElementById('carousel-dots');
  const prevBtn         = document.querySelector('.promo-carousel .prev');
  const nextBtn         = document.querySelector('.promo-carousel .next');

  if (!slidesContainer || !dotsContainer) return;

  const slides = Array.from(slidesContainer.querySelectorAll('.carousel-slide'));
  const dots   = Array.from(dotsContainer.querySelectorAll('.dot'));
  const total  = slides.length;

  if (!total) return;

  let currentIndex = 0;
  let autoTimer = null;

  function goToSlide(index) {
    currentIndex = (index + total) % total;
    const offset = -currentIndex * 100;
    slidesContainer.style.transform = `translateX(${offset}%)`;

    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === currentIndex);
    });
  }

  function nextSlide() {
    goToSlide(currentIndex + 1);
  }

  function prevSlide() {
    goToSlide(currentIndex - 1);
  }

  function resetTimer() {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = setInterval(nextSlide, 5000);
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      nextSlide();
      resetTimer();
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      prevSlide();
      resetTimer();
    });
  }

  dots.forEach((dot, index) => {
    dot.addEventListener('click', () => {
      goToSlide(index);
      resetTimer();
    });
  });

  goToSlide(0);
  resetTimer();
}

function getCurrentGender() {
  const g = Number(genderSelect?.value);
  return g === 2 ? 'female' : 'male';
}

function filterByGender(items) {
  const gender = getCurrentGender();
  return items.filter(item => {
    if (typeof item.ItemTypeId !== 'number') return true;
    if (gender === 'male') {
      return item.ItemTypeId % 2 === 1;
    } else {
      return item.ItemTypeId % 2 === 0;
    }
  });
}

function populateSelect(selectEl, items) {
  if (!selectEl) return;

  selectEl.innerHTML = '';

  const emptyOpt = document.createElement('option');
  emptyOpt.value = '';
  emptyOpt.textContent = '-- Select --';
  selectEl.appendChild(emptyOpt);

  if (!items || !items.length) return;

  items.forEach(item => {
    const opt = document.createElement('option');
    opt.value = String(item.ItemTypeId ?? '');
    opt.textContent = item.ItemName || `Item ${item.ItemTypeId}`;
    selectEl.appendChild(opt);
  });
}

function updateAvatarSelects() {
  if (!avatarCategories.length) return;

  const hairAll           = avatarCategories.filter(i => i.Category === 11);
  const faceAll           = avatarCategories.filter(i => i.Category === 12);
  const jacketAll         = avatarCategories.filter(i => i.Category === 13);
  const glovesAll         = avatarCategories.filter(i => i.Category === 14);
  const pantsAll          = avatarCategories.filter(i => i.Category === 15);
  const shoesAll          = avatarCategories.filter(i => i.Category === 16);
  const braceletAll       = avatarCategories.filter(i => i.Category === 31);
  const bagAll            = avatarCategories.filter(i => i.Category === 32);
  const glassesAll        = avatarCategories.filter(i => i.Category === 33);
  const earringAll        = avatarCategories.filter(i => i.Category === 34);
  const titleAll          = avatarCategories.filter(i => i.Category === 36);
  const petAll            = avatarCategories.filter(i => i.Category === 37);
  const nicknameColorAll  = avatarCategories.filter(i => i.Category === 38);
  const chatColorAll      = avatarCategories.filter(i => i.Category === 39);
  const setitemAll        = avatarCategories.filter(i => i.Category === 40);

  const hairItems          = filterByGender(hairAll);
  const faceItems          = filterByGender(faceAll);
  const jacketItems        = filterByGender(jacketAll);
  const glovesItems        = filterByGender(glovesAll);
  const pantsItems         = filterByGender(pantsAll);
  const shoesItems         = filterByGender(shoesAll);
  const braceletItems      = filterByGender(braceletAll);
  const bagItems           = filterByGender(bagAll);
  const glassesItems       = filterByGender(glassesAll);
  const earringItems       = filterByGender(earringAll);
  const titleItems         = filterByGender(titleAll);
  const petItems           = filterByGender(petAll);
  const nicknameColorItems = filterByGender(nicknameColorAll);
  const chatColorItems     = filterByGender(chatColorAll);
  const setitemItems       = filterByGender(setitemAll);

  populateSelect(hairSelect,   hairItems);
  populateSelect(faceSelect,   faceItems);
  populateSelect(jacketSelect, jacketItems);
  populateSelect(glovesSelect, glovesItems);
  populateSelect(pantsSelect,  pantsItems);
  populateSelect(shoesSelect,  shoesItems);
  populateSelect(braceletSelect,  braceletItems);
  populateSelect(bagSelect,       bagItems);
  populateSelect(glassesSelect,   glassesItems);
  populateSelect(earringSelect,   earringItems);
  populateSelect(titleSelect,     titleItems);
  populateSelect(petSelect,       petItems);
  populateSelect(nicknameColorSelect, nicknameColorItems);
  populateSelect(chatColorSelect,     chatColorItems);
  populateSelect(setItemSelect,       setitemItems);
}

function applyAvatarSelectionsFromSettings() {
  if (!initialSettings) return;
  if (!avatarCategories.length) return;

  updateAvatarSelects();

  const s = initialSettings;

  if (hairSelect)      hairSelect.value      = s.hairId   != null ? String(s.hairId)   : '';
  if (faceSelect)      faceSelect.value      = s.faceId   != null ? String(s.faceId)   : '';
  if (jacketSelect)    jacketSelect.value    = s.jacketId != null ? String(s.jacketId) : '';
  if (glovesSelect)    glovesSelect.value    = s.glovesId != null ? String(s.glovesId) : '';
  if (pantsSelect)     pantsSelect.value     = s.pantsId  != null ? String(s.pantsId)  : '';
  if (shoesSelect)     shoesSelect.value     = s.shoesId  != null ? String(s.shoesId)  : '';
  if (braceletSelect)  braceletSelect.value  = s.braceletId  != null ? String(s.braceletId)  : '';
  if (bagSelect)       bagSelect.value       = s.bagId       != null ? String(s.bagId)       : '';
  if (glassesSelect)   glassesSelect.value   = s.glassesId   != null ? String(s.glassesId)   : '';
  if (earringSelect)   earringSelect.value   = s.earringId   != null ? String(s.earringId)   : '';
  if (titleSelect)     titleSelect.value     = s.titleId     != null ? String(s.titleId)     : '';
  if (petSelect)       petSelect.value       = s.petId       != null ? String(s.petId)       : '';
  if (nicknameColorSelect) {
    nicknameColorSelect.value =
      s.nicknameColorId != null ? String(s.nicknameColorId) : '';
  }
  if (chatColorSelect) {
    chatColorSelect.value =
      s.chatColorId != null ? String(s.chatColorId) : '';
  }

  // Accept both legacy "setitemId" and new "setItemId"
  const setId = s.setItemId ?? s.setitemId;
  if (setItemSelect) {
    setItemSelect.value = setId != null ? String(setId) : '';
  }
}

function resetAvatarSettings() {
  updateAvatarSelects();

  const avatarSelects = [
    hairSelect, faceSelect, jacketSelect, glovesSelect,
    pantsSelect, shoesSelect, braceletSelect, bagSelect,
    glassesSelect, earringSelect, titleSelect, petSelect,
    nicknameColorSelect, chatColorSelect, setItemSelect
  ];

  avatarSelects.forEach(select => {
    if (!select) return;
    select.selectedIndex = 0;
  });

  pushSettings();
  addLog('Avatar settings have been reset.');
}

window.addEventListener('DOMContentLoaded', () => {
  fetch('avatar-categories.json')
    .then(res => {
      if (!res.ok) throw new Error('Failed to load avatar-categories.json');
      return res.json();
    })
    .then(data => {
      avatarCategories = Array.isArray(data) ? data : [data];
      console.log('Loaded avatar categories:', avatarCategories.length);
      applyAvatarSelectionsFromSettings();
    })
    .catch(err => {
      console.error('Error loading avatar-categories.json:', err);
    });

  initPromoCarousel();
});

if (window.emu && window.emu.onInitSettings) {
  window.emu.onInitSettings((settings) => {
    initialSettings = settings;

    if (charNameInput)  charNameInput.value  = settings.characterName || '';
    if (genderSelect)   genderSelect.value   = String(settings.gender ?? 2);
    if (honeyNameInput) honeyNameInput.value = settings.honeyName || '';
    if (eventSelect)    eventSelect.value    = String(settings.eventId ?? 0);
    if (launcherInput)  launcherInput.value  = settings.launcherPath || '';

    applyAvatarSelectionsFromSettings();
  });
}

/* ------------------------------------------------------------------ */
/*  Browse for launcher exe                                            */
/* ------------------------------------------------------------------ */
if (browseBtn && launcherInput) {
  browseBtn.addEventListener('click', async () => {
    if (!window.emuAPI || typeof window.emuAPI.browseExe !== 'function') {
      addLog('Launcher picker not available (emuAPI.browseExe missing).');
      return;
    }

    try {
      const filePath = await window.emuAPI.browseExe();
      if (filePath) {
        launcherInput.value = filePath;
        pushSettings();
        addLog(`Launcher path set: ${filePath}`);
      }
    } catch (err) {
      console.error('browseExe failed:', err);
      addLog('Failed to pick launcher path.');
    }
  });
}

tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const viewId = tab.getAttribute('data-view');

    tabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');

    views.forEach(v => {
      if (v.id === viewId) v.classList.add('active');
      else v.classList.remove('active');
    });
  });
});

function addLog(message) {
  if (!logOutput) return;

  const time = new Date().toLocaleTimeString();
  const line = `[${time}] ${message}`;
  logBuffer.push(line);

  const el = document.createElement('div');
  el.className = 'log-line';
  el.textContent = line;
  logOutput.appendChild(el);
  logOutput.scrollTop = logOutput.scrollHeight;
}

function safeLog(line) {
  if (!logOutput) return;
  if (line.length > MAX_LINE_LENGTH) {
    line = line.slice(0, MAX_LINE_LENGTH) + '…';
  }
  logOutput.textContent += line + '\n';
}

if (window.emu && window.emu.onLogLine) {
  window.emu.onLogLine((line) => {
    const time = new Date().toLocaleTimeString();
    const formatted = `[${time}] ${line}`;
    logBuffer.push(formatted);

    const el = document.createElement('div');
    el.className = 'log-line';
    el.textContent = formatted;
    logOutput.appendChild(el);
    logOutput.scrollTop = logOutput.scrollHeight;
  });
}

function applyState() {
  const btn = document.getElementById('start-btn');
  const saveBtn = document.getElementById('save-log-btn');

  console.log('[UI] Applying state:', currentState);

  if (!btn) {
    console.error('❌ start-btn not found in DOM');
    return;
  }

  btn.classList.remove('btn--primary', 'btn--danger');

  if (currentState === 'start') {
    btn.textContent = 'START SERVER';
    btn.classList.add('btn--primary');
    saveBtn?.classList.add('hidden');
  }

  else if (currentState === 'starting') {
    btn.textContent = 'STARTING...';
    btn.classList.add('btn--primary');
    saveBtn?.classList.add('hidden');
  }

  else if (currentState === 'stop') {
    btn.textContent = 'STOP SERVER';
    btn.classList.add('btn--danger');
    saveBtn?.classList.remove('hidden');
  }

  console.log('[UI] Button classes now:', btn.className);
}

/* ------------------------------------------------------------------ */
/*  Start / Stop button                                                */
/* ------------------------------------------------------------------ */
if (startBtn) {
  startBtn.addEventListener('click', async () => {
    console.log('[STATE] Button clicked, currentState =', currentState);

    if (!window.emu) {
      addLog('IPC bridge (window.emu) not available.');
      return;
    }

    // START SERVER 
    if (currentState === 'start') {

      // Validate launcher path first
      const launcherPath = (launcherInput?.value || '').trim();

      if (!launcherPath) {
        alert(
          'iDateLauncher.exe is not set.\n\n' +
          'Please locate and select your iDateLauncher.exe file before starting the server.'
        );
        addLog('Start blocked: iDateLauncher.exe is not set.');
        return;
      }

      // Optional: enforce it really points to iDateLauncher.exe
      if (!launcherPath.toLowerCase().endsWith('idatelauncher.exe')) {
        alert(
          'Invalid launcher selected.\n\n' +
          'Please make sure you selected iDateLauncher.exe.'
        );
        addLog('Start blocked: invalid launcher path: ' + launcherPath);
        return;
      }

      currentState = 'starting';
      applyState();
      addLog('Emulator starting...');

      try {
        const result = await window.emu.startServer();
        console.log('[STATE] startServer result =', result);

        if (!result || result.ok === false) {
          const errMsg = result && result.error ? result.error : 'Unknown error';
          addLog(`Emulator failed to start: ${errMsg}`);
          currentState = 'start';
          applyState();
          return;
        }

        addLog('Emulator started.');

        // Fire-and-forget game launcher so it doesn't block the button state
        if (window.emuAPI && typeof window.emuAPI.launchGame === 'function') {
          window.emuAPI.launchGame()
            .then((launchResult) => {
              console.log('[LAUNCH] launchGame result =', launchResult);
              if (!launchResult?.ok) {
                addLog('Game launch failed: ' + (launchResult?.error || 'Unknown error'));
              } else {
                addLog('Game launcher started.');
              }
            })
            .catch((err) => {
              console.error('[LAUNCH] launchGame error:', err);
              addLog('Game launch failed (IPC error): ' + (err.message || err));
            });
        } else {
          addLog('Game launcher not configured (emuAPI.launchGame missing).');
        }

        // Now that the server is confirmed running, switch button to STOP
        currentState = 'stop';
        console.log('[STATE] Switched to stop state');
        applyState();

      } catch (err) {
        console.error('[STATE] Error while starting server:', err);
        addLog('Emulator failed to start (IPC error): ' + (err.message || err));
        currentState = 'start';
        applyState();
      }

    // STOP SERVER
    } else if (currentState === 'stop') {
      addLog('Emulator stopping...');
      try {
        const result = await window.emu.stopServer();
        console.log('[STATE] stopServer result =', result);

        if (!result || result.ok === false) {
          const errMsg = result && result.error ? result.error : 'Unknown error';
          addLog(`Emulator failed to stop: ${errMsg}`);
        } else {
          addLog('Emulator stopped.');
        }
      } catch (err) {
        console.error('[STATE] Error while stopping server:', err);
        addLog('Emulator failed to stop (IPC error): ' + (err.message || err));
      }

      currentState = 'start';
      console.log('[STATE] Switched back to start state');
      applyState();
    }
  });
}

if (saveLogBtn) {
  saveLogBtn.addEventListener('click', () => {
    if (logBuffer.length === 0) {
      addLog('No log to save.');
      return;
    }

    const allText = logBuffer.join('\n');
    console.log('LOG CONTENT TO SAVE:\n' + allText);
    addLog('Save requested (file saving not implemented yet).');
  });
}

/* ------------------------------------------------------------------ */
/*  Push settings to backend                                           */
/* ------------------------------------------------------------------ */
function pushSettings() {
  if (!window.emu || !window.emu.sendSettings) return;

  const settings = {
    characterName:   charNameInput?.value || 'IdolPartyPlayer',
    gender:          Number(genderSelect?.value) || 2,
    honeyName:       honeyNameInput?.value || '',
    eventId:         Number(eventSelect?.value) || 0,
    launcherPath:    launcherInput?.value || '',

    hairId:          hairSelect?.value      ? Number(hairSelect.value)      : null,
    faceId:          faceSelect?.value      ? Number(faceSelect.value)      : null,
    jacketId:        jacketSelect?.value    ? Number(jacketSelect.value)    : null,
    glovesId:        glovesSelect?.value    ? Number(glovesSelect.value)    : null,
    pantsId:         pantsSelect?.value     ? Number(pantsSelect.value)     : null,
    shoesId:         shoesSelect?.value     ? Number(shoesSelect.value)     : null,
    braceletId:      braceletSelect?.value  ? Number(braceletSelect.value)  : null,
    bagId:           bagSelect?.value       ? Number(bagSelect.value)       : null,
    glassesId:       glassesSelect?.value   ? Number(glassesSelect.value)   : null,
    earringId:       earringSelect?.value   ? Number(earringSelect.value)   : null,
    titleId:         titleSelect?.value     ? Number(titleSelect.value)     : null,
    petId:           petSelect?.value       ? Number(petSelect.value)       : null,
    nicknameColorId: nicknameColorSelect?.value ? Number(nicknameColorSelect.value) : null,
    chatColorId:     chatColorSelect?.value     ? Number(chatColorSelect.value)     : null,
    setItemId:       setItemSelect?.value   ? Number(setItemSelect.value)   : null,
  };

  window.emu.sendSettings(settings);
}

/* ------------------------------------------------------------------ */
/*  Inputs listeners                                                   */
/* ------------------------------------------------------------------ */
if (charNameInput)  charNameInput.addEventListener('input',  pushSettings);

if (genderSelect) {
  genderSelect.addEventListener('change', () => {
    applyAvatarSelectionsFromSettings();
    pushSettings();
  });
}

if (honeyNameInput) honeyNameInput.addEventListener('input', pushSettings);

if (eventSelect)         eventSelect.addEventListener('change',   pushSettings);
if (hairSelect)          hairSelect.addEventListener('change',    pushSettings);
if (faceSelect)          faceSelect.addEventListener('change',    pushSettings);
if (jacketSelect)        jacketSelect.addEventListener('change',  pushSettings);
if (glovesSelect)        glovesSelect.addEventListener('change',  pushSettings);
if (pantsSelect)         pantsSelect.addEventListener('change',   pushSettings);
if (shoesSelect)         shoesSelect.addEventListener('change',   pushSettings);
if (braceletSelect)      braceletSelect.addEventListener('change',pushSettings);
if (bagSelect)           bagSelect.addEventListener('change',     pushSettings);
if (glassesSelect)       glassesSelect.addEventListener('change', pushSettings);
if (earringSelect)       earringSelect.addEventListener('change', pushSettings);
if (titleSelect)         titleSelect.addEventListener('change',   pushSettings);
if (petSelect)           petSelect.addEventListener('change',     pushSettings);
if (nicknameColorSelect) nicknameColorSelect.addEventListener('change', pushSettings);
if (chatColorSelect)     chatColorSelect.addEventListener('change',     pushSettings);
if (setItemSelect)       setItemSelect.addEventListener('change', pushSettings);
if (launcherInput)       launcherInput.addEventListener('input',  pushSettings);

if (resetAvatarBtn) {
  resetAvatarBtn.addEventListener('click', () => {
    const confirmed = confirm('Reset all avatar settings?');
    if (!confirmed) return;
    resetAvatarSettings();
  });
}

applyState();
