const csInterface = new CSInterface();
let renderQueue = JSON.parse(localStorage.getItem('renderQueue')) || [];
let renderHistory = JSON.parse(localStorage.getItem('renderHistory')) || [];
let customOutputFolder = localStorage.getItem('customOutputFolder') || ""; 
let autoSubFolder = localStorage.getItem('autoSubFolder') || "";
let autoOpenPref = localStorage.getItem('autoOpenPref') !== 'false';

let profiles = JSON.parse(localStorage.getItem('profiles')) || {};
let dragSrcEl = null;

// ==========================================
// UPDATE ALERT SYSTEM
// ==========================================
const CURRENT_VERSION = 6.0;
// নিচে আপনার গিটহাবের র-টেক্সট ফাইলের লিংক দিন যেখানে লেটেস্ট ভার্সন লেখা থাকবে (যেমন: 7.0)
const UPDATE_URL = "https://raw.githubusercontent.com/YOUR_GITHUB_USERNAME/YOUR_REPO/main/version.txt"; 
// নিচে আপনার এক্সটেনশন ডাউনলোডের পেজ লিংক দিন
const DOWNLOAD_URL = "https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO/releases"; 

function checkForUpdates() {
    fetch(UPDATE_URL)
        .then(response => response.text())
        .then(data => {
            const latestVersion = parseFloat(data.trim());
            if (latestVersion > CURRENT_VERSION) {
                document.getElementById('newVersionNumber').innerText = latestVersion;
                document.getElementById('updateBanner').classList.remove('hidden');
            }
        })
        .catch(err => console.log("Update check failed or offline"));
}
checkForUpdates();

document.getElementById('downloadUpdateBtn').addEventListener('click', () => {
    window.cep.util.openURLInDefaultBrowser(DOWNLOAD_URL);
});

// App Logic Elements
const welcomeScreen = document.getElementById('welcomeScreen');
const closeWelcomeBtn = document.getElementById('closeWelcomeBtn');
const mainAppContainer = document.getElementById('mainAppContainer');

document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        e.target.classList.add('active');
        document.getElementById(e.target.getAttribute('data-target')).classList.add('active');
    });
});

closeWelcomeBtn.addEventListener('click', () => {
    welcomeScreen.classList.add('fade-out');
    mainAppContainer.classList.remove('hide-until-load');
});

const folderBtn = document.getElementById('folderBtn');
const openDirBtn = document.getElementById('openDirBtn');
const subFolderInput = document.getElementById('subFolderInput');
const platformSelect = document.getElementById('platformSelect');
const outPathDisplay = document.getElementById('outPathDisplay');
const autoOpenCheck = document.getElementById('autoOpenCheck');
const autoShutdownCheck = document.getElementById('autoShutdownCheck');

const presetSelect = document.getElementById('presetSelect');
const rangeSelect = document.getElementById('rangeSelect');
const namingSelect = document.getElementById('namingSelect');
const queueList = document.getElementById('queueList');
const historyList = document.getElementById('historyList');
const renderBtn = document.getElementById('renderBtn');
const statusBox = document.getElementById('statusBox');
const statusMsg = document.getElementById('statusMsg');

const profileSelect = document.getElementById('profileSelect');
const compressCheck = document.getElementById('compressCheck');

const tgTokenInput = document.getElementById('tgTokenInput');
const tgChatIdInput = document.getElementById('tgChatIdInput');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');

subFolderInput.value = autoSubFolder;
autoOpenCheck.checked = autoOpenPref;
tgTokenInput.value = localStorage.getItem('tgToken') || "";
tgChatIdInput.value = localStorage.getItem('tgChatId') || "";
updateQueueUI(); updateFolderUI(); updateHistoryUI();
loadProfiles(); 

saveSettingsBtn.addEventListener('click', () => {
    localStorage.setItem('tgToken', tgTokenInput.value);
    localStorage.setItem('tgChatId', tgChatIdInput.value);
    showStatus("Settings Saved!", "success");
});

folderBtn.addEventListener('click', () => {
    var result = window.cep.fs.showOpenDialog(false, true, "Select Base Output Folder", customOutputFolder || "");
    if (result.err === 0 && result.data.length > 0) {
        customOutputFolder = result.data[0];
        localStorage.setItem('customOutputFolder', customOutputFolder);
        updateFolderUI(); showStatus("Folder selected.", "success");
    }
});

