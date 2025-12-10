// Add an initial log to confirm the script has started execution
console.log("Renderer.js script started.");

const tabs = document.querySelectorAll('.tab-btn');
const views = document.querySelectorAll('.view');

const startBtn = document.getElementById('start-btn');
const saveLogBtn = document.getElementById('save-log-btn');
const exitBtn = document.getElementById('exit-btn'); 

const charNameInput = document.getElementById('char-name');
const genderSelect   = document.getElementById('gender');
const honeyNameInput = document.getElementById('honey-name');
const eventSelect    = document.getElementById('event-id');

const launcherPathInput = document.getElementById('launcher-path');
const browsePathBtn = document.getElementById('browse-path-btn'); 

// Log output is now in a separate tab/view
const logOutputCombined = document.getElementById('log-output-combined');
const actionStatusText = document.getElementById('action-status-text');
const progressBarFill = document.getElementById('progress-fill');

// --- News Data References ---
const newsListContainer = document.getElementById('news-list-container');
const eventsListContainer = document.getElementById('events-list-container');

// --- Carousel Variables and Logic ---
const carouselSlidesContainer = document.getElementById('carousel-slides');
const carouselDotsContainer = document.getElementById('carousel-dots');
const carouselNavPrev = document.querySelector('.carousel-nav.prev');
const carouselNavNext = document.querySelector('.carousel-nav.next');

// Updated to use local asset paths
const imageUrls = [
    '../renderer/assets/Discord_Banner1.png', 
    '../renderer/assets/Discord_Banner3.png',
    '../renderer/assets/Discord_Banner4.png',
    '../renderer/assets/Discord_Banner5.png',
];
let currentSlide = 0;
let slideInterval;


// --- Utility Functions ---

function appendLog(line) {
    if (!logOutputCombined) return;
    const logEntry = document.createElement('div');
    logEntry.textContent = line;
    logOutputCombined.appendChild(logEntry);
    logOutputCombined.scrollTop = logOutputCombined.scrollHeight;
}

function selectTab(viewId) {
    tabs.forEach(t => t.classList.remove('active'));
    views.forEach(v => v.classList.remove('active'));
    
    const newActiveTab = document.querySelector(`.tab-btn[data-view="${viewId}"]`);
    const newActiveView = document.getElementById(viewId);
    
    if (newActiveTab) newActiveTab.classList.add('active');
    if (newActiveView) newActiveView.classList.add('active');
    
    if (viewId === 'log-view' && logOutputCombined) {
        logOutputCombined.scrollTop = logOutputCombined.scrollHeight;
    }
}

function updateStatus(text, progressPercent) {
    if (actionStatusText) actionStatusText.textContent = `SYSTEM STATUS: ${text}`;
    if (progressBarFill) progressBarFill.style.width = `${progressPercent}%`;
}


// --- Carousel Functions ---

function buildCarousel() {
    carouselSlidesContainer.innerHTML = '';
    carouselDotsContainer.innerHTML = '';

    imageUrls.forEach((url, index) => {
        const slide = document.createElement('div');
        slide.className = 'carousel-slide';
        slide.style.backgroundImage = `url('${url}')`; 
        slide.dataset.index = index;
        carouselSlidesContainer.appendChild(slide);

        const dot = document.createElement('div');
        dot.className = 'carousel-dot';
        dot.dataset.index = index;
        dot.addEventListener('click', () => showSlide(index));
        carouselDotsContainer.appendChild(dot);
    });
    
    showSlide(currentSlide);
    startAutoSlide();
}

function showSlide(index) {
    if (index >= imageUrls.length) index = 0;
    if (index < 0) index = imageUrls.length - 1;
    currentSlide = index;
    
    const offset = -currentSlide * 100;
    carouselSlidesContainer.style.transform = `translateX(${offset}%)`;
    
    document.querySelectorAll('.carousel-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === currentSlide);
    });
}

function nextSlide() { showSlide(currentSlide + 1); }
function prevSlide() { showSlide(currentSlide - 1); }

