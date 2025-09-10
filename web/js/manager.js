// ========= Utilities =========
const $ = (id) => document.getElementById(id);
const toast = (m) => { const t = $('toast'); t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 1500); }
const host = (h) => { try { return new URL(h).hostname } catch { return String(h || '').replace(/^https?:\/\//, '').split('/')[0]; } }
const b64url = (s) => { if (!s) return ''; return btoa(unescape(encodeURIComponent(s))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
const chooseID = (c) => b64url((c?.key || c?.name || '').trim());
const avatarFrom = (name) => `https://api.dicebear.com/7.x/initials/svg?radius=15&seed=${encodeURIComponent(name || 'User')}`;

// Normalize card so UI never breaks
function normalizeCard(c) {
    const cc = { ...c };
    cc.id = (cc.id && String(cc.id)) || chooseID(cc);
    cc.key = cc.key || '';
    cc.name = cc.name || '';
    cc.role = cc.role || '';
    cc.links = Array.isArray(cc.links) ? cc.links : [];
    return cc;
}

// ========= API (unchanged endpoints) =========
const api = {
    async list() {
        try {
            const r = await fetch('/api/cards', { cache: 'no-store' });
            if (!r.ok) return [];
            const j = await r.json();
            if (!Array.isArray(j)) return [];
            return j.map(normalizeCard);
        } catch (e) { console.warn('list failed', e); return []; }
    },
    async upsert(card) {
        const has = !!card.id;
        const url = has ? `/api/cards/${encodeURIComponent(card.id)}` : '/api/cards';
        const method = has ? 'PUT' : 'POST';
        const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(card) });
        if (!r.ok) throw new Error('save failed');
        return normalizeCard(await r.json());
    },
    async del(id) { await fetch(`/api/cards/${encodeURIComponent(id)}`, { method: 'DELETE' }) }
};

// ========= State =========
let data = [];
let selected = null;
let draft = null; // for editor

// ========= Rendering =========
const rowsEl = $('rows');
const rowcountEl = $('rowcount');

function renderRows(list) {
    rowsEl.innerHTML = '';
    list.forEach((raw, idx) => {
        const c = normalizeCard(raw);
        const id = c.id;
        const tr = document.createElement('tr');
        tr.innerHTML = `
      <td style="text-align:center">${idx + 1}</td>
      <td>${c.key || ''}</td>
      <td>${c.name || ''}</td>
      <td>${c.role || ''}</td>
      <td>${(c.links || []).length} link(s)</td>
      <td>
        <div class="row-actions">
          <button class="btn act-open" data-id="${id}" title="Open"><i class="fa-solid fa-up-right-from-square"></i></button>
          <button class="btn act-copy" data-id="${id}" title="Copy URL"><i class="fa-regular fa-copy"></i></button>
          <button class="btn act-qr"   data-id="${id}" title="Download QR"><i class="fa-solid fa-qrcode"></i></button>
          <button class="btn act-edit" data-id="${id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
          <button class="btn act-dup"  data-id="${id}" title="Duplicate"><i class="fa-regular fa-clone"></i></button>
        </div>
      </td>`;
        tr.addEventListener('click', () => select(c));
        rowsEl.appendChild(tr);
    });
    rowcountEl.textContent = String(list.length);
}

function updatePreview(c) {
    const pn = $('p_name'), pr = $('p_role'), pid = $('p_id'), purl = $('p_url'), pimg = $('p_avatar'), plinks = $('p_links'), pqr = $('p_qr');
    if (!c) { pn.textContent = '—'; pr.textContent = ''; pid.textContent = '—'; purl.textContent = '—'; pimg.src = ''; pqr.src = ''; plinks.innerHTML = ''; return; }
    const id = c.id || chooseID(c);
    const url = id ? `${location.origin}/qr-card/${id}` : '';
    pn.textContent = c.name || '—';
    pr.textContent = c.role || '';
    pid.textContent = id || '—';
    purl.textContent = url || '—';
    const src = (c.avatar || '').trim() || avatarFrom(c.name);
    pimg.onerror = () => { pimg.onerror = null; pimg.src = avatarFrom(c.name) }; pimg.src = src;
    plinks.innerHTML = (c.links || []).map(l => `
    <a href="${l.href}" target="_blank" rel="noopener">
      <span><i class="${l.icon || 'fa-solid fa-link'}"></i> ${l.label || 'Link'}</span>
      <small>${host(l.href)}</small>
    </a>`).join('');
    pqr.src = id ? `/qr/${id}.png` : '';
}

function select(c) { selected = c ? normalizeCard(c) : null; updatePreview(selected); }

// ========= Actions on list =========
rowsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    e.stopPropagation();
    const id = btn.dataset.id;
    const card = data.find(x => x.id === id) || data.find(x => chooseID(x) === id);
    if (!card) return;

    if (btn.classList.contains('act-open')) window.open(`/qr-card/${card.id}`, '_blank');
    if (btn.classList.contains('act-copy')) { navigator.clipboard.writeText(`${location.origin}/qr-card/${card.id}`); toast('URL copied'); }
    if (btn.classList.contains('act-qr')) { const a = document.createElement('a'); a.href = `/qr/${card.id}.png`; a.download = `qr-${(card.name || 'user').replace(/\s+/g, '-').toLowerCase()}.png`; a.click(); }
    if (btn.classList.contains('act-edit')) openEditor(card);
    if (btn.classList.contains('act-dup')) {
        const clone = normalizeCard({ ...card, id: '', key: card.key ? `${card.key}-copy` : '', name: card.name ? `${card.name} (copy)` : card.name });
        openEditor(clone, true);
    }
});

$('openBtn').onclick = () => { if (!selected) return; window.open(`/qr-card/${selected.id}`, '_blank'); }
$('copyBtn').onclick = () => { if (!selected) return; navigator.clipboard.writeText(`${location.origin}/qr-card/${selected.id}`); toast('URL copied'); }
$('dlBtn').onclick = () => { if (!selected) return; const a = document.createElement('a'); a.href = `/qr/${selected.id}.png`; a.download = `qr-${(selected.name || 'user').replace(/\s+/g, '-').toLowerCase()}.png`; a.click(); }
$('editBtn').onclick = () => { if (selected) openEditor(selected); }

// ========= Toolbar: import/export/add/search =========
$('exportBtn').onclick = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'qr-cards-export.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 0);
};
$('importBtn').onclick = () => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json';
    i.onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return;
        let arr = []; try { arr = JSON.parse(await f.text()) } catch { return alert('Invalid JSON'); }
        for (const c of arr) { await api.upsert(normalizeCard(c)); }
        await reload(); toast('Imported');
    };
    i.click();
};
$('addBtn').onclick = () => openEditor({ key: '', name: 'New Person', role: '', avatar: '', links: [] }, true);

