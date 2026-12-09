function showMessage(text, type) {
  const messageEl = document.getElementById('message');
  if (!messageEl) return;
  messageEl.textContent = text;
  messageEl.className = 'message ' + type;
  messageEl.hidden = false;
}

function clearMessage() {
  const messageEl = document.getElementById('message');
  if (!messageEl) return;
  messageEl.textContent = '';
  messageEl.className = 'message';
  messageEl.hidden = true;
}

// Saving of one completed exchange = list_price_kwd - price_kwd, never below 0.
// A swap (or a listing with no price) saves the full list_price_kwd.
// An exchange whose textbook has no list_price_kwd is left out and counted.
// Pure function, no database calls.
function computeSavings(exchanges) {
  let total = 0;
  let included = 0;
  let leftOut = 0;
  exchanges.forEach((e) => {
    if (e.list_price_kwd === null || e.list_price_kwd === undefined || e.list_price_kwd === '') {
      leftOut += 1;
      return;
    }
    const list = Number(e.list_price_kwd);
    const isSwap = e.trade_type === 'swap' || e.price_kwd === null || e.price_kwd === undefined || e.price_kwd === '';
    const saving = isSwap ? list : Math.max(0, list - Number(e.price_kwd));
    total += saving;
    included += 1;
  });
  return { total: total, included: included, leftOut: leftOut };
}

if (typeof module !== 'undefined') {
  module.exports = { computeSavings: computeSavings };
}

function showResult(container, result) {
  container.innerHTML = '';
  const table = document.createElement('table');
  table.style.width = '100%';
  table.style.borderCollapse = 'collapse';
  [
    ['Total estimated savings (KWD)', result.total.toFixed(3)],
    ['Exchanges included', String(result.included)],
    ['Left out (textbook has no list price)', String(result.leftOut)]
  ].forEach(([label, value]) => {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.textContent = label;
    th.style.textAlign = 'left';
    th.style.padding = '0.5rem';
    th.style.borderBottom = '1px solid var(--border)';
    const td = document.createElement('td');
    td.textContent = value;
    td.style.padding = '0.5rem';
    td.style.borderBottom = '1px solid var(--border)';
    td.style.fontWeight = '600';
    tr.appendChild(th);
    tr.appendChild(td);
    table.appendChild(tr);
  });
  container.appendChild(table);
  if (result.leftOut > 0) {
    const note = document.createElement('p');
    note.className = 'card-desc';
    note.style.marginTop = '0.75rem';
    note.textContent = result.leftOut + ' completed exchange(s) were left out of the total because their textbook has no list price.';
    container.appendChild(note);
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', async () => {
    const profile = await requireAdmin();
    if (!profile) return;

    const card = document.getElementById('savings-card');
    if (card) card.hidden = false;

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        const c = window.supabaseClient || window.supabase;
        if (c && c.auth) await c.auth.signOut();
        window.location.href = 'login.html';
      });
    }

    const client = window.supabaseClient || window.supabase;
    const container = document.getElementById('savings-container');

    try {
      clearMessage();

      // 1. Completed exchanges.
      const { data: reqs, error: reqError } = await client
        .from('exchange_requests')
        .select('listing_id, completed_at')
        .eq('status', 'completed');
      if (reqError) { showMessage(reqError.message, 'error'); return; }
      const done = (reqs || []).filter((r) => r.completed_at);

      // 2. Their listings and approved textbooks.
      let exchanges = [];
      const listingIds = done.map((r) => r.listing_id);
      if (listingIds.length > 0) {
        const { data: listings, error: lError } = await client
          .from('listings')
          .select('listing_id, price_kwd, trade_type, syllabus_book_id')
          .in('listing_id', listingIds);
        if (lError) { showMessage(lError.message, 'error'); return; }

        const bookIds = Array.from(new Set((listings || []).map((l) => l.syllabus_book_id).filter((id) => id !== null)));
        let priceByBook = new Map();
        if (bookIds.length > 0) {
          const { data: books, error: bError } = await client
            .from('syllabus_books')
            .select('syllabus_book_id, list_price_kwd')
            .in('syllabus_book_id', bookIds);
          if (bError) { showMessage(bError.message, 'error'); return; }
          (books || []).forEach((b) => priceByBook.set(b.syllabus_book_id, b.list_price_kwd));
        }

        const listingById = new Map((listings || []).map((l) => [l.listing_id, l]));
        exchanges = done.map((r) => {
          const l = listingById.get(r.listing_id) || {};
          return {
            price_kwd: l.price_kwd,
            trade_type: l.trade_type,
            list_price_kwd: priceByBook.has(l.syllabus_book_id) ? priceByBook.get(l.syllabus_book_id) : null
          };
        });
      }

      showResult(container, computeSavings(exchanges));
    } catch (err) {
      showMessage(err.message || 'An unexpected error occurred.', 'error');
    }
  });
}