openDirBtn.addEventListener('click', () => {
    let target = customOutputFolder || "";
    let safeSub = subFolderInput.value.replace(/\\/g, '/');
    let plat = platformSelect.value;
    if(plat) safeSub = safeSub ? safeSub + "/" + plat : plat;
    csInterface.evalScript(`$._ext_PPRO.openFolderInExplorer("${target.replace(/\\/g, '/')}", "${safeSub}")`);
});

subFolderInput.addEventListener('input', (e) => localStorage.setItem('autoSubFolder', e.target.value));
autoOpenCheck.addEventListener('change', (e) => localStorage.setItem('autoOpenPref', e.target.checked));

function updateFolderUI() { outPathDisplay.innerText = customOutputFolder ? customOutputFolder : "Project Folder (Default)"; }

function getSmartName(baseName) {
    const rule = namingSelect.value;
    if (rule === 'none') return baseName;
    const now = new Date();
    if (rule === 'date') return `${baseName}_${now.toISOString().split('T')[0]}`;
    if (rule === 'time') return `${baseName}_${("0" + now.getHours()).slice(-2)}-${("0" + now.getMinutes()).slice(-2)}`;
    if (rule === 'version') return `${baseName}_v${Math.floor(Math.random() * 900) + 100}`;
    return baseName;
}

document.getElementById('addBtn').addEventListener('click', () => {
    csInterface.evalScript('$._ext_PPRO.getActiveSequenceName()', (seqName) => {
        if (!seqName || seqName === "No Active Sequence" || seqName === "EvalScript error.") return showStatus("No active sequence!", "error");
        
        let rule = document.getElementById('namingSelect').value;
        let finalName = seqName;
        const now = new Date();
        if (rule === 'date') finalName = `${seqName}_${now.toISOString().split('T')[0]}`;
        if (rule === 'version') finalName = `${seqName}_v${Math.floor(Math.random() * 900) + 100}`;

        renderQueue.push({ 
            name: finalName, 
            preset: document.getElementById('presetSelect').value, 
            range: document.getElementById('rangeSelect').value, 
            status: 'Pending' 
        });
        saveQueue(); updateQueueUI();
    });
});

document.getElementById('addAllBtn').addEventListener('click', () => {
    csInterface.evalScript('$._ext_PPRO.getActiveSequenceName()', (seqName) => {
        if (!seqName || seqName === "No Active Sequence" || seqName === "EvalScript error.") return showStatus("No active sequence!", "error");
        const smartName = getSmartName(seqName);
        for(let i = 0; i < presetSelect.options.length; i++) {
            renderQueue.push({ name: smartName, preset: presetSelect.options[i].value, range: rangeSelect.value, status: 'Pending', size: '0 MB' });
        }
        saveQueue(); updateQueueUI(); showStatus("All formats added!", "success");
    });
});

function sendTelegram(msg) {
    let token = localStorage.getItem('tgToken');
    let chatId = localStorage.getItem('tgChatId');
    if(!token || !chatId) return;
    fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({chat_id: chatId, text: msg})
    }).catch(e => console.log("Telegram Error: ", e));
}

function handleDragStart(e) {
    this.classList.add('dragging');
    dragSrcEl = this;
    e.dataTransfer.effectAllowed = 'move';
}
function handleDragOver(e) {
    e.preventDefault();
    return false;
}
function handleDrop(e) {
    e.stopPropagation();
    if (dragSrcEl !== this) {
        const allItems = [...queueList.querySelectorAll('.queue-item')];
        const fromIndex = allItems.indexOf(dragSrcEl);
        const toIndex = allItems.indexOf(this);
        
        const movedItem = renderQueue.splice(fromIndex, 1)[0];
        renderQueue.splice(toIndex, 0, movedItem);
        
        saveQueue();
        updateQueueUI();
    }
    return false;
}
function handleDragEnd() {
    this.classList.remove('dragging');
}

function loadProfiles() {
    if(!profileSelect) return;
    profileSelect.innerHTML = '<option value="default">Default Profile</option>';
    for (let name in profiles) {
        let opt = document.createElement('option');
        opt.value = name; opt.innerText = name;
        profileSelect.appendChild(opt);
    }
}

