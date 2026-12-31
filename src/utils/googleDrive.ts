export const GOOGLE_DRIVE_EXPORT_ENABLED = false;

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const DRIVE_EXPORT_FOLDER_NAME = 'XStage Exports';

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

export type DriveErrorCode =
  | 'unconfigured'
  | 'cancelled'
  | 'popup_blocked'
  | 'script_load'
  | 'auth'
  | 'network'
  | 'api';

export class DriveError extends Error {
  code: DriveErrorCode;
  status?: number;

  constructor(code: DriveErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'DriveError';
    this.code = code;
    this.status = status;
  }
}

export interface DriveUploadFileResult {
  id: string;
  name: string;
  webViewLink: string;
}

export interface DriveBatchResult {
  files: DriveUploadFileResult[];
  folderId: string;
  folderUrl: string;
  primaryLink: string;
}

// Strictly in-memory session state (NEVER persisted to localStorage or sessionStorage)
let runtimeClientId: string | null = null;
let cachedToken: { token: string; expiresAt: number } | null = null;
let cachedFolder: { id: string; webViewLink: string } | null = null;

type Listener = () => void;
const listeners = new Set<Listener>();

function emitChange() {
  listeners.forEach((fn) => fn());
}

export function subscribeDriveState(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getActiveDriveClientId(): string {
  if (runtimeClientId && runtimeClientId.trim()) {
    return runtimeClientId.trim();
  }
  const viteId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  if (viteId && viteId.trim()) {
    return viteId.trim();
  }
  return '';
}

export function setRuntimeDriveClientId(id: string | null): void {
  const cleaned = id ? id.trim() : null;
  if (cleaned !== runtimeClientId) {
    runtimeClientId = cleaned;
    clearDriveSessionMemory();
  }
}

export function isDriveConnected(): boolean {
  return Boolean(cachedToken && Date.now() < cachedToken.expiresAt - 15_000);
}

function clearTokenMemory(): void {
  cachedToken = null;
  emitChange();
}

function clearDriveSessionMemory(): void {
  cachedToken = null;
  cachedFolder = null;
  emitChange();
}

/**
 * Ensures Google Identity Services (GIS) is loaded lazily if the async script tag
 * hasn't finished downloading yet.
 */
async function ensureGisLoaded(): Promise<void> {
  if (!GOOGLE_DRIVE_EXPORT_ENABLED) {
    throw new DriveError('unconfigured', 'Google Drive export is currently disabled');
  }
  if (typeof window === 'undefined') {
    throw new DriveError('script_load', 'Google Drive requires a browser environment');
  }
  if (window.google?.accounts?.oauth2?.initTokenClient) {
    return;
  }

  let script = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_SRC}"]`);
  if (!script) {
    script = document.createElement('script');
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  await new Promise<void>((resolve, reject) => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      if (window.google?.accounts?.oauth2?.initTokenClient) {
        window.clearInterval(timer);
        resolve();
        return;
      }
      if (Date.now() - start > 10_000) {
        window.clearInterval(timer);
        reject(new DriveError('script_load', 'Could not load Google Sign-In script'));
      }
    }, 100);
  });
}

function requestFreshAccessToken(clientId: string, promptMode: '' | 'consent' = ''): Promise<string> {
  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2?.initTokenClient) {
      reject(new DriveError('script_load', 'Google Sign-In is unavailable'));
      return;
    }

    let settled = false;
    const finishError = (err: DriveError) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    try {
      const tokenClient = oauth2.initTokenClient({
        client_id: clientId,
        scope: DRIVE_SCOPE,
        callback: (response) => {
          if (settled) return;
          if (response.error) {
            const isCancel =
              response.error === 'access_denied' || response.error === 'interaction_required';
            finishError(
              new DriveError(
                isCancel ? 'cancelled' : 'auth',
                isCancel
                  ? 'Drive sign-in cancelled'
                  : response.error_description || 'Drive authorization failed'
              )
            );
            return;
          }
          if (!response.access_token) {
            finishError(new DriveError('auth', 'No access token returned'));
            return;
          }
          const ttlSeconds = Math.max(60, Number(response.expires_in) || 3500);
          cachedToken = {
            token: response.access_token,
            expiresAt: Date.now() + ttlSeconds * 1000,
          };
          settled = true;
          emitChange();
          resolve(response.access_token);
        },
        error_callback: (err) => {
          const type = err?.type || '';
          if (type === 'popup_closed') {
            finishError(new DriveError('cancelled', 'Drive sign-in cancelled'));
          } else if (type === 'popup_failed_to_open') {
            finishError(
              new DriveError('popup_blocked', 'Pop-up blocked — allow pop-ups and retry')
            );
          } else {
            finishError(new DriveError('auth', err?.message || 'Drive sign-in cancelled'));
          }
        },
      });

      tokenClient.requestAccessToken({ prompt: promptMode });
    } catch {
      finishError(new DriveError('auth', 'Could not start Google Drive sign-in'));
    }
  });
}

async function getValidAccessToken(forceRefresh = false): Promise<string> {
  const clientId = getActiveDriveClientId();
  if (!clientId) {
    throw new DriveError('unconfigured', 'Google Drive Client ID is not configured');
  }

  if (!forceRefresh && cachedToken && Date.now() < cachedToken.expiresAt - 15_000) {
    return cachedToken.token;
  }

  await ensureGisLoaded();
  return requestFreshAccessToken(clientId, forceRefresh ? 'consent' : '');
}

