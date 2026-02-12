// Import Firebase SDKs
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getDatabase, ref, push, onValue, remove, update } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { firebaseConfig } from './config.js';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const dbRef = ref(db, 'sites');

// --- Data Management ---
let sites = [];
let activeCategory = 'all';
let currentActionSiteId = null;
let currentCommentUnsubscribe = null;

// --- Initialization ---
// Listen for data changes from Firebase
onValue(dbRef, (snapshot) => {
    const data = snapshot.val();
    sites = [];
    let stats = { visitors: 0, likes: 0, comments: 0, shares: 0 };

    if (data) {
        // Convert object to array
        Object.keys(data).forEach(key => {
            const site = data[key];
            sites.push({
                id: key, // Firebase key acts as ID
                ...site
            });
            
            // Aggregate stats for Admin Panel
            stats.visitors += (site.visitors || 0);
            stats.likes += (site.likes || 0);
            stats.comments += (site.commentCount || 0);
            stats.shares += (site.shares || 0);
        });
        // Reverse to show newest first
        sites.reverse();
    }
    renderSites();
    renderAdminList();
    // Update status count
    const countEl = document.getElementById('total-links-count');
    if(countEl) countEl.innerText = sites.length;
    
    // Update Admin Stats
    document.getElementById('total-visitors').innerText = stats.visitors;
    document.getElementById('total-likes').innerText = stats.likes;
    document.getElementById('total-comments').innerText = stats.comments;
    document.getElementById('total-shares').innerText = stats.shares;
});

// Search listener
document.getElementById('siteSearch').addEventListener('keyup', renderSites);

// --- Rendering ---
function renderSites() {
    const grid = document.getElementById('projectGrid');
    const searchTerm = document.getElementById('siteSearch').value.toLowerCase();
    
    grid.innerHTML = '';

    const filteredSites = sites.filter(site => {
        const matchesSearch = site.name.toLowerCase().includes(searchTerm) || site.category.toLowerCase().includes(searchTerm);
        const matchesCategory = activeCategory === 'all' || site.category === activeCategory;
        return matchesSearch && matchesCategory;
    });

    filteredSites.forEach(site => {
        const card = document.createElement('div');
        card.className = `card ${site.category}`;
        card.setAttribute('data-name', site.name);
        
        card.innerHTML = `
            <div class="card-preview" style="background-image: url('${site.img}')">
                <span class="category-badge">${capitalize(site.category)}</span>
            </div>
            <div class="card-content">
                <h3>${site.name}</h3>
                <p>${site.desc || 'Saved website link.'}</p>
                <a href="${site.url}" target="_blank" class="btn-link" onclick="window.visitSite('${site.id}')">Visit Website <i class="fa-solid fa-arrow-up-right-from-square"></i></a>
                
                <div class="card-actions">
                    <button class="action-btn" onclick="window.likeSite('${site.id}')"><i class="fa-solid fa-heart" style="color: #ff4757;"></i> ${site.likes || 0}</button>
                    <button class="action-btn" onclick="window.commentSite('${site.id}')"><i class="fa-solid fa-comment" style="color: #2ed573;"></i> ${site.commentCount || 0}</button>
                    <button class="action-btn" onclick="window.shareSite('${site.id}')"><i class="fa-solid fa-share-nodes" style="color: #1e90ff;"></i> ${site.shares || 0}</button>
                </div>
            </div>
        `;
        grid.appendChild(card);
    });
}

function renderAdminList() {
    const listContainer = document.getElementById('admin-link-list');
    if (!listContainer) return;
    listContainer.innerHTML = '';

    sites.forEach(site => {
        const item = document.createElement('div');
        item.style.cssText = 'display: flex; justify-content: space-between; align-items: center; background: white; padding: 1rem; border-radius: 8px; border: 1px solid #eee;';
        item.innerHTML = `
            <div><strong>${site.name}</strong> <span style="font-size: 0.8rem; color: #666;">(${site.url})</span></div>
            <button onclick="window.deleteSite('${site.id}', event)" style="background: #ff4757; color: white; border: none; padding: 0.5rem 1rem; border-radius: 5px; cursor: pointer; transition: 0.3s;" onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'"><i class="fa-solid fa-trash"></i> Delete</button>
        `;
        listContainer.appendChild(item);
    });
}

// --- Actions ---
window.filterSelection = function(category) {
    activeCategory = category;
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    renderSites();
}

window.handleFormSubmit = function(e) {
    e.preventDefault();
    const url = document.getElementById('urlInput').value;
    const name = document.getElementById('nameInput').value;
    const category = document.getElementById('categoryInput').value;

    const screenshotUrl = `https://image.thum.io/get/width/400/crop/600/noanimate/${url}`;

    const newSite = {
        name: name,
        category: category,
        url: url,
        img: screenshotUrl,
        desc: `Saved from ${new URL(url).hostname}`,
        likes: 0,
        shares: 0,
        visitors: 0,
        commentCount: 0
    };

    push(dbRef, newSite)
        .then(() => {
            window.closeModal();
            showToast();
            e.target.reset();
        })
        .catch((error) => {
            console.error("Error writing new message to Firebase Database", error);
            alert("Failed to save: " + error.message + "\n\nPlease go to Firebase Console > Realtime Database > Rules and change .read and .write to true.");
        });
}

