import {LeakPhoto} from '../types/leak';

export function extractDriveFileIdFromUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  const match =
    trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return match?.[1];
}

function getImageContentKey(url?: string): string {
  const raw = (url || '').trim();
  if (!raw) return '';
  if (raw.startsWith('data:image/')) {
    // Fast deterministic signature using length + head + middle + tail of base64 data
    const commaIdx = raw.indexOf(',');
    const payload = commaIdx >= 0 ? raw.slice(commaIdx + 1) : raw;
    const len = payload.length;
    const midStart = Math.max(0, Math.floor(len / 2) - 48);
    return `data:${len}:${payload.slice(0, 96)}:${payload.slice(midStart, midStart + 96)}:${payload.slice(-96)}`;
  }
  const driveId = extractDriveFileIdFromUrl(raw);
  if (driveId) return `drive:${driveId}`;
  return `url:${raw}`;
}

/**
 * Deduplicates an array of LeakPhoto items by:
 * 1) driveFileId (or file ID extracted from driveUrl / url)
 * 2) exact image content signature (data URL fingerprint or URL)
 * 3) photo id
 * When merging duplicates, prefers keeping richer metadata (local data: URL, driveFileId, driveUrl, non-empty caption).
 */
export function dedupePhotos(photos: LeakPhoto[] = []): LeakPhoto[] {
  const result: LeakPhoto[] = [];
  const byDriveId = new Map<string, number>();
  const byContentKey = new Map<string, number>();
  const byId = new Map<string, number>();

  for (const rawPhoto of photos) {
    if (!rawPhoto || typeof rawPhoto !== 'object') continue;
    const url = (rawPhoto.url || '').trim();
    const driveUrl = (rawPhoto.driveUrl || '').trim();
    const driveFileId =
      (rawPhoto.driveFileId || '').trim() ||
      extractDriveFileIdFromUrl(driveUrl) ||
      extractDriveFileIdFromUrl(url);

    if (!url && !driveUrl && !driveFileId) continue;

    const normalized: LeakPhoto = {
      ...rawPhoto,
      url:
        url ||
        (driveFileId
          ? `https://drive.google.com/thumbnail?id=${driveFileId}&sz=w1000`
          : driveUrl),
      ...(driveFileId ? {driveFileId} : {}),
      ...(driveUrl ? {driveUrl} : {}),
    };

    const contentKey = getImageContentKey(normalized.url);
    const idKey = (normalized.id || '').trim();

    let existingIdx: number | undefined;
    if (driveFileId && byDriveId.has(driveFileId)) {
      existingIdx = byDriveId.get(driveFileId);
    } else if (contentKey && byContentKey.has(contentKey)) {
      existingIdx = byContentKey.get(contentKey);
    } else if (idKey && byId.has(idKey)) {
      existingIdx = byId.get(idKey);
    }

    if (existingIdx !== undefined) {
      const existing = result[existingIdx];
      const mergedUrl = existing.url.startsWith('data:image/')
        ? existing.url
        : normalized.url.startsWith('data:image/')
          ? normalized.url
          : existing.url || normalized.url;
      result[existingIdx] = {
        ...existing,
        url: mergedUrl,
        driveFileId: existing.driveFileId || normalized.driveFileId,
        driveUrl: existing.driveUrl || normalized.driveUrl,
        caption: existing.caption || normalized.caption,
        stage: existing.stage || normalized.stage,
      };
      if (driveFileId) byDriveId.set(driveFileId, existingIdx);
      if (contentKey) byContentKey.set(contentKey, existingIdx);
      if (idKey) byId.set(idKey, existingIdx);
      continue;
    }

    const nextIdx = result.length;
    result.push(normalized);
    if (driveFileId) byDriveId.set(driveFileId, nextIdx);
    if (contentKey) byContentKey.set(contentKey, nextIdx);
    if (idKey) byId.set(idKey, nextIdx);
  }

  return result;
}

/**
 * Merges Drive-backed photos from Google Sheets with local cached photos
 * without losing newly added remote Drive photos or dropping unuploaded local photos,
 * and ensures zero duplicates.
 */
export function mergeDriveAndLocalPhotos(
  drivePhotos: LeakPhoto[],
  localPhotos: LeakPhoto[] = []
): LeakPhoto[] {
  const cleanDrive = dedupePhotos(drivePhotos);
  const cleanLocal = dedupePhotos(localPhotos);

  if (cleanDrive.length === 0) {
    // Keep only local photos that haven't been synced to Drive yet;
    // previously Drive-backed photos not present in the Sheet were removed remotely.
    const pendingLocal = cleanLocal.filter(
      (p) => !p.driveFileId && !p.driveUrl
    );
    return dedupePhotos(pendingLocal);
  }

  const localByDriveId = new Map<string, LeakPhoto>();
  for (const lp of cleanLocal) {
    if (lp.driveFileId) {
      localByDriveId.set(lp.driveFileId, lp);
    }
  }

  const merged: LeakPhoto[] = cleanDrive.map((dp, idx) => {
    const matchedByDrive = dp.driveFileId
      ? localByDriveId.get(dp.driveFileId)
      : undefined;
    const matchedFallback =
      !matchedByDrive &&
      cleanLocal[idx] &&
      !cleanLocal[idx].driveFileId &&
      !cleanLocal[idx].driveUrl
        ? cleanLocal[idx]
        : undefined;
    const localMatch = matchedByDrive || matchedFallback;
    if (!localMatch) return dp;

    return {
      ...localMatch,
      id: localMatch.id || dp.id,
      url: localMatch.url.startsWith('data:image/')
        ? localMatch.url
        : dp.url || localMatch.url,
      driveFileId: dp.driveFileId || localMatch.driveFileId,
      driveUrl: dp.driveUrl || localMatch.driveUrl,
      caption:
        localMatch.caption && localMatch.caption !== 'ภาพจาก Google Drive'
          ? localMatch.caption
          : dp.caption,
    };
  });

  // Preserve any local photos still waiting to be uploaded to Drive
  const usedLocalIds = new Set(merged.map((m) => m.id));
  for (const lp of cleanLocal) {
    if (!lp.driveFileId && !lp.driveUrl && !usedLocalIds.has(lp.id)) {
      merged.push(lp);
    }
  }

  return dedupePhotos(merged);
}

export function getPhotoCandidateUrls(photo: LeakPhoto): string[] {
  const urls: string[] = [];
  const pushUnique = (u?: string) => {
    if (u && !urls.includes(u)) urls.push(u);
  };

  pushUnique(photo.url);
  const driveId =
    photo.driveFileId ||
    extractDriveFileIdFromUrl(photo.driveUrl) ||
    extractDriveFileIdFromUrl(photo.url);

  if (driveId) {
    pushUnique(`https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`);
    pushUnique(`https://lh3.googleusercontent.com/d/${driveId}=w1200`);
    pushUnique(`https://drive.google.com/uc?export=view&id=${driveId}`);
  }

  return urls;
}
