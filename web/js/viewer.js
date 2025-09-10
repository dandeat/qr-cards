// ---- utils ----
const $ = (id) => document.getElementById(id);
const host = (h) => { try { return new URL(h).hostname } catch { return String(h || '').replace(/^https?:\/\//, '').split('/')[0] } };
const avatarFrom = (name) => `https://api.dicebear.com/7.x/initials/svg?radius=15&seed=${encodeURIComponent(name || 'User')}`;

function setYear() { const y = $('year'); if (y) y.textContent = new Date().getFullYear(); }

// accepts /qr-card/:id, ?id=..., #id=...
function getId() {
    const p = (location.pathname || '').toLowerCase();
    const ix = p.indexOf('/qr-card/');
    if (ix >= 0) { const id = location.pathname.slice(ix + '/qr-card/'.length).split('/')[0]; if (id) return id; }
    const u = new URL(location.href);
    const q = u.searchParams.get('id'); if (q) return q;
    if (location.hash && location.hash.startsWith('#id=')) return location.hash.slice(4);
    return '';
}

async function fetchCard(id) {
    try {
        const r = await fetch('/api/cards/' + encodeURIComponent(id), { cache: 'no-store' });
        if (!r.ok) return null;
        return await r.json();
    } catch { return null; }
}

function render(entry, id) {
    const pageUrl = `${location.origin}/qr-card/${id}`;
    document.title = entry.name ? `${entry.name} • ONEERP` : 'ONEERP • QR Card';

    const img = $('avatar');
    const src = (entry.avatar || '').trim() || avatarFrom(entry.name);
    img.onerror = () => { img.onerror = null; img.src = avatarFrom(entry.name); };
    img.src = src;

    $('name').textContent = entry.name || '—';
    $('role').textContent = entry.role || '';

    $('links').innerHTML = (entry.links || []).map(l => `
    <a class="link" href="${l.href}" target="_blank" rel="noopener">
      <span><i class="${l.icon || 'fa-solid fa-link'}"></i> ${l.label || 'Link'}</span>
      <small>${host(l.href)}</small>
    </a>
  `).join('');

    $('idtag').textContent = id;
    $('urltag').textContent = pageUrl;
    $('qrcode').src = `/qr/${id}.png`;

    $('copyUrl').onclick = () => navigator.clipboard.writeText(pageUrl);
    $('downloadQR').onclick = () => {
        const a = document.createElement('a');
        a.href = `/qr/${id}.png`;
        a.download = `qr-${(entry.name || 'user').replace(/\s+/g, '-').toLowerCase()}.png`;
        a.click();
    };
}

(async function init() {
    setYear();
    const id = getId();
    if (!id) {
        document.querySelector('.card').insertAdjacentHTML('beforeend', '<div style="margin-top:8px;opacity:.9">Missing ID. Use /qr-card/&lt;id&gt; or ?id=…</div>');
        return;
    }
    const entry = await fetchCard(id);
    if (!entry) {
        document.querySelector('.card').insertAdjacentHTML('beforeend', '<div style="margin-top:8px;opacity:.9">Card not found.</div>');
        return;
    }
    render(entry, id);
})();
