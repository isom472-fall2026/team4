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

const DAY_MS = 24 * 60 * 60 * 1000;

// Works out, for each approved textbook, how many listings were published,
// how many were exchanged and the average days from publishing to exchange.
// Pure function: no database calls, so it can be checked on its own.
function computeTextbookSales(books, listings, completedRequests, now) {
  const completedAtByListing = new Map();
  completedRequests.forEach((r) => {
    if (r.completed_at) completedAtByListing.set(r.listing_id, r.completed_at);
  });

  const rows = books.map((book) => {
    const own = listings.filter((l) => l.syllabus_book_id === book.syllabus_book_id && l.status !== 'removed');
    const days = [];
    own.forEach((l) => {
      const completedAt = completedAtByListing.get(l.listing_id);
      if (completedAt) {
        days.push((new Date(completedAt) - new Date(l.created_at)) / DAY_MS);
      }
    });
    const available = own.filter((l) => l.status === 'available');
    let oldestAvailableDays = null;
    available.forEach((l) => {
      const age = Math.floor((now - new Date(l.created_at)) / DAY_MS);
      if (oldestAvailableDays === null || age > oldestAvailableDays) oldestAvailableDays = age;
    });
    return {
      book: book,
      published: own.length,
      exchanged: days.length,
      averageDays: days.length ? days.reduce((a, b) => a + b, 0) / days.length : null,
      oldestAvailableDays: oldestAvailableDays
    };
  });

  const sold = rows.filter((r) => r.exchanged > 0).sort((a, b) => a.averageDays - b.averageDays);
  const neverSold = rows.filter((r) => r.published > 0 && r.exchanged === 0);
  const noListings = rows.filter((r) => r.published === 0);
  return { sold: sold, neverSold: neverSold, noListings: noListings };
}

if (typeof module !== 'undefined') {
  module.exports = { computeTextbookSales: computeTextbookSales };
}

function makeTable(headers, rows) {
  const table = document.createElement('table');
  table.style.width = '100%';
  table.style.borderCollapse = 'collapse';
  table.style.marginBottom = '1rem';
  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  headers.forEach((h) => {
    const th = document.createElement('th');
    th.textContent = h;
    th.style.padding = '0.5rem';
    th.style.borderBottom = '1px solid var(--border)';
    th.style.textAlign = 'left';
    headRow.appendChild(th);
  });
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = document.createElement('tbody');
  rows.forEach((cells) => {
    const tr = document.createElement('tr');
    cells.forEach((value) => {
      const td = document.createElement('td');
      td.textContent = value;
      td.style.padding = '0.5rem';
      td.style.borderBottom = '1px solid var(--border)';
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  return table;
}

function makeHeading(text) {
  const h = document.createElement('h2');
  h.textContent = text;
  h.style.fontSize = '1.1rem';
  h.style.margin = '1.25rem 0 0.5rem';
  return h;
}

function makeNote(text) {
  const p = document.createElement('p');
  p.className = 'card-desc';
  p.textContent = text;
  return p;
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', async () => {
    const profile = await requireAdmin();
    if (!profile) return;

    const card = document.getElementById('sales-card');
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
    const container = document.getElementById('sales-container');
    const select = document.getElementById('semester-select');

    try {
      clearMessage();

      // 1. The semesters that have approved textbooks.
      const { data: allBooks, error: semError } = await client
        .from('syllabus_books')
        .select('semester');
      if (semError) { showMessage(semError.message, 'error'); return; }
      const semesters = Array.from(new Set((allBooks || []).map((b) => b.semester))).sort().reverse();

      const params = new URLSearchParams(window.location.search);
      const asked = params.get('semester');
      const semester = asked !== null ? asked : (semesters[0] || '');

      semesters.forEach((s) => {
        const opt = document.createElement('option');
        opt.value = s;
        opt.textContent = s;
        if (s === semester) opt.selected = true;
        select.appendChild(opt);
      });
      select.addEventListener('change', () => {
        window.location.search = '?semester=' + encodeURIComponent(select.value);
      });

      container.innerHTML = '';

      // 2. Active approved textbooks of that semester.
      const { data: books, error: booksError } = await client
        .from('syllabus_books')
        .select('syllabus_book_id, course_code, title, approved_edition')
        .eq('semester', semester)
        .eq('is_active', true)
        .order('course_code', { ascending: true });
      if (booksError) { showMessage(booksError.message, 'error'); return; }
      if (!books || books.length === 0) {
        container.appendChild(makeNote('No approved textbooks for this semester.'));
        return;
      }

      // 3. Their listings, and the completed requests on those listings.
      const bookIds = books.map((b) => b.syllabus_book_id);
      const { data: listings, error: listError } = await client
        .from('listings')
        .select('listing_id, syllabus_book_id, status, created_at')
        .in('syllabus_book_id', bookIds);
      if (listError) { showMessage(listError.message, 'error'); return; }

      const listingIds = (listings || []).map((l) => l.listing_id);
      let completed = [];
      if (listingIds.length > 0) {
        const { data: reqs, error: reqError } = await client
          .from('exchange_requests')
          .select('listing_id, completed_at')
          .eq('status', 'completed')
          .in('listing_id', listingIds);
        if (reqError) { showMessage(reqError.message, 'error'); return; }
        completed = reqs || [];
      }

      const result = computeTextbookSales(books, listings || [], completed, new Date());
      const bookLabel = (r) => r.book.title + ' (' + r.book.course_code + ', edition ' + r.book.approved_edition + ')';

      // 4. Sold fastest first.
      container.appendChild(makeHeading('Sold, fastest first'));
      if (result.sold.length === 0) {
        container.appendChild(makeNote('No textbook has been exchanged yet this semester.'));
      } else {
        container.appendChild(makeTable(
          ['Textbook', 'Listings published', 'Listings exchanged', 'Average days to exchange'],
          result.sold.map((r) => [bookLabel(r), String(r.published), String(r.exchanged), r.averageDays.toFixed(1)])
        ));
      }

      // 5. Never sold.
      container.appendChild(makeHeading('Never sold'));
      if (result.neverSold.length === 0) {
        container.appendChild(makeNote('Every textbook with listings has been exchanged at least once.'));
      } else {
        container.appendChild(makeTable(
          ['Textbook', 'Listings published', 'Oldest still available (days)'],
          result.neverSold.map((r) => [bookLabel(r), String(r.published), r.oldestAvailableDays === null ? '—' : String(r.oldestAvailableDays)])
        ));
      }

      // 6. No listings yet.
      if (result.noListings.length > 0) {
        container.appendChild(makeHeading('No listings yet'));
        container.appendChild(makeTable(['Textbook'], result.noListings.map((r) => [bookLabel(r)])));
      }
    } catch (err) {
      showMessage(err.message || 'An unexpected error occurred.', 'error');
    }
  });
}

