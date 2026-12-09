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

// Counts the activity of one semester. A listing belongs to the semester of its
// approved textbook (syllabus_books.semester). Pure function, no database calls.
function computeActivity(listings, requests) {
  const sellers = new Set(listings.map((l) => l.seller_id));
  const buyers = new Set(requests.map((r) => r.buyer_id));
  const completed = requests.filter((r) => r.status === 'completed' && r.completed_at);
  return {
    listingsCreated: listings.length,
    completedExchanges: completed.length,
    activeSellers: sellers.size,
    activeBuyers: buyers.size
  };
}

if (typeof module !== 'undefined') {
  module.exports = { computeActivity: computeActivity };
}

function showNumbers(container, numbers) {
  container.innerHTML = '';
  const table = document.createElement('table');
  table.style.width = '100%';
  table.style.borderCollapse = 'collapse';
  [
    ['Listings created', numbers.listingsCreated],
    ['Exchanges completed', numbers.completedExchanges],
    ['Active sellers', numbers.activeSellers],
    ['Active buyers', numbers.activeBuyers]
  ].forEach(([label, value]) => {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.textContent = label;
    th.style.textAlign = 'left';
    th.style.padding = '0.5rem';
    th.style.borderBottom = '1px solid var(--border)';
    const td = document.createElement('td');
    td.textContent = String(value);
    td.style.padding = '0.5rem';
    td.style.borderBottom = '1px solid var(--border)';
    td.style.fontWeight = '600';
    tr.appendChild(th);
    tr.appendChild(td);
    table.appendChild(tr);
  });
  container.appendChild(table);
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', async () => {
    const profile = await requireAdmin();
    if (!profile) return;

    const card = document.getElementById('activity-card');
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
    const input = document.getElementById('semester-input');
    const list = document.getElementById('semester-list');
    const showBtn = document.getElementById('show-btn');
    const container = document.getElementById('activity-container');

    // Suggest the semesters that have approved textbooks.
    const { data: allBooks } = await client.from('syllabus_books').select('semester');
    Array.from(new Set((allBooks || []).map((b) => b.semester))).sort().reverse().forEach((s) => {
      const opt = document.createElement('option');
      opt.value = s;
      list.appendChild(opt);
    });

    async function showActivity() {
      clearMessage();
      container.innerHTML = '';
      const semester = input.value.trim();
      if (!semester) {
        showMessage('Choose a semester.', 'error');
        return;
      }
      showBtn.disabled = true;
      try {
        const { data: books, error: booksError } = await client
          .from('syllabus_books')
          .select('syllabus_book_id')
          .eq('semester', semester);
        if (booksError) { showMessage(booksError.message, 'error'); return; }

        let listings = [];
        let requests = [];
        const bookIds = (books || []).map((b) => b.syllabus_book_id);
        if (bookIds.length > 0) {
          const { data: ls, error: lError } = await client
            .from('listings')
            .select('listing_id, seller_id')
            .in('syllabus_book_id', bookIds);
          if (lError) { showMessage(lError.message, 'error'); return; }
          listings = ls || [];

          const listingIds = listings.map((l) => l.listing_id);
          if (listingIds.length > 0) {
            const { data: rs, error: rError } = await client
              .from('exchange_requests')
              .select('buyer_id, status, completed_at')
              .in('listing_id', listingIds);
            if (rError) { showMessage(rError.message, 'error'); return; }
            requests = rs || [];
          }
        }

        showNumbers(container, computeActivity(listings, requests));
      } catch (err) {
        showMessage(err.message || 'An unexpected error occurred.', 'error');
      } finally {
        showBtn.disabled = false;
      }
    }

    showBtn.addEventListener('click', showActivity);
  });
}