function startAutoSlide() {
    clearInterval(slideInterval);
    slideInterval = setInterval(nextSlide, 5000);
}


// --- IPC and Settings ---

let currentState = 'START'; 

function updateStartButtonState(state) {
    currentState = state;
    startBtn.classList.remove('state-start', 'state-starting', 'state-stop');
    
    if (state === 'START') {
        startBtn.classList.add('state-start');
        startBtn.textContent = 'IDATE GAME START';
        startBtn.disabled = false;
        if (exitBtn) exitBtn.disabled = false;
    } else if (state === 'STARTING') {
        startBtn.classList.add('state-starting');
        startBtn.textContent = 'LAUNCHING...';
        startBtn.disabled = true;
        if (exitBtn) exitBtn.disabled = true;
    } else if (state === 'STOP') {
        startBtn.classList.add('state-stop');
        startBtn.textContent = 'STOP SERVER';
        startBtn.disabled = false;
        if (exitBtn) exitBtn.disabled = false;
    }
}

function pushSettings() {
    if (!window.emu || !window.emu.sendSettings) return;
    const settings = {
        launcherPath: launcherPathInput.value || '',
        characterName: charNameInput.value || '',
        gender: Number(genderSelect.value) || 2,
        honeyName: honeyNameInput.value || '',
        eventId: Number(eventSelect.value) || 0,
    };
    window.emu.sendSettings(settings);
}


// --- DATA LOADING (Updated) ---

async function loadNewsContent() {
    appendLog('[INFO] Fetching news from data/news.json...');
    
    try {
        const response = await fetch('../data/news.json');
        
        if (!response.ok) {
            throw new Error(`HTTP Error status: ${response.status}`);
        }

        const data = await response.json();
        
        // Helper to render cards
        const renderCards = (container, items) => {
            container.innerHTML = '';
            if (!items || items.length === 0) {
                 container.innerHTML = '<p style="color: #64748b; padding:10px;">No entries available.</p>';
                 return;
            }
            items.forEach(item => {
                const card = document.createElement('a');
                card.className = 'news-card';
                // card.href = item.link || '#';
                // card.target = "_blank";
                
                card.innerHTML = `
                    <div class="news-card-title">${item.title}</div>
                    <div class="news-card-desc">${item.desc}</div>
                    <div class="news-card-date">${item.date}</div>
                `;
                container.appendChild(card);
            });
        };

        renderCards(newsListContainer, data.updates);
        renderCards(eventsListContainer, data.events);
        appendLog('[SUCCESS] News and events content loaded.');

    } catch (err) {
        console.error("Failed to load news:", err);
        appendLog(`[ERROR] Failed to load news: ${err.message}. Using fallback display.`);
        newsListContainer.innerHTML = '<p style="color: #ef4444;">Failed to load server news.</p>';
        eventsListContainer.innerHTML = '<p style="color: #ef4444;">Failed to load events.</p>';
    }
}


// --- Event Handlers ---