window.deleteSite = function(id, event) {
    event.stopPropagation();
    if(!confirm('Remove this link?')) return;
    
    const itemRef = ref(db, `sites/${id}`);
    remove(itemRef);
}

// --- Interaction Functions ---
window.likeSite = function(id) {
    const likedSites = JSON.parse(localStorage.getItem('likedSites') || '[]');
    if (likedSites.includes(id)) {
        alert("You have already liked this website!");
        return;
    }

    const site = sites.find(s => s.id === id);
    if(site) {
        const newLikes = (site.likes || 0) + 1;
        update(ref(db, `sites/${id}`), { likes: newLikes });
        likedSites.push(id);
        localStorage.setItem('likedSites', JSON.stringify(likedSites));
        showToast();
    }
}

window.commentSite = function(id) {
    currentActionSiteId = id;
    document.getElementById('commentModal').style.display = 'flex';
    
    const commentsRef = ref(db, `sites/${id}/comments`);
    if (currentCommentUnsubscribe) currentCommentUnsubscribe();
    
    currentCommentUnsubscribe = onValue(commentsRef, (snapshot) => {
        const data = snapshot.val();
        const list = document.getElementById('commentsList');
        list.innerHTML = '';
        
        if (!data) {
            list.innerHTML = '<p style="text-align:center; color:#999; padding: 1rem;">No comments yet. Be the first!</p>';
            return;
        }

        const renderCommentNode = (key, comment, container) => {
            const domId = key.replace(/\//g, '-');
            const div = document.createElement('div');
            div.className = 'comment-item';
            div.id = `comment-${domId}`;
            
            const date = new Date(comment.timestamp).toLocaleDateString();
            
            div.innerHTML = `
                <div class="comment-header">
                    <span>Anonymous</span>
                    <span>${date}</span>
                </div>
                <div class="comment-body" id="body-${domId}">${comment.text}</div>
                <div class="comment-actions">
                    <button class="action-link" onclick="window.toggleReply('${domId}')"><i class="fa-solid fa-reply"></i> Reply</button>
                    <button class="action-link" onclick="window.enableEdit('${key}', '${domId}')"><i class="fa-solid fa-pen"></i> Edit</button>
                    <button class="action-link delete" onclick="window.deleteComment('${key}')"><i class="fa-solid fa-trash"></i> Delete</button>
                </div>
                <div id="reply-input-${domId}" class="reply-input-box">
                    <textarea id="reply-text-${domId}" rows="2" style="width:100%; margin-bottom:5px; padding:5px;" placeholder="Write a reply..."></textarea>
                    <button class="btn-main" style="padding:0.5rem;" onclick="window.submitReply('${key}', '${domId}')"><i class="fa-solid fa-paper-plane"></i> Post Reply</button>
                </div>
                <div id="replies-${domId}" class="reply-container"></div>
            `;
            
            container.appendChild(div);

            if (comment.replies) {
                const replyContainer = div.querySelector(`#replies-${domId}`);
                Object.keys(comment.replies).forEach(replyKey => {
                    renderCommentNode(`${key}/replies/${replyKey}`, comment.replies[replyKey], replyContainer);
                });
            }
        };

        Object.keys(data).forEach(key => {
            renderCommentNode(key, data[key], list);
        });
    });
}

// ... (Rest of the functions: submitComment, toggleReply, submitReply, deleteComment, enableEdit, saveEdit, cancelEdit, updateCommentCount, shareSite, shareTo, visitSite, sendGmail)
// Note: I'm including the rest of the functions below for completeness in the file

window.submitComment = function() {
    const commentText = document.getElementById('commentInput').value;
    if (!commentText.trim()) return;
    push(ref(db, `sites/${currentActionSiteId}/comments`), { text: commentText, timestamp: Date.now() });
    updateCommentCount(1);
    document.getElementById('commentInput').value = '';
}
window.toggleReply = function(domId) { const box = document.getElementById(`reply-input-${domId}`); box.style.display = box.style.display === 'block' ? 'none' : 'block'; }
window.submitReply = function(path, domId) { const text = document.getElementById(`reply-text-${domId}`).value; if(!text.trim()) return; push(ref(db, `sites/${currentActionSiteId}/comments/${path}/replies`), { text: text, timestamp: Date.now() }); updateCommentCount(1); document.getElementById(`reply-text-${domId}`).value = ''; window.toggleReply(domId); }
window.deleteComment = function(path) { if(!confirm('Delete this comment?')) return; remove(ref(db, `sites/${currentActionSiteId}/comments/${path}`)); updateCommentCount(-1); }
window.enableEdit = function(path, domId) { const body = document.getElementById(`body-${domId}`); const currentText = body.innerText; body.innerHTML = `<textarea id="edit-text-${domId}" class="edit-textarea">${currentText}</textarea><button class="btn-main" style="padding:0.2rem 1rem; font-size:0.8rem;" onclick="window.saveEdit('${path}', '${domId}')"><i class="fa-solid fa-check"></i> Save</button><button class="action-link" onclick="window.cancelEdit('${domId}', '${currentText.replace(/'/g, "\\'")}')"><i class="fa-solid fa-xmark"></i> Cancel</button>`; }
window.saveEdit = function(path, domId) { const newText = document.getElementById(`edit-text-${domId}`).value; update(ref(db, `sites/${currentActionSiteId}/comments/${path}`), { text: newText }); }
window.cancelEdit = function(domId, originalText) { document.getElementById(`body-${domId}`).innerText = originalText; }
function updateCommentCount(change) { const site = sites.find(s => s.id === currentActionSiteId); if(site) { update(ref(db, `sites/${currentActionSiteId}`), { commentCount: (site.commentCount || 0) + change }); } }
window.shareSite = function(id) { currentActionSiteId = id; document.getElementById('shareModal').style.display = 'flex'; }
window.shareTo = function(platform) { const id = currentActionSiteId; const site = sites.find(s => s.id === id); if(!site) return; const newShares = (site.shares || 0) + 1; update(ref(db, `sites/${id}`), { shares: newShares }); const url = encodeURIComponent(site.url); const text = encodeURIComponent(`Check out ${site.name} on The Startup Site Library!`); let shareUrl = ''; if (platform === 'facebook') shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${url}`; else if (platform === 'whatsapp') shareUrl = `https://api.whatsapp.com/send?text=${text}%20${url}`; else if (platform === 'telegram') shareUrl = `https://t.me/share/url?url=${url}&text=${text}`; else if (platform === 'x') shareUrl = `https://twitter.com/intent/tweet?url=${url}&text=${text}`; else if (platform === 'gmail') shareUrl = `mailto:?subject=${text}&body=${url}`; else { navigator.clipboard.writeText(site.url); alert(`Link copied! Open ${platform} to share.`); window.closeShareModal(); return; } window.open(shareUrl, '_blank'); window.closeShareModal(); }
window.visitSite = function(id) { const site = sites.find(s => s.id === id); if(site) { const newVisitors = (site.visitors || 0) + 1; update(ref(db, `sites/${id}`), { visitors: newVisitors }); } }
window.sendGmail = function() { const name = document.getElementById('contact-name').value; const email = document.getElementById('contact-email').value; const interest = document.getElementById('contact-interest').value; const message = document.getElementById('contact-message').value; const subject = `Inquiry from ${name}: ${interest}`; const body = `Name: ${name}\nEmail: ${email}\nInterested In: ${interest}\n\nMessage:\n${message}`; const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=startuplibraryweb@gmail.com&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`; window.open(gmailUrl, '_blank'); }
window.openModal = function() { document.getElementById('linkModal').style.display = 'flex'; }
window.closeModal = function() { document.getElementById('linkModal').style.display = 'none'; }
window.closeCommentModal = function() { document.getElementById('commentModal').style.display = 'none'; if (currentCommentUnsubscribe) { currentCommentUnsubscribe(); currentCommentUnsubscribe = null; } }
window.closeShareModal = function() { document.getElementById('shareModal').style.display = 'none'; }
function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function showToast() { const x = document.getElementById("toast"); x.className = "show"; setTimeout(function(){ x.className = x.className.replace("show", ""); }, 3000); }
window.onclick = function(event) { const modal = document.getElementById('linkModal'); const secModal = document.getElementById('securityModal'); const comModal = document.getElementById('commentModal'); const shareModal = document.getElementById('shareModal'); if (event.target == modal) { modal.style.display = "none"; } if (event.target == secModal) { secModal.style.display = "none"; } if (event.target == comModal) { comModal.style.display = "none"; } if (event.target == shareModal) { shareModal.style.display = "none"; } }
window.openSecurityModal = function() { document.getElementById('securityModal').style.display = 'flex'; }
window.closeSecurityModal = function() { document.getElementById('securityModal').style.display = 'none'; }
window.checkPin = function() { const pin = document.getElementById('securityPin').value; if(pin === '1994') { document.getElementById('status-section').style.display = 'block'; window.closeSecurityModal(); document.getElementById('securityPin').value = ''; document.getElementById('status-section').scrollIntoView({behavior: 'smooth'}); } else { alert('Incorrect PIN'); } }

console.log("Startup Library Script Loaded Successfully");