/**
 * Revokes the current in-memory Drive token and clears cached folder metadata.
 */
export function disconnectDrive(): void {
  const activeToken = cachedToken?.token;
  clearDriveSessionMemory();
  if (activeToken && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(activeToken, () => {
        // Revoked silently
      });
    } catch {
      // Ignore revoke network errors after clearing local memory
    }
  }
}

async function driveFetch(
  url: string,
  buildInit: (token: string) => RequestInit,
  allowRetry = true
): Promise<Response> {
  const token = await getValidAccessToken(false);
  let res: Response;
  try {
    res = await fetch(url, buildInit(token));
  } catch {
    throw new DriveError('network', 'Network error while reaching Google Drive');
  }

  if (res.status === 401 && allowRetry) {
    clearTokenMemory();
    const freshToken = await getValidAccessToken(true);
    try {
      return await fetch(url, buildInit(freshToken));
    } catch {
      throw new DriveError('network', 'Network error while reaching Google Drive');
    }
  }

  return res;
}

async function ensureExportFolder(
  forceRecreate = false
): Promise<{ id: string; webViewLink: string }> {
  if (!forceRecreate && cachedFolder) {
    return cachedFolder;
  }

  const query = `name='${DRIVE_EXPORT_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const searchUrl = `${DRIVE_FILES_URL}?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)&pageSize=1`;

  const searchRes = await driveFetch(searchUrl, (token) => ({
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }));

  if (!searchRes.ok) {
    throw new DriveError('api', 'Could not look up XStage Exports folder', searchRes.status);
  }

  const searchData = (await searchRes.json()) as {
    files?: { id?: string; webViewLink?: string }[];
  };
  const existing = searchData.files?.[0];
  if (existing?.id) {
    cachedFolder = {
      id: existing.id,
      webViewLink: existing.webViewLink || `https://drive.google.com/drive/folders/${existing.id}`,
    };
    return cachedFolder;
  }

  const createRes = await driveFetch(`${DRIVE_FILES_URL}?fields=id,name,webViewLink`, (token) => ({
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: DRIVE_EXPORT_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  }));

  if (!createRes.ok) {
    throw new DriveError('api', 'Could not create XStage Exports folder', createRes.status);
  }

  const created = (await createRes.json()) as { id: string; webViewLink?: string };
  cachedFolder = {
    id: created.id,
    webViewLink: created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`,
  };
  return cachedFolder;
}

/**
 * Pure binary multipart/related upload (zero base64 inflation).
 */
async function uploadMultipartPng(
  blob: Blob,
  filename: string,
  folderId: string
): Promise<DriveUploadFileResult> {
  const boundary = `xstage_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const metadata = {
    name: filename,
    mimeType: 'image/png',
    parents: [folderId],
  };

  const body = new Blob([
    `--${boundary}\r\n`,
    'Content-Type: application/json; charset=UTF-8\r\n\r\n',
    JSON.stringify(metadata),
    `\r\n--${boundary}\r\n`,
    'Content-Type: image/png\r\n\r\n',
    blob,
    `\r\n--${boundary}--`,
  ]);

  const url = `${DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id,name,webViewLink`;
  const res = await driveFetch(url, (token) => ({
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  }));

  if (res.status === 404) {
    throw new DriveError('api', 'Target folder missing', 404);
  }
  if (!res.ok) {
    throw new DriveError('api', `Upload failed (${res.status})`, res.status);
  }

  const data = (await res.json()) as { id: string; name?: string; webViewLink?: string };
  return {
    id: data.id,
    name: data.name || filename,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
  };
}

export async function saveBlobsToGoogleDrive(
  items: { blob: Blob; filename: string }[],
  onProgress?: (completed: number, total: number) => void
): Promise<DriveBatchResult> {
  if (!GOOGLE_DRIVE_EXPORT_ENABLED) {
    throw new DriveError('unconfigured', 'Google Drive export is currently disabled');
  }
  if (items.length === 0) {
    throw new DriveError('api', 'No files to upload');
  }

  // Acquire token once up front (reuses in-memory cached token when valid)
  await getValidAccessToken(false);

  let folder = await ensureExportFolder(false);
  const uploaded: DriveUploadFileResult[] = [];

  for (let i = 0; i < items.length; i++) {
    onProgress?.(i + 1, items.length);
    try {
      const result = await uploadMultipartPng(items[i].blob, items[i].filename, folder.id);
      uploaded.push(result);
    } catch (err) {
      // If cached folder was deleted externally, recreate once and retry this file
      if (err instanceof DriveError && err.status === 404 && i === 0) {
        cachedFolder = null;
        folder = await ensureExportFolder(true);
        const result = await uploadMultipartPng(items[i].blob, items[i].filename, folder.id);
        uploaded.push(result);
      } else {
        throw err;
      }
    }
  }

  return {
    files: uploaded,
    folderId: folder.id,
    folderUrl: folder.webViewLink,
    primaryLink: uploaded.length === 1 ? uploaded[0].webViewLink : folder.webViewLink,
  };
}
