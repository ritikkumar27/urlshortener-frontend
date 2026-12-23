export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface DashboardLink {
  id: string;
  shortCode: string;
  originalUrl: string;
  isActive: boolean;
  createdAt: string;
  title?: string;
  description?: string;
  expiresAt?: string;
  shortUrl?: string;
}

export function buildProductionCsp(apiUrl?: string): string {
  let apiOrigin = 'http://localhost:3000';
  if (apiUrl) {
    try {
      apiOrigin = new URL(apiUrl).origin;
    } catch {
      // Keep safe default if URL cannot be parsed at build time
    }
  }

  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    `connect-src 'self' ${apiOrigin}`,
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

export function showToast(
  container: HTMLElement | null,
  message: string,
  type: ToastType = 'info',
): void {
  if (!container) return;

  const alertDiv = document.createElement('div');
  alertDiv.className = `alert alert-${type} shadow-lg transition-opacity duration-300`;

  const span = document.createElement('span');
  span.textContent = message;
  alertDiv.appendChild(span);

  container.appendChild(alertDiv);
  setTimeout(() => {
    alertDiv.style.opacity = '0';
    setTimeout(() => alertDiv.remove(), 300);
  }, 3000);
}

export function sanitizeSafeHref(rawUrl: string, fallback = '#'): string {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Reject malformed URLs
  }

  return fallback;
}

export function createLinkRow(link: DashboardLink): HTMLTableRowElement {
  const row = document.createElement('tr');
  const safeShortUrl = sanitizeSafeHref(
    link.shortUrl || `/${link.shortCode}`,
    `/${encodeURIComponent(link.shortCode)}`,
  );

  // 1. Short Code Cell
  const codeCell = document.createElement('td');
  const anchor = document.createElement('a');
  anchor.setAttribute('href', safeShortUrl);
  anchor.setAttribute('target', '_blank');
  anchor.setAttribute('rel', 'noopener noreferrer');
  anchor.className = 'link link-primary font-medium text-lg';
  anchor.textContent = `/${link.shortCode}`;
  codeCell.appendChild(anchor);
  row.appendChild(codeCell);

  // 2. Original URL Cell
  const urlCell = document.createElement('td');
  urlCell.className = 'max-w-[200px] sm:max-w-xs truncate text-base-content/80';
  urlCell.setAttribute('title', link.originalUrl);
  urlCell.textContent = link.originalUrl;
  row.appendChild(urlCell);

  // 3. Status Cell
  const statusCell = document.createElement('td');
  const badge = document.createElement('div');
  badge.className = `badge ${link.isActive ? 'badge-success' : 'badge-error'} badge-sm text-white`;
  badge.textContent = link.isActive ? 'Active' : 'Inactive';
  statusCell.appendChild(badge);
  row.appendChild(statusCell);

  // 4. Created At Cell
  const dateCell = document.createElement('td');
  dateCell.className = 'text-sm text-base-content/70';
  dateCell.textContent = new Date(link.createdAt).toLocaleDateString();
  row.appendChild(dateCell);

  // 5. Actions Cell
  const actionsCell = document.createElement('td');
  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'flex gap-2';

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'btn btn-sm btn-secondary copy-btn';
  copyBtn.dataset.url = safeShortUrl;
  copyBtn.textContent = 'Copy';

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'btn btn-sm btn-info edit-btn';
  editBtn.dataset.id = link.id;
  editBtn.dataset.title = link.title || '';
  editBtn.dataset.description = link.description || '';
  editBtn.dataset.expires = link.expiresAt || '';
  editBtn.dataset.active = String(link.isActive);
  editBtn.textContent = 'Edit';

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'btn btn-sm btn-error delete-btn';
  deleteBtn.dataset.id = link.id;
  deleteBtn.textContent = 'Delete';

  actionsWrap.append(copyBtn, editBtn, deleteBtn);
  actionsCell.appendChild(actionsWrap);
  row.appendChild(actionsCell);

  return row;
}