if(document.getElementById('saveProfileBtn')) {
    document.getElementById('saveProfileBtn').addEventListener('click', () => {
        const name = prompt("Enter Profile Name:");
        if (name) {
            profiles[name] = {
                base: localStorage.getItem('customOutputFolder') || "",
                sub: document.getElementById('subFolderInput').value,
                platform: document.getElementById('platformSelect').value,
                preset: document.getElementById('presetSelect').value
            };
            localStorage.setItem('profiles', JSON.stringify(profiles));
            loadProfiles();
            showStatus("Profile Saved!", "success");
        }
    });
}

if(profileSelect) {
    profileSelect.addEventListener('change', (e) => {
        const p = profiles[e.target.value];
        if (p) {
            customOutputFolder = p.base;
            localStorage.setItem('customOutputFolder', p.base);
            updateFolderUI();
            document.getElementById('subFolderInput').value = p.sub;
            document.getElementById('platformSelect').value = p.platform;
            document.getElementById('presetSelect').value = p.preset;
            showStatus("Profile Loaded!", "success");
        }
    });
}

function compressVideo(inputPath) {
    return new Promise(resolve => {
        const outputPath = inputPath.replace(".mp4", "_compressed.mp4");
        const cmd = `ffmpeg -i "${inputPath}" -vcodec libx264 -crf 23 -y "${outputPath}"`;
        window.cep.process.createProcess("C:\\Windows\\System32\\cmd.exe", "/c", cmd);
        
        setTimeout(resolve, 3000); 
    });
}

renderBtn.addEventListener('click', () => {
    if (renderQueue.length === 0) return showStatus("Queue is empty!", "error");
    showStatus("🚀 Rendering...", "info");
    renderBtn.disabled = true; renderBtn.innerText = "⚙️ Processing...";
    document.querySelectorAll('.remove-btn').forEach(btn => btn.style.display = 'none');
    
    const extPath = csInterface.getSystemPath(SystemPath.EXTENSION).replace(/\\/g, '/');
    let safeBaseFolder = customOutputFolder.replace(/\\/g, '/'); 
    let safeSubFolder = subFolderInput.value.replace(/\\/g, '/');
    let platformFolder = platformSelect.value;
    
    let autoCompress = compressCheck ? compressCheck.checked : false;

    let completed = 0;
    let sessionTotalSize = 0;
    let sessionStartTime = new Date();

    function processNext() {
        if (completed >= renderQueue.length) {
            csInterface.evalScript("app.beep()");
            let sessionEnd = new Date();
            let totalMins = Math.round((sessionEnd - sessionStartTime)/60000);
            
            showStatus(`✅ Completed! Size: ${sessionTotalSize.toFixed(2)} MB`, "success");
            sendTelegram(`✅ *Render Queue Pro* \nSuccessfully rendered ${renderQueue.length} videos.\nTotal Size: ${sessionTotalSize.toFixed(2)} MB\nTime Taken: ~${totalMins} mins.`);
            
            if (autoOpenCheck.checked) csInterface.evalScript(`$._ext_PPRO.openFolderInExplorer("${safeBaseFolder}", "${safeSubFolder}", "${platformFolder}")`);
            if (autoShutdownCheck.checked) {
                window.cep.process.createProcess("C:\\Windows\\System32\\cmd.exe", "/c", "shutdown /s /t 60");
                showStatus("⚠️ Shutting down in 60s! Cancel in CMD.", "warning");
            }
            setTimeout(() => { renderQueue = []; saveQueue(); updateQueueUI(); renderBtn.disabled = false; renderBtn.innerText = "🚀 Start Rendering"; }, 4000);
            return;
        }

        let job = renderQueue[completed];
        job.status = "Rendering..."; updateQueueUI(completed);
        let jobStartTime = new Date();

        const progressFill = queueList.querySelectorAll('.progress-fill')[completed];
        if(progressFill) progressFill.style.width = "50%";

        const script = `$._ext_PPRO.renderDirect("${job.name.replace(/"/g, '\\"')}", "${job.preset}", "${extPath}", "${safeBaseFolder}", "${safeSubFolder}", "${job.range}", "${platformFolder}")`;
        
        csInterface.evalScript(script, (result) => {
            if (result && result.indexOf("Error") !== -1) {
                job.status = "Failed"; updateQueueUI(completed); showStatus(result, "error");
                renderBtn.disabled = false; renderBtn.innerText = "🚀 Start Rendering";
                document.querySelectorAll('.remove-btn').forEach(b => b.style.display = 'block'); return;
            }
            
            let resParts = result.split('|');
            let sizeStr = resParts[1] ? resParts[1] + " MB" : "Unknown";
            let filePath = resParts[2] ? resParts[2] : ""; 
            if(resParts[1]) sessionTotalSize += parseFloat(resParts[1]);

            let jobEndTime = new Date();
            let duration = Math.round((jobEndTime - jobStartTime)/1000); 

            const finalizeJob = (statusText) => {
                job.status = statusText; 
                job.size = sizeStr;
                updateQueueUI(completed); 
                
                if(progressFill) progressFill.style.width = "100%";
                
                renderHistory.unshift({
                    name: job.name, preset: job.preset, size: sizeStr, time: duration + " sec", date: new Date().toLocaleString()
                });
                if(renderHistory.length > 30) renderHistory.pop(); 
                localStorage.setItem('renderHistory', JSON.stringify(renderHistory));
                updateHistoryUI();

                completed++; processNext();
            };

            if (autoCompress && filePath) {
                job.status = "Compressing...";
                updateQueueUI(completed);
                if(progressFill) {
                    progressFill.style.background = "#d7ba7d";
                    progressFill.style.width = "75%";
                }
                compressVideo(filePath).then(() => {
                    finalizeJob("Done (Compressed)");
                });
            } else {
                finalizeJob("Done");
            }
        });
    }
    processNext();
});

