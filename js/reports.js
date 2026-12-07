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
  const profile = await requireAdmin();
  if (!profile) return;

  const reportsCard = document.getElementById('reports-card');
  if (reportsCard) {
    reportsCard.hidden = false;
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

  async function loadReports(preserveMessage) {
    if (preserveMessage !== true) {
      clearMessage();
    }

    const container = document.getElementById('reports-container');
    if (!container) return;

    try {
      const { data: reports, error } = await client
        .from('reports')
        .select('report_id, reason, created_at, listing:listings(listing_id, course_code, syllabus_books(title)), reporter:profiles(full_name)')
        .is('resolved_at', null)
        .order('created_at', { ascending: true });

      if (error) {
        showMessage(error.message, 'error');
        return;
      }

      container.textContent = '';

      if (!reports || reports.length === 0) {
        const emptyMsg = document.createElement('p');
        emptyMsg.className = 'card-desc';
        emptyMsg.textContent = 'No open reports.';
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
      ['Reported', 'Course', 'Title', 'Reason', 'Reported by', 'Action'].forEach((headingText) => {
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

      reports.forEach((report) => {
        const tr = document.createElement('tr');
        tr.setAttribute('data-report-id', report.report_id);

        const tdReported = document.createElement('td');
        tdReported.textContent = new Date(report.created_at).toLocaleString();

        const tdCourse = document.createElement('td');
        tdCourse.textContent = (report.listing && report.listing.course_code) || '—';

        const tdTitle = document.createElement('td');
        tdTitle.textContent = (report.listing && report.listing.syllabus_books && report.listing.syllabus_books.title) || '—';

        const tdReason = document.createElement('td');
        tdReason.textContent = report.reason;

        const tdReportedBy = document.createElement('td');
        tdReportedBy.textContent = (report.reporter && report.reporter.full_name) || '—';

        const tdAction = document.createElement('td');
        const resolveBtn = document.createElement('button');
        resolveBtn.type = 'button';
        resolveBtn.textContent = 'Resolve';
        resolveBtn.className = 'btn-primary';
        resolveBtn.style.width = 'auto';
        resolveBtn.style.marginTop = '0';
        resolveBtn.style.padding = '0.4rem 0.9rem';
        resolveBtn.style.fontSize = '0.85rem';
        resolveBtn.addEventListener('click', async () => {
          clearMessage();
          resolveBtn.disabled = true;

          try {
            const { error } = await client.rpc('resolve_report', { p_report_id: report.report_id });

            if (error) {
              if (error.message && error.message.includes('REPORT_ALREADY_RESOLVED')) {
                showMessage('This report is already resolved.', 'error');
                await loadReports(true);
              } else {
                showMessage(error.message, 'error');
              }
              if (resolveBtn.isConnected) {
                resolveBtn.disabled = false;
              }
              return;
            }

            showMessage('Report resolved.', 'success');
            await loadReports(true);
          } catch (err) {
            showMessage(err.message || 'Failed to resolve report.', 'error');
            if (resolveBtn.isConnected) {
              resolveBtn.disabled = false;
            }
          }
        });
        tdAction.appendChild(resolveBtn);

        [tdReported, tdCourse, tdTitle, tdReason, tdReportedBy, tdAction].forEach((td) => {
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
      showMessage(err.message || 'Failed to load reports.', 'error');
    }
  }

  await loadReports(false);
});
