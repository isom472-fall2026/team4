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

  const moderationCard = document.getElementById('moderation-card');
  if (moderationCard) {
    moderationCard.hidden = false;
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

  async function loadListings(preserveMessage) {
    const statusFilter = document.getElementById('status-filter').value;
    if (preserveMessage !== true) {
      clearMessage();
    }

    const container = document.getElementById('listings-container');
    if (!container) return;

    try {
      let query = client
        .from('listings')
        .select('listing_id, course_code, status, edition_verified, created_at, syllabus_books(title), seller:profiles(full_name)');

      if (statusFilter) {
        query = query.eq('status', statusFilter);
      }

      const { data: listings, error } = await query.order('created_at', { ascending: false });

      if (error) {
        showMessage(error.message, 'error');
        return;
      }

      const { data: openReports, error: reportsError } = await client
        .from('reports')
        .select('listing_id')
        .is('resolved_at', null);

      if (reportsError) {
        showMessage(reportsError.message, 'error');
        return;
      }

      const openReportsMap = new Map();
      if (openReports) {
        openReports.forEach((report) => {
          openReportsMap.set(report.listing_id, (openReportsMap.get(report.listing_id) || 0) + 1);
        });
      }

      container.textContent = '';

      if (!listings || listings.length === 0) {
        const emptyMsg = document.createElement('p');
        emptyMsg.className = 'card-desc';
        emptyMsg.textContent = statusFilter ? 'No listings with this status.' : 'No listings yet.';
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
      ['Course', 'Title', 'Seller', 'Status', 'Verified', 'Open reports', 'Action'].forEach((headingText) => {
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

      listings.forEach((listing) => {
        const tr = document.createElement('tr');

        const tdCourse = document.createElement('td');
        tdCourse.textContent = listing.course_code;

        const tdTitle = document.createElement('td');
        tdTitle.textContent = (listing.syllabus_books && listing.syllabus_books.title) || '—';

        const tdSeller = document.createElement('td');
        tdSeller.textContent = (listing.seller && listing.seller.full_name) || '—';

        const tdStatus = document.createElement('td');
        tdStatus.textContent = listing.status;

        const tdVerified = document.createElement('td');
        tdVerified.textContent = listing.edition_verified === true ? 'Yes' : 'No';

        const tdOpenReports = document.createElement('td');
        tdOpenReports.textContent = openReportsMap.get(listing.listing_id) || 0;

        const tdAction = document.createElement('td');

        if (listing.status === 'removed') {
          const restoreBtn = document.createElement('button');
          restoreBtn.type = 'button';
          restoreBtn.textContent = 'Restore';
          restoreBtn.className = 'btn-primary';
          restoreBtn.style.width = 'auto';
          restoreBtn.style.marginTop = '0';
          restoreBtn.style.padding = '0.4rem 0.9rem';
          restoreBtn.style.fontSize = '0.85rem';

          restoreBtn.addEventListener('click', async () => {
            clearMessage();
            restoreBtn.disabled = true;

            try {
              const { error } = await client.rpc('restore_listing', {
                p_listing_id: listing.listing_id
              });

              if (error) {
                if ((error.message || '').includes('RESTORE_NOT_ALLOWED')) {
                  showMessage('Only a listing removed by the library can be restored.', 'error');
                  await loadListings(true);
                } else {
                  showMessage(error.message, 'error');
                }
                if (restoreBtn.isConnected) {
                  restoreBtn.disabled = false;
                }
                return;
              }

              showMessage('Listing restored.', 'success');
              await loadListings(true);
            } catch (err) {
              showMessage(err.message || 'An unexpected error occurred.', 'error');
              if (restoreBtn.isConnected) {
                restoreBtn.disabled = false;
              }
            }
          });

          tdAction.appendChild(restoreBtn);
        } else {
          const reasonInput = document.createElement('input');
          reasonInput.type = 'text';
          reasonInput.placeholder = 'Reason';
          reasonInput.className = 'reason-input';

          const removeBtn = document.createElement('button');
          removeBtn.type = 'button';
          removeBtn.textContent = 'Remove';
          removeBtn.className = 'btn-primary';
          removeBtn.style.width = 'auto';
          removeBtn.style.marginTop = '0';
          removeBtn.style.padding = '0.4rem 0.9rem';
          removeBtn.style.fontSize = '0.85rem';

          removeBtn.addEventListener('click', async () => {
            clearMessage();
            const reason = reasonInput.value.trim();
            if (!reason) {
              showMessage('Please give a reason.', 'error');
              return;
            }

            removeBtn.disabled = true;

            try {
              const { error: rpcError } = await client.rpc('remove_listing', {
                p_listing_id: listing.listing_id,
                p_reason: reason
              });

              if (rpcError) {
                const errMsg = rpcError.message || 'Failed to remove listing.';
                if (errMsg.includes('LISTING_ALREADY_REMOVED')) {
                  showMessage('This listing is already removed.', 'error');
                  await loadListings(true);
                } else if (errMsg.includes('REASON_REQUIRED')) {
                  showMessage('Please give a reason.', 'error');
                } else {
                  showMessage(errMsg, 'error');
                }
                if (removeBtn.isConnected) {
                  removeBtn.disabled = false;
                }
                return;
              }

              showMessage('Listing removed.', 'success');
              await loadListings(true);
            } catch (err) {
              showMessage(err.message || 'An unexpected error occurred.', 'error');
              if (removeBtn.isConnected) {
                removeBtn.disabled = false;
              }
            }
          });

          tdAction.appendChild(reasonInput);
          tdAction.appendChild(removeBtn);
        }

        [tdCourse, tdTitle, tdSeller, tdStatus, tdVerified, tdOpenReports, tdAction].forEach((td) => {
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
      showMessage(err.message || 'Failed to load listings.', 'error');
    }
  }

  const statusFilterEl = document.getElementById('status-filter');
  if (statusFilterEl) {
    statusFilterEl.addEventListener('change', () => {
      loadListings(false);
    });
  }

  await loadListings(false);
});