function initEventHandlers() {
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const viewId = tab.getAttribute('data-view');
            selectTab(viewId);
        });
    });

    if (startBtn) {
        startBtn.addEventListener('click', async () => {
            if (currentState === 'START') {
                // UX Change: Immediately focus on logs
                selectTab('log-view'); 
                
                updateStatus('STARTING...', 10);
                updateStartButtonState('STARTING');
                appendLog('[INFO] Launch sequence initiated...');
                
                if (window.emu && window.emu.startServer) {
                    const result = await window.emu.startServer();
                    if (result.ok) {
                         appendLog('[SUCCESS] Server running and game launched.');
                         updateStartButtonState('STOP'); 
                    } else if (result.alreadyRunning) {
                         appendLog('[WARNING] Server already running, launching client.');
                         updateStartButtonState('STOP');
                    } else {
                         appendLog(`[ERROR] Launch failed: ${result.error}`);
                         updateStartButtonState('START');
                    }
                } else {
                    appendLog('[ERROR] IPC startServer function not available.');
                    setTimeout(() => {
                        updateStatus('SERVER ONLINE. CLIENT RUNNING.', 100);
                        appendLog('[SUCCESS] Mock launch complete.');
                        updateStartButtonState('STOP');
                    }, 2000);
                }
                
            } else if (currentState === 'STOP') {
                 // ... stop logic remains the same ...
                 updateStatus('STOPPING SERVER...', 0);
                 appendLog('[INFO] Server stop initiated...');
                 if (window.emu && window.emu.stopServer) {
                    const result = await window.emu.stopServer();
                    if (result.ok) {
                         appendLog('[SUCCESS] Server successfully stopped.');
                         updateStartButtonState('START');
                         updateStatus('IDLE', 0);
                    } else {
                         // handle other states...
                         appendLog(`[ERROR] Server stop failed: ${result.error}`);
                    }
                } else {
                    appendLog('[ERROR] IPC stopServer function not available.');
                    updateStartButtonState('START');
                    updateStatus('IDLE', 0);
                }
            }
        });
    }

    if (exitBtn) {
        exitBtn.addEventListener('click', () => {
             if (window.emu && window.emu.exitLauncher) window.emu.exitLauncher();
        });
    }

    if (saveLogBtn) {
        saveLogBtn.addEventListener('click', async () => {
            if (!window.emu || !window.emu.saveLog || !logOutputCombined) return;
            const logContent = logOutputCombined.innerText;
            const result = await window.emu.saveLog(logContent);
            if (result.ok) appendLog(`[SUCCESS] Log saved to: ${result.path}`);
        });
    }

    if (browsePathBtn) {
        browsePathBtn.addEventListener('click', async () => {
            if (window.emu && window.emu.openFileDialog) {
                const result = await window.emu.openFileDialog();
                if (result.path) {
                    launcherPathInput.value = result.path;
                    pushSettings(); 
                }
            }
        });
    }

    // Input listeners
    if (launcherPathInput) launcherPathInput.addEventListener('input', pushSettings);
    if (charNameInput) charNameInput.addEventListener('input', pushSettings);
    if (genderSelect) genderSelect.addEventListener('change', pushSettings);
    if (honeyNameInput) honeyNameInput.addEventListener('input', pushSettings);
    if (eventSelect) eventSelect.addEventListener('change', pushSettings);
    
    // Carousel
    if (carouselNavPrev) carouselNavPrev.addEventListener('click', prevSlide);
    if (carouselNavNext) carouselNavNext.addEventListener('click', nextSlide);
    if (carouselSlidesContainer) carouselSlidesContainer.addEventListener('mouseenter', () => clearInterval(slideInterval));
    if (carouselSlidesContainer) carouselSlidesContainer.addEventListener('mouseleave', startAutoSlide);

    // Initial load
    loadNewsContent();
}


// --- IPC Listener Setup ---

function initIPCListeners() {
    if (window.emu && window.emu.onInitSettings) {
        window.emu.onInitSettings((settings) => {
            if (launcherPathInput) launcherPathInput.value = settings.launcherPath || '';
            if (charNameInput) charNameInput.value = settings.characterName || '';
            if (genderSelect) genderSelect.value = String(settings.gender) || '2';
            if (honeyNameInput) honeyNameInput.value = settings.honeyName || '';
            if (eventSelect) eventSelect.value = String(settings.eventId) || '5';
            appendLog('[INFO] Settings loaded from file.');
        });
    }
    
    if (window.emu && window.emu.onLogLine) {
        window.emu.onLogLine((line) => {
            const time = new Date().toLocaleTimeString();
            appendLog(`[${time}] ${line}`);
        });
    }
    
    if (window.emu && window.emu.onStatusUpdate) {
        window.emu.onStatusUpdate((data) => {
            updateStatus(data.text, data.progress);
        });
    }
}


// --- Main Execution ---

document.addEventListener('DOMContentLoaded', () => {
    initEventHandlers();
    initIPCListeners();
    buildCarousel();
    updateStartButtonState('START');
    updateStatus('IDLE', 0); 
    selectTab('news-view');
});