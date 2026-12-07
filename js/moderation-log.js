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

document.addEventListener('DOMContentLoaded', async () => {
  const profile = await requireAuth();
  if (!profile) return;

  const logCard = document.getElementById('log-card');
  if (logCard) {
    logCard.hidden = false;
  }

  async function handleLogout() {
    const client = window.supabaseClient || window.supabase;
    if (client && client.auth) {
      await client.auth.signOut();
    }
    window.location.href = 'login.html';
  }

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', handleLogout);
  }

  const client = window.supabaseClient || window.supabase;
  if (!client) {
    showMessage('Supabase client is not configured.', 'error');
    return;
  }

  clearMessage();

  const container = document.getElementById('log-container');
  if (!container) return;

  try {
    const { data: logs, error } = await client
      .from('moderation_log')
      .select('log_id, action, reason, created_at, admin:profiles(full_name), listing:listings(course_code, syllabus_books(title))')
      .order('created_at', { ascending: false });

    if (error) {
      showMessage(error.message, 'error');
      return;
    }

    container.textContent = '';

    if (!logs || logs.length === 0) {
      const emptyMsg = document.createElement('p');
      emptyMsg.className = 'card-desc';
      emptyMsg.textContent = 'No moderation actions yet.';
      container.appendChild(emptyMsg);
      return;
    }

    const tableWrapper = document.createElement('div');
    tableWrapper.style.overflowX = 'auto';

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';

    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    ['When', 'Admin', 'Action', 'Listing', 'Reason'].forEach((headingText) => {
      const th = document.createElement('th');
      th.textContent = headingText;
      th.style.padding = '0.5rem';
      th.style.borderBottom = '1px solid var(--border)';
      th.style.textAlign = 'left';
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');

    logs.forEach((entry) => {
      const tr = document.createElement('tr');
      tr.setAttribute('data-log-id', entry.log_id);

      const tdWhen = document.createElement('td');
      tdWhen.textContent = entry.created_at ? new Date(entry.created_at).toLocaleString() : '—';

      const tdAdmin = document.createElement('td');
      tdAdmin.textContent = (entry.admin && entry.admin.full_name) || '—';

      const tdAction = document.createElement('td');
      tdAction.textContent = entry.action || '—';

      const tdListing = document.createElement('td');
      const title = entry.listing && entry.listing.syllabus_books && entry.listing.syllabus_books.title;
      const courseCode = entry.listing && entry.listing.course_code;
      if (title && courseCode) {
        tdListing.textContent = title + ' (' + courseCode + ')';
      } else if (title) {
        tdListing.textContent = title;
      } else if (courseCode) {
        tdListing.textContent = courseCode;
      } else {
        tdListing.textContent = '—';
      }

      const tdReason = document.createElement('td');
      tdReason.textContent = (typeof entry.reason === 'string' && entry.reason.trim() !== '') ? entry.reason : '—';

      [tdWhen, tdAdmin, tdAction, tdListing, tdReason].forEach((td) => {
        td.style.padding = '0.5rem';
        td.style.borderBottom = '1px solid var(--border)';
        td.style.textAlign = 'left';
        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    tableWrapper.appendChild(table);
    container.appendChild(tableWrapper);
  } catch (err) {
    showMessage(err.message || 'Failed to load moderation log.', 'error');
  }
});