const search = $('search');
search.addEventListener('input', () => {
    const q = (search.value || '').toLowerCase();
    const filtered = !q ? data : data.filter(d => `${d.key} ${d.name} ${d.role}`.toLowerCase().includes(q));
    renderRows(filtered);
});
document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === '/') { e.preventDefault(); search.focus(); search.select(); }
});

// ========= Editor / Link Manager =========
const dlg = $('dlg'); const f_key = $('f_key'); const f_name = $('f_name'); const f_role = $('f_role'); const f_avatar = $('f_avatar');
const linksBox = $('linksBox'); const tplLinkRow = $('tplLinkRow');

function openEditor(card, isCreate = false) {
    draft = structuredClone(normalizeCard(card || { links: [] }));
    $('dlgTitle').textContent = isCreate ? 'Create Card' : 'Edit Card';
    f_key.value = draft.key; f_name.value = draft.name; f_role.value = draft.role; f_avatar.value = draft.avatar || '';
    renderLinkRows(draft.links);
    if (dlg.showModal) dlg.showModal(); else { dlg.setAttribute('open', ''); dlg.style.display = 'block'; }
}

// build link rows from array
function renderLinkRows(arr) {
    linksBox.innerHTML = '';
    (arr || []).forEach(addLinkRow);
}

// create one row (with events)
function addLinkRow(link = { label: '', href: '', icon: '' }) {
    const node = tplLinkRow.content.firstElementChild.cloneNode(true);
    const iLabel = node.querySelector('.link-label');
    const iHref = node.querySelector('.link-href');
    const iIcon = node.querySelector('.link-icon');
    iLabel.value = link.label || '';
    iHref.value = link.href || '';
    iIcon.value = link.icon || '';

    node.querySelector('.link-del').onclick = () => node.remove();

    // validate URL on blur (basic)
    iHref.addEventListener('blur', () => {
        const v = iHref.value.trim();
        if (v && !/^https?:\/\//i.test(v)) iHref.value = 'https://' + v;
    });

    linksBox.appendChild(node);
}

function collectLinks() {
    const rows = [...linksBox.querySelectorAll('.link-row')];
    const out = [];
    for (const row of rows) {
        const label = row.querySelector('.link-label').value.trim();
        const href = row.querySelector('.link-href').value.trim();
        const icon = row.querySelector('.link-icon').value.trim();
        if (label && href) out.push({ label, href, icon });
    }
    return out;
}

$('addLink').onclick = () => addLinkRow();

$('dlgClose').onclick = () => dlg.close();
$('cancelBtn').onclick = () => dlg.close();

$('deleteBtn').onclick = async () => {
    if (!draft?.id) { dlg.close(); return; }
    if (!confirm('Delete this card?')) return;
    await api.del(draft.id);
    await reload();
    select(data[0] || null);
    dlg.close(); toast('Deleted');
};

$('saveBtn').onclick = async () => {
    const payload = {
        ...draft,
        key: f_key.value.trim(),
        name: f_name.value.trim(),
        role: f_role.value.trim(),
        avatar: f_avatar.value.trim(),
        links: collectLinks()
    };
    if (!payload.id) payload.id = chooseID(payload);
    const saved = await api.upsert(payload);
    await reload();
    const pick = data.find(c => c.id === saved.id) || saved;
    select(pick);
    dlg.close(); toast('Saved');
};

// ========= Bootstrap =========
async function reload() {
    data = await api.list();
    renderRows(data);
    if (!selected && data[0]) select(data[0]);
}
(async function init() { await reload(); })();