document.getElementById('clearBtn').addEventListener('click', () => { renderQueue = []; saveQueue(); updateQueueUI(); });
document.getElementById('clearHistoryBtn').addEventListener('click', () => { renderHistory = []; localStorage.removeItem('renderHistory'); updateHistoryUI(); });

function updateQueueUI(activeIndex = -1) {
    queueList.innerHTML = '';
    renderQueue.forEach((job, index) => {
        const li = document.createElement('li');
        li.className = `queue-item ${job.status === 'Rendering...' || job.status === 'Compressing...' ? 'rendering' : job.status.includes('Done') ? 'done' : ''}`;
        
        li.draggable = true;
        li.addEventListener('dragstart', handleDragStart);
        li.addEventListener('dragover', handleDragOver);
        li.addEventListener('drop', handleDrop);
        li.addEventListener('dragend', handleDragEnd);

        let statusColor = job.status.includes('Done') ? '#4caf50' : job.status === 'Rendering...' || job.status === 'Compressing...' ? '#d7ba7d' : '#888';
        let sizeHtml = job.status.includes('Done') ? `<br><span style="color:#4caf50; font-size:9px;">Size: ${job.size}</span>` : '';
        let presetDisplay = job.preset === 'Match_Source' ? 'Match Sequence Settings' : job.preset;
        
        li.innerHTML = `
            <div class="item-info">
                <span class="item-name">${job.name} <span style="color:#007acc; font-size:9px;">${job.range === "1" ? "[In/Out]" : "[Full]"}</span></span>
                <span class="item-status">Preset: ${presetDisplay} <span style="color:${statusColor}; float:right;">${job.status || 'Pending'}</span>${sizeHtml}</span>
                <div class="progress-container"><div class="progress-fill"></div></div>
            </div>
            ${activeIndex === -1 ? `<button class="remove-btn" onclick="removeItem(${index})">×</button>` : ''}
        `;
        queueList.appendChild(li);
    });
}

function updateHistoryUI() {
    historyList.innerHTML = '';
    renderHistory.forEach(item => {
        const li = document.createElement('li');
        li.className = 'history-item';
        let presetDisplay = item.preset === 'Match_Source' ? 'Match Sequence Settings' : item.preset;
        li.innerHTML = `
            <div class="item-name" style="color: #fff;">${item.name} <span style="color: #888; font-weight:normal;">(${presetDisplay})</span></div>
            <div class="history-meta">
                <span>⏱️ ${item.time}</span>
                <span>💾 ${item.size}</span>
                <span>📅 ${item.date}</span>
            </div>
        `;
        historyList.appendChild(li);
    });
}

window.removeItem = function(index) { renderQueue.splice(index, 1); saveQueue(); updateQueueUI(); }
function saveQueue() { localStorage.setItem('renderQueue', JSON.stringify(renderQueue)); }
function showStatus(msg, type = "info") {
    statusBox.className = `status-box ${type}`; statusMsg.innerText = msg;
    statusBox.classList.remove('hidden');
    if (type !== "error" && type !== "warning") setTimeout(() => { if(statusMsg.innerText === msg) statusBox.classList.add('hidden'); }, 4000);
}