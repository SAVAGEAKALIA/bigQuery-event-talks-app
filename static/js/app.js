// State Management
let allReleases = [];
let activeFilter = 'all';
let searchQuery = '';
let currentTweetData = null;

// Progress Ring Configuration
const CIRCUMFERENCE = 2 * Math.PI * 9; // Radius is 9, Circumference is ~56.54

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const searchInput = document.getElementById('search-input');
const typeFilters = document.getElementById('type-filters');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const retryBtn = document.getElementById('retry-btn');
const emptyState = document.getElementById('empty-state');
const releasesTimeline = document.getElementById('releases-timeline');
const statusTag = document.getElementById('status-tag');
const statusText = document.getElementById('status-text');
const footerTimestamp = document.getElementById('footer-timestamp');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const closeModal = document.getElementById('close-modal');
const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
const publishTweetBtn = document.getElementById('publish-tweet-btn');
const tweetTextarea = document.getElementById('tweet-textarea');
const modalUpdatePreview = document.getElementById('modal-update-preview');
const charCountSpan = document.getElementById('char-count');
const progressCircle = document.querySelector('.progress-ring__circle');
const tweetWarning = document.getElementById('tweet-warning');

// Initialize Progress Ring
if (progressCircle) {
    progressCircle.style.strokeDasharray = `${CIRCUMFERENCE} ${CIRCUMFERENCE}`;
    progressCircle.style.strokeDashoffset = CIRCUMFERENCE;
}

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases(false);
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    refreshBtn.addEventListener('click', () => fetchReleases(true));
    retryBtn.addEventListener('click', () => fetchReleases(true));
    
    // Live Search with simple Debounce
    let searchDebounceTimeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchDebounceTimeout);
        searchDebounceTimeout = setTimeout(() => {
            searchQuery = e.target.value.toLowerCase().trim();
            renderReleases();
        }, 200);
    });

    // Category Filters
    typeFilters.addEventListener('click', (e) => {
        const targetBtn = e.target.closest('.btn-filter');
        if (!targetBtn) return;

        // Toggle Active Class
        document.querySelectorAll('.btn-filter').forEach(btn => btn.classList.remove('active'));
        targetBtn.classList.add('active');

        activeFilter = targetBtn.getAttribute('data-type');
        renderReleases();
    });

    // Modal Events
    closeModal.addEventListener('click', hideTweetModal);
    cancelTweetBtn.addEventListener('click', hideTweetModal);
    
    // Click outside modal content to close
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            hideTweetModal();
        }
    });

    // Textarea character count
    tweetTextarea.addEventListener('input', updateCharCounter);

    // Send tweet
    publishTweetBtn.addEventListener('click', sendTweetToTwitter);
}

// Fetch Release Notes
async function fetchReleases(force = false) {
    showLoading();
    updateStatus('loading', 'Fetching...');
    
    try {
        const url = `/api/releases${force ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.status === 'fetch_error' || result.status === 'parse_error') {
            throw new Error(result.error || 'Failed to fetch release notes.');
        }

        allReleases = result.data;
        
        // Update Timestamps and status UI
        const dateObj = new Date(result.last_fetched * 1000);
        const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const dateStr = dateObj.toLocaleDateString();
        
        footerTimestamp.textContent = `Last synchronized: ${dateStr} ${timeStr}`;
        
        if (result.status === 'cache_fallback') {
            updateStatus('error', 'Using Cache (Fetch Failed)');
            console.warn(result.error);
        } else {
            updateStatus('success', 'Synchronized');
        }

        renderReleases();
    } catch (err) {
        console.error(err);
        showError(err.message);
        updateStatus('error', 'Sync Failed');
    }
}

// UI State Switchers
function showLoading() {
    loadingState.classList.remove('hidden');
    errorState.classList.add('hidden');
    emptyState.classList.add('hidden');
    releasesTimeline.classList.add('hidden');
    document.querySelector('.app-header').classList.add('refreshing');
    refreshBtn.disabled = true;
}

function showError(msg) {
    loadingState.classList.add('hidden');
    errorState.classList.remove('hidden');
    emptyState.classList.add('hidden');
    releasesTimeline.classList.add('hidden');
    errorMessage.textContent = msg;
    document.querySelector('.app-header').classList.remove('refreshing');
    refreshBtn.disabled = false;
}

function updateStatus(state, text) {
    statusTag.className = `status-indicator ${state}`;
    statusText.textContent = text;
}

// Helper to calculate relative dates
function getRelativeTime(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    
    // Clear time portion to compare pure calendar days
    const dateZero = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const nowZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    const diffTime = nowZero - dateZero;
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) return 'Just now';
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return `${Math.floor(diffDays / 365)} years ago`;
}

// Render filtered release notes
function renderReleases() {
    loadingState.classList.add('hidden');
    document.querySelector('.app-header').classList.remove('refreshing');
    refreshBtn.disabled = false;

    // Filter releases
    const filteredGroups = [];

    allReleases.forEach(entry => {
        const filteredUpdates = entry.updates.filter(update => {
            // Check category type filter
            const matchesType = activeFilter === 'all' || update.type === activeFilter;
            
            // Check search text filter
            const matchesSearch = !searchQuery || 
                update.text.toLowerCase().includes(searchQuery) || 
                update.type.toLowerCase().includes(searchQuery) ||
                entry.date.toLowerCase().includes(searchQuery);

            return matchesType && matchesSearch;
        });

        if (filteredUpdates.length > 0) {
            filteredGroups.push({
                ...entry,
                updates: filteredUpdates
            });
        }
    });

    if (filteredGroups.length === 0) {
        emptyState.classList.remove('hidden');
        releasesTimeline.classList.add('hidden');
        return;
    }

    emptyState.classList.add('hidden');
    releasesTimeline.classList.remove('hidden');

    releasesTimeline.innerHTML = '';

    filteredGroups.forEach(group => {
        const dateGroup = document.createElement('div');
        dateGroup.className = 'timeline-date-group';

        const relativeStr = getRelativeTime(group.updated);

        // Date Column
        const dateCol = `
            <div class="date-marker">
                <h2>${group.date}</h2>
                <span class="relative-time">${relativeStr}</span>
            </div>
        `;

        // Updates List Column
        let updatesHtml = '<div class="date-updates-list">';
        group.updates.forEach((update, idx) => {
            const cardClass = `update-card glass-card ${update.type.toLowerCase()}-card`;
            const badgeClass = `tag-badge ${update.type.toLowerCase()}-tag`;
            
            updatesHtml += `
                <div class="${cardClass}">
                    <div class="update-header">
                        <span class="${badgeClass}">${update.type}</span>
                        <div class="card-actions-quick">
                            <a href="${group.link}" target="_blank" rel="noopener noreferrer" class="btn-action-icon" title="View Source Release Note">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                    <polyline points="15 3 21 3 21 9"></polyline>
                                    <line x1="10" y1="14" x2="21" y2="3"></line>
                                </svg>
                            </a>
                            <button class="btn-action-icon tweet-icon" title="Compose Tweet about this update" onclick="openTweetComposer('${group.date}', ${allReleases.indexOf(group)}, ${group.updates.indexOf(update)})">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                </svg>
                            </button>
                        </div>
                    </div>
                    <div class="update-body">
                        ${update.html}
                    </div>
                </div>
            `;
        });
        updatesHtml += '</div>';

        dateGroup.innerHTML = dateCol + updatesHtml;
        releasesTimeline.appendChild(dateGroup);
    });
}

// X/Twitter Length Calculator (URLs count as 23 characters)
function getTwitterLength(str) {
    const urlRegex = /https?:\/\/[^\s]+/g;
    const cleanStr = str.replace(urlRegex, "".padEnd(23, "x"));
    return cleanStr.length;
}

// Open Tweet Composer
window.openTweetComposer = function(dateStr, groupIndex, updateIndex) {
    const group = allReleases[groupIndex];
    if (!group) return;
    const update = group.updates[updateIndex];
    if (!update) return;

    currentTweetData = {
        date: dateStr,
        link: group.link,
        type: update.type,
        text: update.text
    };

    // Populate Selected Update Preview
    modalUpdatePreview.textContent = `[${update.type}] ${update.text}`;

    // Construct Smart Auto-Truncated default Tweet
    const hashtags = "\n#BigQuery #GCP";
    const linkText = `\n\nRead more: ${group.link}`;
    
    // Calculate weights
    const linkWeight = 23 + 12; // 23 for short url, 12 for "\n\nRead more: "
    const hashtagsWeight = hashtags.length;
    const prefix = `[${update.type}] BigQuery (${dateStr}): `;
    const prefixWeight = prefix.length;
    
    const availableSpace = 280 - (prefixWeight + linkWeight + hashtagsWeight);
    
    let bodyText = update.text;
    if (bodyText.length > availableSpace) {
        bodyText = bodyText.substring(0, availableSpace - 3) + "...";
    }

    const defaultTweet = `${prefix}${bodyText}${linkText}${hashtags}`;
    
    tweetTextarea.value = defaultTweet;
    updateCharCounter();

    // Show Modal
    tweetModal.classList.remove('hidden');
    tweetTextarea.focus();
    
    // Set selection range to beginning
    tweetTextarea.setSelectionRange(0, 0);
};

function hideTweetModal() {
    tweetModal.classList.add('hidden');
    currentTweetData = null;
}

// Update Character Counter and SVG Circle Progress
function updateCharCounter() {
    const text = tweetTextarea.value;
    const length = getTwitterLength(text);
    const charsLeft = 280 - length;
    
    charCountSpan.textContent = charsLeft;

    // Warning states
    if (charsLeft < 0) {
        charCountSpan.style.color = 'var(--danger)';
        progressCircle.style.stroke = 'var(--danger)';
        tweetWarning.classList.remove('hidden');
        publishTweetBtn.disabled = true;
        publishTweetBtn.style.opacity = 0.5;
    } else if (charsLeft <= 20) {
        charCountSpan.style.color = 'var(--change)';
        progressCircle.style.stroke = 'var(--change)';
        tweetWarning.classList.add('hidden');
        publishTweetBtn.disabled = false;
        publishTweetBtn.style.opacity = 1;
    } else {
        charCountSpan.style.color = 'var(--text-muted)';
        progressCircle.style.stroke = 'var(--accent-glow)';
        tweetWarning.classList.add('hidden');
        publishTweetBtn.disabled = false;
        publishTweetBtn.style.opacity = 1;
    }

    // Update circular progress SVG
    const percentage = Math.min(length, 280) / 280;
    const offset = CIRCUMFERENCE - (percentage * CIRCUMFERENCE);
    progressCircle.style.strokeDashoffset = offset;
}

// Open X/Twitter Intent
function sendTweetToTwitter() {
    const text = tweetTextarea.value;
    if (getTwitterLength(text) > 280) return;

    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(tweetUrl, '_blank', 'noopener,noreferrer');
    hideTweetModal();
}
