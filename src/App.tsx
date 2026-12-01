import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {User} from 'firebase/auth';
import {
  BookOpen,
  CloudUpload,
  Code2,
  Crosshair,
  ExternalLink,
  HardDrive,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Table2,
} from 'lucide-react';
import {
  buildYearMonthOptions,
  DMA_OPTIONS,
  extractIsoDate,
  extractYearMonth,
  formatPipeSpec,
  LeakPhoto,
  LeakPoint,
  LeakSeverity,
  parsePipeSpec,
  SEVERITY_ORDER,
  TECHNICIAN_TEAM_OPTIONS,
} from './types/leak';
import {
  deleteLeakById,
  ensureUniqueLeaks,
  haveLeaksChanged,
  loadLeaks,
  saveAllLeaks,
  upsertLeak,
} from './utils/storage';
import {
  getAccessToken,
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
} from './utils/googleAuth';
import {
  DEFAULT_DRIVE_FOLDER_ID,
  DEFAULT_DRIVE_FOLDER_URL,
  findSpreadsheetInDrive,
  uploadPendingPhotosForLeaks,
} from './utils/googleDrive';
import {
  fetchSpreadsheetMeta,
  leakToSheetRow,
  readSheetValues,
  SHEET_HEADERS,
  sheetRowsToLeaks,
  SpreadsheetMeta,
  writeSheetValues,
} from './utils/googleSheets';
import {
  AppsScriptConnectionInfo,
  fetchLeaksViaAppsScript,
  getSavedAppsScriptUrl,
  isValidAppsScriptUrl,
  saveAppsScriptUrl,
  syncLeaksViaAppsScript,
} from './utils/appsScript';
import {
  fetchServerLeaks,
  publishRealtimeMutation,
  RealtimeMutationPayload,
  subscribeRealtimeSync,
} from './utils/realtimeSync';
import {dedupePhotos} from './utils/photoUtils';
import {DashboardSummarySection} from './components/DashboardSummarySection';
import {LeakMapWorkspace} from './components/LeakMapWorkspace';
import {LeakDrawer} from './components/LeakDrawer';
import {LeakTableView} from './components/LeakTableView';
import {ReportExportModal} from './components/ReportExportModal';
import {GoogleSheetsModal} from './components/GoogleSheetsModal';
import {PhotoLightbox} from './components/PhotoLightbox';
import {AdminLoginModal} from './components/AdminLoginModal';
import {AppTheme, HeaderQuickControls} from './components/HeaderQuickControls';
import {LandingPage} from './components/LandingPage';
import {UserManualModal} from './components/UserManualModal';

const SHEET_PREF_KEY = 'hydropin_sheet_pref_v1';
const THEME_PREF_KEY = 'hydropin_theme_v1';
const APP_LOGO_SRC = '/assets/aistudio/_________________________2e00b14d.png';

type ActiveView = 'map' | 'table';

function normalizeLeakPhotos(leak: LeakPoint): LeakPoint {
  return {
    ...leak,
    photos: dedupePhotos(leak.photos || []),
  };
}

export default function App() {
  const [leaks, setLeaks] = useState<LeakPoint[]>([]);

  // Pre-entry landing page & Day/Night theme
  const [showLanding, setShowLanding] = useState(true);
  const [theme, setTheme] = useState<AppTheme>(() => {
    try {
      return localStorage.getItem(THEME_PREF_KEY) === 'night' ? 'night' : 'day';
    } catch {
      return 'day';
    }
  });

  // Admin auth state held strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginReason, setLoginReason] = useState<string | null>(null);
  const pendingAuthActionRef = useRef<'pin_new' | 'open_new' | null>(null);
  const isAdmin = Boolean(adminToken);

  const [activeView, setActiveView] = useState<ActiveView>('map');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDma, setSelectedDma] = useState<string>('all');
  const [selectedTechnician, setSelectedTechnician] = useState<string>('all');
  const [tableDateFrom, setTableDateFrom] = useState<string>('');
  const [tableDateTo, setTableDateTo] = useState<string>('');
  const [tableMonthFrom, setTableMonthFrom] = useState<string>('');
  const [tableMonthTo, setTableMonthTo] = useState<string>('');
  const [selectedSeverities, setSelectedSeverities] = useState<LeakSeverity[]>(
    () => [...SEVERITY_ORDER]
  );

  // Drawer & map picking state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingLeak, setEditingLeak] = useState<LeakPoint | null>(null);
  const [pickedCoords, setPickedCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [isPickingLocation, setIsPickingLocation] = useState(false);
  const [pickingReason, setPickingReason] = useState<'new' | 'edit'>('new');
  const [pendingDraft, setPendingDraft] = useState<LeakPoint | null>(null);

  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    seq: number;
  } | null>(null);
  const [fitBoundsSeq, setFitBoundsSeq] = useState(0);

  const [reportOpen, setReportOpen] = useState(false);
  const [sheetsOpen, setSheetsOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualAutoDownload, setManualAutoDownload] = useState(false);

  // Google Sheets OAuth & Sync State
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [connectedSheet, setConnectedSheet] = useState<SpreadsheetMeta | null>(
    () => {
      try {
        const raw = localStorage.getItem(SHEET_PREF_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            meta: SpreadsheetMeta;
            tab: string;
          };
          return parsed.meta || null;
        }
      } catch {
        // ignore
      }
      return null;
    }
  );
  const [activeSheetTab, setActiveSheetTab] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(SHEET_PREF_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          meta: SpreadsheetMeta;
          tab: string;
        };
        return parsed.tab || 'Sheet1';
      }
    } catch {
      // ignore
    }
    return 'Sheet1';
  });

  // Apps Script Web App auto-sync state
  const [appsScriptUrl, setAppsScriptUrl] = useState<string>(() =>
    getSavedAppsScriptUrl()
  );
  const [appsScriptInfo, setAppsScriptInfo] =
    useState<AppsScriptConnectionInfo | null>(null);

  const [pendingSheetSync, setPendingSheetSync] = useState<{
    leaksSnapshot: LeakPoint[];
    reason: string;
    driveOnly?: boolean;
  } | null>(null);
  const [isSyncingSheet, setIsSyncingSheet] = useState(false);
  const [isAutoConnecting, setIsAutoConnecting] = useState(false);
  const [sheetToast, setSheetToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [lightbox, setLightbox] = useState<{
    photos: LeakPhoto[];
    index: number;
    title: string;
  } | null>(null);

  const mapSectionRef = useRef<HTMLDivElement>(null);
  const leaksRef = useRef<LeakPoint[]>([]);
  const syncVersionRef = useRef<number>(0);
  const appsScriptRunningRef = useRef(false);
  const appsScriptQueuedReasonRef = useRef<string | null>(null);
  const lastLocalMutationAtRef = useRef<number>(0);
  const sheetRefreshRunningRef = useRef(false);
  const lastSheetPollAtRef = useRef<number>(0);
  useEffect(() => {
    leaksRef.current = leaks;
  }, [leaks]);

  // Sync Day/Night theme class on <html> and meta theme-color
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'night');
    try {
      localStorage.setItem(THEME_PREF_KEY, theme);
    } catch {
      // ignore
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'night' ? '#0B1D3A' : '#0A4DA2'
      );
    }
  }, [theme]);

  // Force User mode back to map if not admin
  useEffect(() => {
    if (!isAdmin) {
      if (activeView !== 'map') setActiveView('map');
      setSelectedSeverities((prev) =>
        prev.length === 1 && prev[0] === 'resolved'
          ? [...SEVERITY_ORDER]
          : prev
      );
      if (reportOpen) setReportOpen(false);
      if (sheetsOpen) setSheetsOpen(false);
    }
  }, [isAdmin, activeView, reportOpen, sheetsOpen]);

  // Firebase Auth listener for Google Workspace OAuth
  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
      },
      (user) => {
        setGoogleUser(user);
        setAccessToken(getAccessToken());
      }
    );
    return () => unsubscribe();
  }, []);

  // Subscribe to real-time updates from all open web pages/tabs/devices
  useEffect(() => {
    const applyRemoteSync = (payload: RealtimeMutationPayload) => {
      if (typeof payload.version === 'number' && payload.version > 0) {
        if (payload.version <= syncVersionRef.current) return;
        syncVersionRef.current = payload.version;
      }

      if (payload.action === 'upsert' && payload.leak) {
        const incoming = normalizeLeakPhotos(payload.leak);
        setLeaks((prev) => {
          const exists = prev.some((x) => x.id === incoming.id);
          const next = ensureUniqueLeaks(
            exists
              ? prev.map((x) => (x.id === incoming.id ? incoming : x))
              : [incoming, ...prev]
          );
          leaksRef.current = next;
          return next;
        });
        void upsertLeak(incoming);
      } else if (payload.action === 'delete' && payload.id) {
        const deletedId = payload.id;
        setLeaks((prev) => {
          const next = prev.filter((x) => x.id !== deletedId);
          leaksRef.current = next;
          return next;
        });
        setSelectedId((prev) => (prev === deletedId ? null : prev));
        void deleteLeakById(deletedId);
      } else if (
        payload.action === 'replace' &&
        Array.isArray(payload.leaks)
      ) {
        const nextList = ensureUniqueLeaks(
          payload.leaks.map(normalizeLeakPhotos)
        );
        leaksRef.current = nextList;
        setLeaks(nextList);
        void saveAllLeaks(nextList);
      }

      if (!payload.silent && payload.reason) {
        setSheetToast({
          type: 'success',
          text: `อัปเดตข้อมูลล่าสุดทันที: ${payload.reason}`,
        });
        setTimeout(() => setSheetToast(null), 3500);
      }
    };

    return subscribeRealtimeSync({
      getLocalVersion: () => syncVersionRef.current,
      onSyncEvent: applyRemoteSync,
    });
  }, []);

  // Load persisted leaks, prefer authoritative live server state if already hydrated, & pull from Apps Script
  useEffect(() => {
    let active = true;
    loadLeaks().then(async (loadedItems) => {
      if (!active) return;
      const items = ensureUniqueLeaks(loadedItems.map(normalizeLeakPhotos));
      setLeaks(items);
      leaksRef.current = items;

      const srv = await fetchServerLeaks();
      if (!active) return;
      const serverLeaks = ensureUniqueLeaks(
        (srv.leaks || []).map(normalizeLeakPhotos)
      );
      if (srv.ok && srv.version > 0 && serverLeaks.length > 0) {
        syncVersionRef.current = srv.version;
        leaksRef.current = serverLeaks;
        setLeaks(serverLeaks);
        setFitBoundsSeq((s) => s + 1);
        await saveAllLeaks(serverLeaks);
      }

      const initialScriptUrl = getSavedAppsScriptUrl();
      if (isValidAppsScriptUrl(initialScriptUrl)) {
        setIsAutoConnecting(true);
        try {
          const baseItems =
            srv.ok && srv.version > 0 && serverLeaks.length > 0
              ? serverLeaks
              : items;
          const res = await fetchLeaksViaAppsScript(
            initialScriptUrl,
            baseItems
          );
          if (!active) return;
          setAppsScriptInfo(res.info);

          const cleanScriptLeaks = ensureUniqueLeaks(
            res.leaks.map(normalizeLeakPhotos)
          );

          // If server wasn't seeded yet, hydrate from Apps Script and seed server for all clients.
          // If server WAS already hydrated (e.g. mobile Shared URL container vs desktop Dev URL container),
          // reconcile immediately whenever Google Sheet contains newer/added/edited leaks.
          if (srv.version === 0 && cleanScriptLeaks.length > 0) {
            await saveAllLeaks(cleanScriptLeaks);
            if (!active) return;
            leaksRef.current = cleanScriptLeaks;
            setLeaks(cleanScriptLeaks);
            setFitBoundsSeq((s) => s + 1);
            const ver = await publishRealtimeMutation({
              action: 'seed_if_empty',
              leaks: cleanScriptLeaks,
              reason: 'โหลดข้อมูลจาก Google Sheet',
              silent: true,
            });
            if (ver) syncVersionRef.current = ver;
          } else if (
            cleanScriptLeaks.length > 0 &&
            Date.now() - lastLocalMutationAtRef.current > 8000 &&
            haveLeaksChanged(baseItems, cleanScriptLeaks)
          ) {
            await saveAllLeaks(cleanScriptLeaks);
            if (!active) return;
            leaksRef.current = cleanScriptLeaks;
            setLeaks(cleanScriptLeaks);
            setFitBoundsSeq((s) => s + 1);
            const ver = await publishRealtimeMutation({
              action: 'replace',
              leaks: cleanScriptLeaks,
              reason: 'อัปเดตข้อมูลล่าสุดจาก Google Sheet',
              silent: true,
            });
            if (ver) {
              syncVersionRef.current = Math.max(syncVersionRef.current, ver);
            }
          }
        } catch (err) {
          if (!active) return;
          setSheetToast({
            type: 'error',
            text:
              err instanceof Error
                ? `ไม่สามารถดึงข้อมูลอัตโนมัติจาก Apps Script: ${err.message}`
                : 'ไม่สามารถดึงข้อมูลอัตโนมัติจาก Apps Script ได้',
          });
        } finally {
          if (active) setIsAutoConnecting(false);
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const openLoginPrompt = useCallback(
    (reason: string | null, nextAction: 'pin_new' | 'open_new' | null = null) => {
      pendingAuthActionRef.current = nextAction;
      setLoginReason(reason);
      setLoginModalOpen(true);
    },
    []
  );

  const handleAdminLoginSuccess = useCallback(
    (token: string, username: string) => {
      setAdminToken(token);
      setAdminUsername(username);
      setLoginModalOpen(false);
      setLoginReason(null);
      setShowLanding(false);

      const pendingAction = pendingAuthActionRef.current;
      pendingAuthActionRef.current = null;
      if (pendingAction === 'pin_new') {
        setActiveView('map');
        setDrawerOpen(false);
        setPendingDraft(null);
        setEditingLeak(null);
        setPickingReason('new');
        setIsPickingLocation(true);
        setTimeout(() => {
          mapSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }, 120);
      } else if (pendingAction === 'open_new') {
        setEditingLeak(null);
        setPendingDraft(null);
        setPickedCoords(null);
        setIsPickingLocation(false);
        setDrawerOpen(true);
      }

      setSheetToast({
        type: 'success',
        text: `เข้าสู่ระบบ Admin (${username}) เรียบร้อยแล้ว`,
      });
      setTimeout(() => setSheetToast(null), 3500);
    },
    []
  );

  const handleAdminLogout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {method: 'POST'});
    } catch {
      // ignore network error on logout
    }
    setAdminToken(null);
    setAdminUsername(null);
    setActiveView('map');
    setSelectedSeverities((prev) =>
      prev.length === 1 && prev[0] === 'resolved' ? [...SEVERITY_ORDER] : prev
    );
    setReportOpen(false);
    setSheetsOpen(false);
  }, []);

  const persistSheetPref = useCallback(
    (meta: SpreadsheetMeta | null, tab: string) => {
      if (!meta) {
        localStorage.removeItem(SHEET_PREF_KEY);
        return;
      }
      localStorage.setItem(SHEET_PREF_KEY, JSON.stringify({meta, tab}));
    },
    []
  );

  const handleConnectSheet = useCallback(
    (meta: SpreadsheetMeta, tabName: string) => {
      setConnectedSheet(meta);
      setActiveSheetTab(tabName);
      persistSheetPref(meta, tabName);
    },
    [persistSheetPref]
  );

  const handleSelectTab = useCallback(
    (tabName: string) => {
      setActiveSheetTab(tabName);
      persistSheetPref(connectedSheet, tabName);
    },
    [connectedSheet, persistSheetPref]
  );

  const handleGoogleSignIn = useCallback(async () => {
    const res = await googleSignIn();
    setGoogleUser(res.user);
    setAccessToken(res.accessToken);

    setIsAutoConnecting(true);
    try {
      const found = await findSpreadsheetInDrive(
        DEFAULT_DRIVE_FOLDER_ID,
        res.accessToken
      );
      if (found) {
        const meta = await fetchSpreadsheetMeta(found.id, res.accessToken);
        const preferredTab = meta.sheetTitles.includes(activeSheetTab)
          ? activeSheetTab
          : meta.sheetTitles[0] || 'Sheet1';
        handleConnectSheet(meta, preferredTab);

        const values = await readSheetValues(
          meta.spreadsheetId,
          preferredTab,
          res.accessToken
        );
        const parsed = ensureUniqueLeaks(
          sheetRowsToLeaks(values, leaksRef.current)
        );
        if (parsed.length > 0) {
          await saveAllLeaks(parsed);
          leaksRef.current = parsed;
          setLeaks(parsed);
          const ver = await publishRealtimeMutation({
            action: 'replace',
            leaks: parsed,
            reason: `ซิงค์ข้อมูลจาก Google Sheet "${meta.title}"`,
            silent: true,
          });
          if (ver) syncVersionRef.current = Math.max(syncVersionRef.current, ver);
          setSheetToast({
            type: 'success',
            text: `เชื่อมต่อ Google Drive และไฟล์ "${meta.title}" อัตโนมัติแล้ว (โหลด ${parsed.length} รายการ)`,
          });
        } else {
          setSheetToast({
            type: 'success',
            text: `เชื่อมต่อ Google Drive และไฟล์ "${meta.title}" อัตโนมัติแล้ว`,
          });
        }
      } else {
        setSheetToast({
          type: 'success',
          text: 'เชื่อมต่อโฟลเดอร์ Google Drive อัตโนมัติแล้ว (ยังไม่พบไฟล์สเปรดชีต LEAK — สร้างหรือเลือกไฟล์ได้ในเมนูเชื่อมต่อ)',
        });
      }
    } catch (err) {
      setSheetToast({
        type: 'error',
        text:
          err instanceof Error
            ? `เข้าสู่ระบบสำเร็จ แต่เชื่อมข้อมูลอัตโนมัติไม่สมบูรณ์: ${err.message}`
            : 'เข้าสู่ระบบสำเร็จ แต่ไม่สามารถค้นหาไฟล์ใน Google Drive ได้',
      });
    } finally {
      setIsAutoConnecting(false);
    }
  }, [activeSheetTab, handleConnectSheet]);

  const handleGoogleSignOut = useCallback(async () => {
    await googleSignOut();
    setGoogleUser(null);
    setAccessToken(null);
    setPendingSheetSync(null);
  }, []);

  const handleConfirmSheetSync = useCallback(async () => {
    if (!pendingSheetSync || !accessToken) return;
    setIsSyncingSheet(true);
    setSheetToast(null);
    try {
      let workingLeaks = pendingSheetSync.leaksSnapshot;
      let uploadedCount = 0;

      const hasPendingPhotos = workingLeaks.some((l) =>
        l.photos.some((p) => !p.driveFileId || !p.driveUrl)
      );

      if (hasPendingPhotos) {
        const uploadRes = await uploadPendingPhotosForLeaks(
          workingLeaks,
          DEFAULT_DRIVE_FOLDER_ID,
          accessToken
        );
        workingLeaks = uploadRes.updatedLeaks;
        uploadedCount = uploadRes.uploadedCount;
        await saveAllLeaks(workingLeaks);
        leaksRef.current = workingLeaks;
        setLeaks(workingLeaks);
        const ver = await publishRealtimeMutation({
          action: 'replace',
          leaks: workingLeaks,
          reason: pendingSheetSync.reason,
          silent: true,
        });
        if (ver) syncVersionRef.current = Math.max(syncVersionRef.current, ver);
      }

      if (connectedSheet && !pendingSheetSync.driveOnly) {
        const rows = [SHEET_HEADERS, ...workingLeaks.map(leakToSheetRow)];
        await writeSheetValues(
          connectedSheet.spreadsheetId,
          activeSheetTab,
          rows,
          accessToken
        );
      }

      setPendingSheetSync(null);
      setSheetToast({
        type: 'success',
        text:
          connectedSheet && !pendingSheetSync.driveOnly
            ? `${
                uploadedCount > 0
                  ? `อัปโหลดรูป ${uploadedCount} ภาพลง Drive และ`
                  : ''
              }ซิงค์ข้อมูล ${workingLeaks.length} รายการลง Google Sheet "${
                connectedSheet.title
              }" สำเร็จ`
            : `อัปโหลดรูปภาพ ${uploadedCount} ภาพลงโฟลเดอร์ Google Drive สำเร็จ`,
      });
      setTimeout(() => setSheetToast(null), 4500);
    } catch (err) {
      setSheetToast({
        type: 'error',
        text:
          err instanceof Error
            ? `ซิงค์ไม่สำเร็จ: ${err.message}`
            : 'ไม่สามารถอัปโหลดรูปหรืออัปเดต Google Sheet ได้',
      });
    } finally {
      setIsSyncingSheet(false);
    }
  }, [pendingSheetSync, connectedSheet, activeSheetTab, accessToken]);

  const runAppsScriptSync = useCallback(
    async (_targetLeaks: LeakPoint[], reason: string) => {
      if (!isValidAppsScriptUrl(appsScriptUrl)) return;
      if (appsScriptRunningRef.current) {
        appsScriptQueuedReasonRef.current = reason;
        return;
      }

      appsScriptRunningRef.current = true;
      setIsSyncingSheet(true);
      setSheetToast(null);
      try {
        let currentReason: string | null = reason;
        while (currentReason) {
          const activeReason = currentReason;
          appsScriptQueuedReasonRef.current = null;
          const snapshot = leaksRef.current.map(normalizeLeakPhotos);
          const res = await syncLeaksViaAppsScript(appsScriptUrl, snapshot);

          // Preserve any concurrent real-time updates while attaching uploaded Drive links
          const drivePhotoByLeakId = new Map(
            res.updatedLeaks.map((item) => [
              item.id,
              dedupePhotos(item.photos || []),
            ])
          );
          const mergedLeaks = ensureUniqueLeaks(
            leaksRef.current.map((current) => {
              const syncedPhotos = drivePhotoByLeakId.get(current.id);
              if (!syncedPhotos) return normalizeLeakPhotos(current);
              const nextPhotos = dedupePhotos(
                (current.photos || []).map((p) => {
                  if (p.driveFileId && p.driveUrl) return p;
                  const match = syncedPhotos.find((sp) => sp.id === p.id);
                  return match
                    ? {
                        ...p,
                        driveFileId: match.driveFileId || p.driveFileId,
                        driveUrl: match.driveUrl || p.driveUrl,
                      }
                    : p;
                })
              );
              return {...current, photos: nextPhotos};
            })
          );

          await saveAllLeaks(mergedLeaks);
          leaksRef.current = mergedLeaks;
          setLeaks(mergedLeaks);
          setAppsScriptInfo(res.info);
          lastLocalMutationAtRef.current = Date.now();

          if (res.uploadedCount > 0) {
            const ver = await publishRealtimeMutation({
              action: 'replace',
              leaks: mergedLeaks,
              reason: activeReason,
              silent: true,
            });
            if (ver) {
              syncVersionRef.current = Math.max(syncVersionRef.current, ver);
            }
          }

          setSheetToast({
            type: 'success',
            text: `${activeReason}: ${
              res.uploadedCount > 0
                ? `อัปโหลดรูป ${res.uploadedCount} ภาพลง Drive และ`
                : ''
            }ซิงค์ข้อมูล ${mergedLeaks.length} รายการลง Google Sheet "${res.info.sheetTitle}" อัตโนมัติแล้ว`,
          });
          setTimeout(() => setSheetToast(null), 5000);

          currentReason = appsScriptQueuedReasonRef.current;
        }
      } catch (err) {
        setSheetToast({
          type: 'error',
          text:
            err instanceof Error
              ? `ซิงค์อัตโนมัติผ่าน Apps Script ไม่สำเร็จ: ${err.message}`
              : 'ซิงค์อัตโนมัติผ่าน Apps Script ไม่สำเร็จ',
        });
      } finally {
        lastLocalMutationAtRef.current = Date.now();
        appsScriptRunningRef.current = false;
        setIsSyncingSheet(false);
      }
    },
    [appsScriptUrl]
  );

  // User screen hides resolved leaks; Admin sees all leaks
  const roleScopedLeaks = useMemo(() => {
    if (isAdmin) return leaks;
    return leaks.filter((item) => item.severity !== 'resolved');
  }, [leaks, isAdmin]);

  const dmas = useMemo(() => {
    const set = new Set<string>();
    for (const item of roleScopedLeaks) {
      if (item.dma) set.add(item.dma);
    }
    return Array.from(set).sort();
  }, [roleScopedLeaks]);

  const allDmaOptions = useMemo(
    () => Array.from(new Set([...DMA_OPTIONS, ...dmas])).sort(),
    [dmas]
  );

  const allTechnicianOptions = useMemo(() => {
    const set = new Set<string>(TECHNICIAN_TEAM_OPTIONS);
    for (const item of roleScopedLeaks) {
      const t = (item.technician || '').trim();
      if (t && t !== 'ยังไม่ได้มอบหมาย') set.add(t);
    }
    return Array.from(set);
  }, [roleScopedLeaks]);

  const monthOptions = useMemo(
    () => buildYearMonthOptions(roleScopedLeaks),
    [roleScopedLeaks]
  );

  const dmaScopedLeaks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const normSelectedDma = selectedDma.trim().toUpperCase();
    return roleScopedLeaks.filter((item) => {
      if (
        selectedDma !== 'all' &&
        (item.dma || '').trim().toUpperCase() !== normSelectedDma
      ) {
        return false;
      }
      if (selectedTechnician === '__unassigned__') {
        const t = (item.technician || '').trim();
        if (t && t !== 'ยังไม่ได้มอบหมาย') return false;
      } else if (
        selectedTechnician !== 'all' &&
        (item.technician || '').trim() !== selectedTechnician
      ) {
        return false;
      }
      if (!q) return true;
      const {pipeType, pipeSize} = parsePipeSpec(
        item.pipeSpec,
        item.pipeType,
        item.pipeSize
      );
      return (
        item.dma.toLowerCase().includes(q) ||
        item.no.toLowerCase().includes(q) ||
        item.repairMethod.toLowerCase().includes(q) ||
        item.locationName.toLowerCase().includes(q) ||
        item.technician.toLowerCase().includes(q) ||
        pipeType.toLowerCase().includes(q) ||
        pipeSize.toLowerCase().includes(q) ||
        item.pipeSpec.toLowerCase().includes(q) ||
        (item.reportDate || '').toLowerCase().includes(q)
      );
    });
  }, [roleScopedLeaks, searchQuery, selectedDma, selectedTechnician]);

  const filteredLeaks = useMemo(() => {
    const activeSet = new Set(selectedSeverities);
    return dmaScopedLeaks.filter((item) => activeSet.has(item.severity));
  }, [dmaScopedLeaks, selectedSeverities]);

  const tableFilteredLeaks = useMemo(() => {
    if (!tableDateFrom && !tableDateTo && !tableMonthFrom && !tableMonthTo) {
      return filteredLeaks;
    }
    const minDate =
      tableDateFrom && tableDateTo && tableDateFrom > tableDateTo
        ? tableDateTo
        : tableDateFrom;
    const maxDate =
      tableDateFrom && tableDateTo && tableDateFrom > tableDateTo
        ? tableDateFrom
        : tableDateTo;
    const minYm =
      tableMonthFrom && tableMonthTo && tableMonthFrom > tableMonthTo
        ? tableMonthTo
        : tableMonthFrom;
    const maxYm =
      tableMonthFrom && tableMonthTo && tableMonthFrom > tableMonthTo
        ? tableMonthFrom
        : tableMonthTo;
    return filteredLeaks.filter((item) => {
      if (minDate || maxDate) {
        const iso = extractIsoDate(
          item.reportDate,
          item.reportedAt || item.updatedAt
        );
        if (!iso) return false;
        if (minDate && iso < minDate) return false;
        if (maxDate && iso > maxDate) return false;
      }
      if (minYm || maxYm) {
        const ym = extractYearMonth(
          item.reportDate,
          item.reportedAt || item.updatedAt
        );
        if (!ym) return false;
        if (minYm && ym < minYm) return false;
        if (maxYm && ym > maxYm) return false;
      }
      return true;
    });
  }, [
    filteredLeaks,
    tableDateFrom,
    tableDateTo,
    tableMonthFrom,
    tableMonthTo,
  ]);

  // Stats computed from filteredLeaks so selecting a severity displays only that severity
  const stats = useMemo(() => {
    let low = 0;
    let moderate = 0;
    let critical = 0;
    let resolved = 0;
    for (const item of filteredLeaks) {
      if (item.severity === 'low') low++;
      else if (item.severity === 'moderate') moderate++;
      else if (item.severity === 'critical') critical++;
      else resolved++;
    }
    return {
      total: filteredLeaks.length,
      low,
      moderate,
      critical,
      resolved,
    };
  }, [filteredLeaks]);

  const tableStats = useMemo(() => {
    let low = 0;
    let moderate = 0;
    let critical = 0;
    let resolved = 0;
    for (const item of tableFilteredLeaks) {
      if (item.severity === 'low') low++;
      else if (item.severity === 'moderate') moderate++;
      else if (item.severity === 'critical') critical++;
      else resolved++;
    }
    return {
      total: tableFilteredLeaks.length,
      low,
      moderate,
      critical,
      resolved,
    };
  }, [tableFilteredLeaks]);

  const refreshSheetSilently = useCallback(
    async (notifyOnChange = false) => {
      try {
        const srv = await fetchServerLeaks();
        const serverLeaks = ensureUniqueLeaks(
          (srv.leaks || []).map(normalizeLeakPhotos)
        );
        if (srv.ok && srv.version > syncVersionRef.current) {
          syncVersionRef.current = srv.version;
          leaksRef.current = serverLeaks;
          setLeaks(serverLeaks);
          await saveAllLeaks(serverLeaks);
          if (notifyOnChange) {
            setSheetToast({
              type: 'success',
              text: `อัปเดตข้อมูลล่าสุดทันที (${serverLeaks.length} รายการ)`,
            });
            setTimeout(() => setSheetToast(null), 3500);
          }
          return;
        }

        if (isValidAppsScriptUrl(appsScriptUrl)) {
          if (
            appsScriptRunningRef.current ||
            sheetRefreshRunningRef.current ||
            Date.now() - lastLocalMutationAtRef.current < 8000
          ) {
            return;
          }
          sheetRefreshRunningRef.current = true;
          try {
            const res = await fetchLeaksViaAppsScript(
              appsScriptUrl,
              leaksRef.current
            );
            setAppsScriptInfo(res.info);
            const cleanScriptLeaks = ensureUniqueLeaks(
              res.leaks.map(normalizeLeakPhotos)
            );
            if (
              cleanScriptLeaks.length > 0 &&
              !appsScriptRunningRef.current &&
              Date.now() - lastLocalMutationAtRef.current >= 8000 &&
              haveLeaksChanged(leaksRef.current, cleanScriptLeaks)
            ) {
              await saveAllLeaks(cleanScriptLeaks);
              leaksRef.current = cleanScriptLeaks;
              setLeaks(cleanScriptLeaks);
              const ver = await publishRealtimeMutation({
                action: 'replace',
                leaks: cleanScriptLeaks,
                reason: 'อัปเดตข้อมูลล่าสุดจากระบบกลาง',
                silent: true,
              });
              if (ver) {
                syncVersionRef.current = Math.max(syncVersionRef.current, ver);
              }
              if (notifyOnChange) {
                setSheetToast({
                  type: 'success',
                  text: `อัปเดตข้อมูลล่าสุดทันที (${cleanScriptLeaks.length} รายการ)`,
                });
                setTimeout(() => setSheetToast(null), 3500);
              }
            }
          } finally {
            sheetRefreshRunningRef.current = false;
          }
          return;
        }

        if (srv.ok && srv.version > 0) {
          return;
        }

        if (connectedSheet && accessToken) {
          const values = await readSheetValues(
            connectedSheet.spreadsheetId,
            activeSheetTab,
            accessToken
          );
          const parsed = ensureUniqueLeaks(
            sheetRowsToLeaks(values, leaksRef.current)
          );
          if (parsed.length > 0 && haveLeaksChanged(leaksRef.current, parsed)) {
            await saveAllLeaks(parsed);
            leaksRef.current = parsed;
            setLeaks(parsed);
          }
        }
      } catch {
        // keep local leaks if background sheet refresh fails
      }
    },
    [appsScriptUrl, connectedSheet, accessToken, activeSheetTab]
  );

  // Keep mobile and separate app origins (dev preview vs shared mobile URL) continuously synced via Apps Script
  useEffect(() => {
    if (!isValidAppsScriptUrl(appsScriptUrl)) return;

    const triggerSync = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastSheetPollAtRef.current < 1500) return;
      lastSheetPollAtRef.current = now;
      void refreshSheetSilently(true);
    };

    const timer = window.setInterval(triggerSync, 6000);
    window.addEventListener('focus', triggerSync);
    window.addEventListener('online', triggerSync);
    window.addEventListener('pageshow', triggerSync);
    document.addEventListener('visibilitychange', triggerSync);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', triggerSync);
      window.removeEventListener('online', triggerSync);
      window.removeEventListener('pageshow', triggerSync);
      document.removeEventListener('visibilitychange', triggerSync);
    };
  }, [appsScriptUrl, refreshSheetSilently]);

  const panToLocation = useCallback(
    (lat: number, lng: number, zoom?: number) => {
      setFocusTarget((prev) => ({
        lat,
        lng,
        zoom,
        seq: (prev?.seq ?? 0) + 1,
      }));
    },
    []
  );

  const handleDmaChange = useCallback(
    (nextDma: string) => {
      setSelectedDma(nextDma);
      setFitBoundsSeq((s) => s + 1);
      if (nextDma === 'all') {
        return;
      }
      const norm = nextDma.trim().toUpperCase();
      const matches = roleScopedLeaks.filter(
        (l) => (l.dma || '').trim().toUpperCase() === norm
      );
      setSelectedId((prev) =>
        prev && matches.some((m) => m.id === prev) ? prev : null
      );
    },
    [roleScopedLeaks]
  );

  const handleTechnicianChange = useCallback((nextTech: string) => {
    setSelectedTechnician(nextTech);
    setFitBoundsSeq((s) => s + 1);
  }, []);

  const handleResetAllFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedDma('all');
    setSelectedTechnician('all');
    setTableDateFrom('');
    setTableDateTo('');
    setTableMonthFrom('');
    setTableMonthTo('');
    setSelectedSeverities([...SEVERITY_ORDER]);
    setFitBoundsSeq((s) => s + 1);
  }, []);

  const handleSeveritiesChange = useCallback((nextSeverities: LeakSeverity[]) => {
    setSelectedSeverities(nextSeverities);
    setFitBoundsSeq((s) => s + 1);
  }, []);

  const scrollToMap = useCallback(() => {
    mapSectionRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
  }, []);

  const handleSaveLeak = useCallback(
    async (saved: LeakPoint) => {
      const base = leaksRef.current;
      const existing = base.find((x) => x.id === saved.id);

      // Unauthenticated users may update pipeType, pipeSize, severity, repairMethod and photos on existing leaks
      if (!isAdmin && !existing) {
        openLoginPrompt('กรุณาเข้าสู่ระบบ Admin ก่อนลงจุดรั่วท่อประปาใหม่', 'open_new');
        return;
      }

      const cleanSavedPhotos = dedupePhotos(saved.photos || []);
      const finalLeak: LeakPoint =
        !isAdmin && existing
          ? {
              ...existing,
              pipeType: saved.pipeType,
              pipeSize: saved.pipeSize,
              pipeSpec: formatPipeSpec(saved.pipeType, saved.pipeSize),
              severity: saved.severity,
              repairMethod: saved.repairMethod,
              photos: cleanSavedPhotos,
              updatedAt: saved.updatedAt || new Date().toISOString(),
            }
          : {
              ...saved,
              photos: cleanSavedPhotos,
            };

      lastLocalMutationAtRef.current = Date.now();
      const exists = Boolean(existing);
      const nextLeaks = ensureUniqueLeaks(
        exists
          ? base.map((x) => (x.id === finalLeak.id ? finalLeak : x))
          : [finalLeak, ...base]
      );
      leaksRef.current = nextLeaks;
      setLeaks(nextLeaks);
      setDrawerOpen(false);
      setEditingLeak(null);
      setPendingDraft(null);
      setPickedCoords(null);
      setIsPickingLocation(false);

      if (!isAdmin && finalLeak.severity === 'resolved') {
        setSelectedId(null);
        setSheetToast({
          type: 'success',
          text: `บันทึก ${finalLeak.dma} · NO.${finalLeak.no} เรียบร้อยแล้ว`,
        });
        setTimeout(() => setSheetToast(null), 4500);
      } else {
        setSelectedId(finalLeak.id);
        if (finalLeak.lat !== null && finalLeak.lng !== null) {
          setActiveView('map');
          panToLocation(finalLeak.lat, finalLeak.lng, 16);
        }
      }

      const reason = exists
        ? isAdmin
          ? `แก้ไขรายการ ${finalLeak.dma} · NO.${finalLeak.no}`
          : `บันทึกผลซ่อม/ภาพถ่าย ${finalLeak.dma} · NO.${finalLeak.no}`
        : `เพิ่มรายการใหม่ ${finalLeak.dma} · NO.${finalLeak.no}`;

      const [, ver] = await Promise.all([
        upsertLeak(finalLeak),
        publishRealtimeMutation({
          action: 'upsert',
          leak: finalLeak,
          reason,
        }),
      ]);
      if (ver) {
        syncVersionRef.current = Math.max(syncVersionRef.current, ver);
      }

      if (isValidAppsScriptUrl(appsScriptUrl)) {
        void runAppsScriptSync(nextLeaks, reason);
        return;
      }

      const hasPendingPhotos = finalLeak.photos.some(
        (p) => !p.driveFileId || !p.driveUrl
      );

      if (isAdmin && connectedSheet && accessToken) {
        setPendingSheetSync({
          leaksSnapshot: nextLeaks,
          reason,
        });
      } else if (isAdmin && accessToken && hasPendingPhotos) {
        setPendingSheetSync({
          leaksSnapshot: nextLeaks,
          reason: `อัปโหลดภาพถ่าย ${finalLeak.dma} · NO.${finalLeak.no} ขึ้น Google Drive`,
          driveOnly: true,
        });
      }
    },
    [
      isAdmin,
      openLoginPrompt,
      panToLocation,
      appsScriptUrl,
      runAppsScriptSync,
      connectedSheet,
      accessToken,
    ]
  );

  const handleDeleteLeak = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      lastLocalMutationAtRef.current = Date.now();
      const target = leaksRef.current.find((x) => x.id === id);
      const nextLeaks = leaksRef.current.filter((x) => x.id !== id);
      leaksRef.current = nextLeaks;
      setLeaks(nextLeaks);
      setSelectedId((prev) => (prev === id ? null : prev));
      setDrawerOpen(false);
      setEditingLeak(null);

      const reason = target
        ? `ลบรายการ ${target.dma} · NO.${target.no}`
        : 'ลบรายการจุดแตกรั่ว';

      const [, ver] = await Promise.all([
        deleteLeakById(id),
        publishRealtimeMutation({
          action: 'delete',
          id,
          reason,
          authToken: adminToken,
        }),
      ]);
      if (ver) {
        syncVersionRef.current = Math.max(syncVersionRef.current, ver);
      }

      if (isValidAppsScriptUrl(appsScriptUrl)) {
        void runAppsScriptSync(nextLeaks, reason);
        return;
      }

      if (connectedSheet && accessToken) {
        setPendingSheetSync({
          leaksSnapshot: nextLeaks,
          reason,
        });
      }
    },
    [
      isAdmin,
      adminToken,
      appsScriptUrl,
      runAppsScriptSync,
      connectedSheet,
      accessToken,
    ]
  );

  const handleUpdatePosition = useCallback(
    async (id: string, lat: number, lng: number) => {
      if (!isAdmin) return;
      const target = leaksRef.current.find((x) => x.id === id);
      if (!target) return;
      lastLocalMutationAtRef.current = Date.now();
      const updated: LeakPoint = {
        ...target,
        lat,
        lng,
        updatedAt: new Date().toISOString(),
      };
      const nextLeaks = leaksRef.current.map((x) =>
        x.id === id ? updated : x
      );
      leaksRef.current = nextLeaks;
      setLeaks(nextLeaks);

      const reason = `ย้ายพิกัดจุดรั่ว ${updated.dma} · NO.${updated.no}`;
      const [, ver] = await Promise.all([
        upsertLeak(updated),
        publishRealtimeMutation({
          action: 'upsert',
          leak: updated,
          reason,
        }),
      ]);
      if (ver) {
        syncVersionRef.current = Math.max(syncVersionRef.current, ver);
      }

      if (isValidAppsScriptUrl(appsScriptUrl)) {
        void runAppsScriptSync(nextLeaks, reason);
        return;
      }

      if (isAdmin && connectedSheet && accessToken) {
        setPendingSheetSync({
          leaksSnapshot: nextLeaks,
          reason,
        });
      }
    },
    [
      isAdmin,
      appsScriptUrl,
      runAppsScriptSync,
      connectedSheet,
      accessToken,
    ]
  );

  const handleOpenNew = useCallback(() => {
    if (!isAdmin) {
      openLoginPrompt(
        'กรุณาเข้าสู่ระบบ Admin ก่อนลงจุดรั่วท่อประปาใหม่',
        'open_new'
      );
      return;
    }
    setEditingLeak(null);
    setPendingDraft(null);
    setPickedCoords(null);
    setIsPickingLocation(false);
    setDrawerOpen(true);
    void refreshSheetSilently();
  }, [isAdmin, openLoginPrompt, refreshSheetSilently]);

  const handleOpenEdit = useCallback((leak: LeakPoint) => {
    setEditingLeak(leak);
    setPendingDraft(null);
    setPickedCoords(
      leak.lat !== null && leak.lng !== null
        ? {lat: leak.lat, lng: leak.lng}
        : null
    );
    setIsPickingLocation(false);
    setDrawerOpen(true);
  }, []);

  const handleStartPickNew = useCallback(() => {
    if (!isAdmin) {
      openLoginPrompt(
        'กรุณาเข้าสู่ระบบ Admin ก่อนปักหมุดแจ้งจุดรั่ว',
        'pin_new'
      );
      return;
    }
    setActiveView('map');
    setDrawerOpen(false);
    setPendingDraft(null);
    setEditingLeak(null);
    setPickingReason('new');
    setIsPickingLocation(true);
    void refreshSheetSilently();
    setTimeout(() => scrollToMap(), 60);
  }, [isAdmin, openLoginPrompt, scrollToMap, refreshSheetSilently]);

  const handleRequestMapPickFromDrawer = useCallback(
    (draft: LeakPoint) => {
      if (!isAdmin) {
        openLoginPrompt('กรุณาเข้าสู่ระบบ Admin ก่อนแก้ไขพิกัดบนแผนที่');
        return;
      }
      setPendingDraft(draft);
      setEditingLeak(draft);
      setDrawerOpen(false);
      setActiveView('map');
      setPickingReason('edit');
      setIsPickingLocation(true);
      setTimeout(() => scrollToMap(), 60);
    },
    [isAdmin, openLoginPrompt, scrollToMap]
  );

  const handlePinFromList = useCallback(
    (leak: LeakPoint) => {
      if (!isAdmin) {
        openLoginPrompt('กรุณาเข้าสู่ระบบ Admin ก่อนกำหนดพิกัดบนแผนที่');
        return;
      }
      setPendingDraft(leak);
      setEditingLeak(leak);
      setActiveView('map');
      setPickingReason('edit');
      setIsPickingLocation(true);
      setTimeout(() => scrollToMap(), 60);
    },
    [isAdmin, openLoginPrompt, scrollToMap]
  );

  const handlePickMapLocation = useCallback(
    (lat: number, lng: number) => {
      setPickedCoords({lat, lng});
      setIsPickingLocation(false);
      if (pendingDraft) {
        setEditingLeak({...pendingDraft, lat, lng});
      }
      setDrawerOpen(true);
    },
    [pendingDraft]
  );

  const handleFocusLeak = useCallback(
    (leak: LeakPoint) => {
      setSelectedId(leak.id);
      setActiveView('map');
      if (leak.lat !== null && leak.lng !== null) {
        panToLocation(leak.lat, leak.lng, 16);
        setTimeout(() => scrollToMap(), 60);
      } else {
        handleOpenEdit(leak);
      }
    },
    [panToLocation, handleOpenEdit, scrollToMap]
  );

  const handleImportFromSheet = useCallback(async (loaded: LeakPoint[]) => {
    const cleanLoaded = ensureUniqueLeaks(loaded.map(normalizeLeakPhotos));
    await saveAllLeaks(cleanLoaded);
    leaksRef.current = cleanLoaded;
    setLeaks(cleanLoaded);
    const ver = await publishRealtimeMutation({
      action: 'replace',
      leaks: cleanLoaded,
      reason: 'นำเข้าข้อมูลจาก Google Sheet',
    });
    if (ver) syncVersionRef.current = Math.max(syncVersionRef.current, ver);
  }, []);

  const handleLeaksUpdated = useCallback(async (updated: LeakPoint[]) => {
    const cleanUpdated = ensureUniqueLeaks(updated.map(normalizeLeakPhotos));
    await saveAllLeaks(cleanUpdated);
    leaksRef.current = cleanUpdated;
    setLeaks(cleanUpdated);
    const ver = await publishRealtimeMutation({
      action: 'replace',
      leaks: cleanUpdated,
      reason: 'อัปเดตข้อมูลและภาพถ่ายจาก Google Sheet',
    });
    if (ver) syncVersionRef.current = Math.max(syncVersionRef.current, ver);
  }, []);

  const pendingSyncPhotoCount = useMemo(() => {
    if (!pendingSheetSync) return 0;
    let count = 0;
    for (const item of pendingSheetSync.leaksSnapshot) {
      for (const p of item.photos) {
        if (!p.driveFileId || !p.driveUrl) count++;
      }
    }
    return count;
  }, [pendingSheetSync]);

  const landingCriticalCount = useMemo(
    () =>
      roleScopedLeaks.filter((item) => item.severity === 'critical').length,
    [roleScopedLeaks]
  );

  return (
    <>
      {showLanding ? (
        <LandingPage
          theme={theme}
          onChangeTheme={setTheme}
          totalActiveLeaks={roleScopedLeaks.length}
          criticalCount={landingCriticalCount}
          isAdmin={isAdmin}
          adminUsername={adminUsername}
          onEnterMain={() => setShowLanding(false)}
          onEnterAndPin={() => {
            if (!isAdmin) {
              openLoginPrompt(
                'กรุณาเข้าสู่ระบบ Admin ก่อนปักหมุดแจ้งจุดรั่ว',
                'pin_new'
              );
              return;
            }
            setShowLanding(false);
            handleStartPickNew();
          }}
          onOpenAdminLogin={() => openLoginPrompt(null, null)}
          onOpenManual={(autoDownload) => {
            setManualAutoDownload(Boolean(autoDownload));
            setManualOpen(true);
          }}
        />
      ) : (
          <div className="min-h-dvh flex flex-col bg-[#F0F5FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-x-hidden">

          {/* Top Bar */}
          <header className="h-14 md:h-16 bg-gradient-to-r from-[#0A4DA2] via-[#1267C9] to-[#1A7FE2] dark:from-[#0B1D3A] dark:via-[#0F2A54] dark:to-[#13386E] text-white px-2.5 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-2 md:gap-4 sticky top-0 z-30 shrink-0 shadow-sm">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveView('map');
              }}
              className="inline-flex items-center gap-1.5 sm:gap-2 text-[13px] sm:text-base font-bold tracking-tight text-white min-w-0"
            >
              <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white p-0.5 flex items-center justify-center shadow-xs shrink-0">
                <img
                  src={APP_LOGO_SRC}
                  alt="โลโก้รายการจุดแตกรั่ว กปภ.สาขากำแพงเพชร"
                  className="w-full h-full object-contain"
                />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block sm:inline text-[12px] sm:text-sm lg:text-base font-bold tracking-tight truncate">
                  รายการจุดแตกรั่ว{' '}
                </span>
                <span className="block sm:inline text-[10px] sm:text-sm lg:text-base font-semibold sm:font-bold text-sky-100 sm:text-white tracking-tight truncate">
                  กปภ.สาขากำแพงเพชร
                </span>
              </span>
            </a>

            {/* Desktop Navigation */}
            <nav
              className="hidden md:flex items-center gap-2 sm:gap-3 text-sm font-medium"
              aria-label="เมนูหลัก"
            >
              <button
                type="button"
                onClick={() => setActiveView('map')}
                className={`px-3.5 py-1.5 rounded-full transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'map'
                    ? 'bg-white text-[#0A4DA2] font-semibold shadow-xs'
                    : 'text-white/90 hover:text-white hover:bg-white/10'
                }`}
              >
                แผนที่จุดรั่ว
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveView('table')}
                  className={`px-3.5 py-1.5 rounded-full transition-colors whitespace-nowrap shrink-0 ${
                    activeView === 'table'
                      ? 'bg-white text-[#0A4DA2] font-semibold shadow-xs'
                      : 'text-white/90 hover:text-white hover:bg-white/10'
                  }`}
                >
                  ตารางรายการ DMA
                </button>
              )}
            </nav>

            {/* Right Header Controls */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <HeaderQuickControls
                theme={theme}
                onChangeTheme={setTheme}
                compactOnMobile
              />

              <button
                type="button"
                onClick={() => {
                  setManualAutoDownload(false);
                  setManualOpen(true);
                }}
                title="เปิดอ่าน / ดาวน์โหลดคู่มือการใช้งาน (PDF)"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white text-[11px] md:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">คู่มือ PDF</span>
              </button>

              <button
                type="button"
                onClick={handleOpenNew}
                title={
                  isAdmin
                    ? 'ลงจุดรั่วท่อประปาใหม่'
                    : 'กรุณาเข้าสู่ระบบ Admin ก่อนแจ้งจุดรั่ว'
                }
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 md:px-4 md:py-2 rounded-full bg-white text-[#0A4DA2] text-[11px] md:text-xs font-semibold hover:bg-sky-50 shadow-xs transition-colors whitespace-nowrap shrink-0"
              >
                {isAdmin ? (
                  <Plus className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 text-amber-600" />
                )}
                <span className="md:hidden">แจ้งจุดรั่ว</span>
                <span className="hidden md:inline">ลงจุดรั่วท่อประปาใหม่</span>
              </button>

              {/* Admin Login/Logout hidden completely on mobile */}
              {isAdmin ? (
                <div className="hidden md:flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-300/40 text-xs font-medium text-white">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-200" />
                    <span>{adminUsername || 'admin'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleAdminLogout()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>ออกจากระบบ</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => openLoginPrompt(null, null)}
                  className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>เข้าสู่ระบบ Admin</span>
                </button>
              )}
            </div>
          </header>

        {/* Explicit User Confirmation Bar before Mutating Google Drive / Sheets (Admin desktop only) */}
        {isAdmin &&
          pendingSheetSync &&
          accessToken &&
          (connectedSheet || pendingSheetSync.driveOnly) && (
            <div className="hidden md:block bg-emerald-50 border-b border-emerald-200 px-4 sm:px-6 py-3 z-20">
              <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs text-emerald-950">
                  <CloudUpload className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    {pendingSheetSync.driveOnly ? (
                      <>
                        ยืนยันอัปโหลดรูปภาพที่เพิ่มใหม่ (
                        <strong className="tabular-nums">
                          {pendingSyncPhotoCount}
                        </strong>{' '}
                        ภาพ) ไปยังโฟลเดอร์ Google Drive?
                      </>
                    ) : (
                      <>
                        ยืนยันการ
                        {pendingSyncPhotoCount > 0
                          ? `อัปโหลดรูป ${pendingSyncPhotoCount} ภาพขึ้น Drive และ`
                          : ''}
                        อัปเดตข้อมูล ({pendingSheetSync.reason}) ลงใน Google
                        Sheet <strong>{connectedSheet?.title}</strong> (แท็บ{' '}
                        <span className="font-mono">{activeSheetTab}</span>)
                        จำนวน{' '}
                        <strong className="tabular-nums">
                          {pendingSheetSync.leaksSnapshot.length}
                        </strong>{' '}
                        รายการ?
                      </>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSyncingSheet}
                    onClick={() => setPendingSheetSync(null)}
                    className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={isSyncingSheet}
                    onClick={handleConfirmSheetSync}
                    className="px-4 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-60"
                  >
                    {isSyncingSheet
                      ? 'กำลังบันทึก...'
                      : pendingSheetSync.driveOnly
                        ? 'ยืนยันอัปโหลดรูปขึ้น Drive'
                        : pendingSyncPhotoCount > 0
                          ? 'ยืนยันอัปโหลดรูป & อัปเดต Google Sheet'
                          : 'ยืนยันอัปเดต Google Sheet'}
                  </button>
                </div>
              </div>
            </div>
          )}

        {/* Sync / Status Feedback Toast */}
        {sheetToast && (
          <div
            className={`px-3 sm:px-6 py-2.5 text-xs border-b ${
              sheetToast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
              <span>{sheetToast.text}</span>
              <button
                type="button"
                onClick={() => setSheetToast(null)}
                className="underline text-[11px] shrink-0"
              >
                ปิด
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace */}
        <main className="flex-1 flex flex-col">
          {activeView === 'map' || !isAdmin ? (
            <div className="max-w-7xl w-full mx-auto px-2.5 sm:px-6 py-2.5 sm:py-5 space-y-2.5 sm:space-y-5">
              {/* Hero Blue Banner */}
              <section
                aria-label="หัวข้อระบบบริหารจัดการจุดแตกรั่ว"
                className="rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#0A4999] via-[#1267CC] to-[#1C8EE9] dark:from-[#0C2142] dark:via-[#123364] dark:to-[#164482] text-white px-3.5 py-2.5 sm:px-7 sm:py-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4"
              >
                <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
                  <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-white p-1 flex items-center justify-center shadow-xs shrink-0">
                    <img
                      src={APP_LOGO_SRC}
                      alt="โลโก้ระบบจุดแตกรั่วท่อประปา"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-sm sm:text-xl font-bold tracking-tight text-white leading-snug">
                      ระบบติดตามและจัดการจุดแตกรั่วท่อประปา
                    </h1>
                    {/* Hidden on mobile per requirement 10 */}
                    <p className="hidden md:block text-xs sm:text-sm text-sky-100 mt-0.5">
                      บันทึกพิกัดจุดรั่วแยกตามเขต DMA-01 ถึง DMA-20 พร้อมรูปภาพหน้างานบน Google Drive และ Google Sheets
                    </p>
                  </div>
                </div>

                {/* Drive / Sheet buttons: Admin desktop only (hidden on mobile & User mode) */}
                {isAdmin && (
                  <div className="hidden md:flex items-center gap-2.5 shrink-0 flex-wrap">
                    {isValidAppsScriptUrl(appsScriptUrl) ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <a
                          href={
                            appsScriptInfo?.folderId
                              ? `https://drive.google.com/drive/folders/${appsScriptInfo.folderId}`
                              : DEFAULT_DRIVE_FOLDER_URL
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-medium transition-colors whitespace-nowrap"
                        >
                          <HardDrive className="w-3.5 h-3.5" />
                          <span>Drive รูปภาพ</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {appsScriptInfo?.spreadsheetUrl && (
                          <a
                            href={appsScriptInfo.spreadsheetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-medium transition-colors whitespace-nowrap"
                          >
                            <Table2 className="w-3.5 h-3.5 text-emerald-200" />
                            <span>Sheet: {appsScriptInfo.sheetTitle}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setSheetsOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-[#0A4999] text-xs font-semibold hover:bg-sky-50 shadow-xs transition-colors whitespace-nowrap"
                        >
                          {isAutoConnecting || isSyncingSheet ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-600" />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                          )}
                          <span>
                            {isAutoConnecting
                              ? 'กำลังซิงค์...'
                              : isSyncingSheet
                                ? 'กำลังบันทึก...'
                                : 'Apps Script อัตโนมัติ'}
                          </span>
                        </button>
                      </div>
                    ) : accessToken ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <a
                          href={DEFAULT_DRIVE_FOLDER_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-medium transition-colors whitespace-nowrap"
                        >
                          <HardDrive className="w-3.5 h-3.5" />
                          <span>Drive รูปภาพ</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setSheetsOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-[#0A4DA2] text-xs font-semibold hover:bg-sky-50 transition-colors whitespace-nowrap"
                        >
                          <Table2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>
                            {connectedSheet
                              ? `Sheet: ${connectedSheet.title}`
                              : 'ตั้งค่า Sheet / Apps Script'}
                          </span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSheetsOpen(true)}
                        disabled={isAutoConnecting}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#0A4999] text-xs font-semibold hover:bg-sky-50 shadow-xs transition-colors whitespace-nowrap"
                      >
                        {isAutoConnecting ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Code2 className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                        <span>
                          {isAutoConnecting
                            ? 'กำลังเชื่อมต่ออัตโนมัติ...'
                            : 'เชื่อม Apps Script (Drive & Sheet)'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* Soft Warm Callout Banner */}
              <section
                aria-label="แถบแจ้งจุดท่อประปาแตกรั่วด่วน"
                className="rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#FFFDF4] via-[#FFF8E3] to-[#FFFDF5] dark:from-slate-900 dark:via-amber-950/25 dark:to-slate-900 border border-amber-300/75 dark:border-amber-700/40 px-3.5 py-2.5 sm:px-6 sm:py-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4"
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Crosshair className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-xs sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                      พบจุดท่อประปาแตกรั่วหรือน้ำซึมในเขตพื้นที่รับผิดชอบ?
                    </h2>
                    <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      ปักหมุดพิกัดบนแผนที่ได้ทันที ใช้เวลาไม่ถึง 1 นาที
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={handleStartPickNew}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#0D6EFD] text-white text-xs font-semibold hover:bg-[#0B5ED7] shadow-xs transition-colors whitespace-nowrap"
                  >
                    {isAdmin ? (
                      <Crosshair className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5" />
                    )}
                    <span>ปักหมุดแจ้งจุดรั่ว</span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setActiveView('table')}
                      className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                    >
                      <Table2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                      <span>ตารางรายการ DMA</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Band 1 (Desktop only): Dashboard Summary + Donut Chart */}
              <div className="hidden md:block">
                <DashboardSummarySection
                  searchQuery={searchQuery}
                  selectedDma={selectedDma}
                  selectedTechnician={selectedTechnician}
                  selectedSeverities={selectedSeverities}
                  allDmaOptions={allDmaOptions}
                  allTechnicianOptions={allTechnicianOptions}
                  isAdmin={isAdmin}
                  stats={stats}
                  filteredLeaks={filteredLeaks}
                  onSearchChange={setSearchQuery}
                  onDmaChange={handleDmaChange}
                  onTechnicianChange={handleTechnicianChange}
                  onSeveritiesChange={handleSeveritiesChange}
                />
              </div>

              {/* Band 2 (Center): Map Section */}
              <section
                ref={mapSectionRef}
                aria-label="แผนที่จุดแตกรั่วท่อประปา"
                className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 border-t-[3px] border-t-[#16A34A] rounded-xl sm:rounded-2xl shadow-xs p-2.5 sm:p-5 md:p-6 space-y-2 sm:space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                        แผนที่จุดแตกรั่วท่อประปา
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                        แสดงพิกัดจุดแตกรั่วตามสีระดับความเร่งด่วน และกรองตามเขต DMA / ทีมช่าง
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleStartPickNew}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors"
                  >
                    {isAdmin ? (
                      <Crosshair className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5" />
                    )}
                    <span>ปักหมุดจุดรั่วบนแผนที่</span>
                  </button>
                </div>

                <div className="w-full h-[480px] sm:h-[560px] lg:h-[600px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 relative">
                  <LeakMapWorkspace
                    leaks={filteredLeaks}
                    selectedId={selectedId}
                    isAdmin={isAdmin}
                    isPickingLocation={isPickingLocation}
                    pickingReason={pickingReason}
                    focusTarget={focusTarget}
                    fitBoundsSeq={fitBoundsSeq}
                    draftPin={
                      drawerOpen && pickedCoords ? pickedCoords : null
                    }
                    hideSelectedCard={drawerOpen}
                    theme={theme}
                    selectedDma={selectedDma}
                    dmaOptions={allDmaOptions}
                    selectedTechnician={selectedTechnician}
                    technicianOptions={allTechnicianOptions}
                    onDmaChange={handleDmaChange}
                    onTechnicianChange={handleTechnicianChange}
                    onSelectLeak={setSelectedId}
                    onPickMapLocation={handlePickMapLocation}
                    onStartPickNew={handleStartPickNew}
                    onCancelPick={() => {
                      setIsPickingLocation(false);
                      if (pendingDraft) {
                        setDrawerOpen(true);
                      }
                    }}
                    onEditLeak={handleOpenEdit}
                    onUpdatePosition={handleUpdatePosition}
                    onOpenLightbox={(photos, index, title) =>
                      setLightbox({photos, index, title})
                    }
                    onPanToLocation={panToLocation}
                  />
                </div>
              </section>
            </div>
          ) : (
            /* Admin DMA Table View (Desktop Admin Only) */
            <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
              <div className="hidden md:block">
                <DashboardSummarySection
                  searchQuery={searchQuery}
                  selectedDma={selectedDma}
                  selectedTechnician={selectedTechnician}
                  selectedSeverities={selectedSeverities}
                  allDmaOptions={allDmaOptions}
                  allTechnicianOptions={allTechnicianOptions}
                  isAdmin={isAdmin}
                  stats={tableStats}
                  filteredLeaks={tableFilteredLeaks}
                  onSearchChange={setSearchQuery}
                  onDmaChange={handleDmaChange}
                  onTechnicianChange={handleTechnicianChange}
                  onSeveritiesChange={handleSeveritiesChange}
                />
              </div>
              <LeakTableView
                leaks={tableFilteredLeaks}
                dmas={dmas}
                technicianOptions={allTechnicianOptions}
                monthOptions={monthOptions}
                searchQuery={searchQuery}
                selectedDma={selectedDma}
                selectedTechnician={selectedTechnician}
                dateFrom={tableDateFrom}
                dateTo={tableDateTo}
                monthFrom={tableMonthFrom}
                monthTo={tableMonthTo}
                selectedSeverities={selectedSeverities}
                isAdmin={isAdmin}
                hideToolbar
                onSearchChange={setSearchQuery}
                onDmaChange={handleDmaChange}
                onTechnicianChange={handleTechnicianChange}
                onDateFromChange={setTableDateFrom}
                onDateToChange={setTableDateTo}
                onMonthFromChange={setTableMonthFrom}
                onMonthToChange={setTableMonthTo}
                onSeveritiesChange={handleSeveritiesChange}
                onResetFilters={handleResetAllFilters}
                onFocusOnMap={handleFocusLeak}
                onPinOnMap={handlePinFromList}
                onEdit={handleOpenEdit}
                onDelete={handleDeleteLeak}
                onAddNew={handleOpenNew}
                onOpenReport={() => setReportOpen(true)}
                onOpenLightbox={(photos, index, title) =>
                  setLightbox({photos, index, title})
                }
              />
            </div>
          )}
        </main>

        <footer className="py-2.5 sm:py-3 px-4 text-center border-t border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60">
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            พัฒนาโดย # งานบริการและควบคุมน้ำสูญเสีย
            <span className="hidden sm:inline mx-2 text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="block sm:inline">#นายสามารถ บุญกัน นายช่างโยธา 6</span>
          </p>
        </footer>

        {/* Create / Edit Leak Drawer */}
        <LeakDrawer
          isOpen={drawerOpen}
          initialLeak={editingLeak}
          pickedCoords={pickedCoords}
          existingDmas={dmas}
          leaks={leaks}
          defaultDma={selectedDma}
          isAdmin={isAdmin}
          onClose={() => {
            setDrawerOpen(false);
            setEditingLeak(null);
            setPendingDraft(null);
            setPickedCoords(null);
          }}
          onRequestMapPick={handleRequestMapPickFromDrawer}
          onSave={handleSaveLeak}
          onDelete={handleDeleteLeak}
          onOpenLightbox={(photos, index, title) =>
            setLightbox({photos, index, title})
          }
        />

        {/* Google Sheets & Drive Sync Modal (Admin only) */}
        {isAdmin && (
          <GoogleSheetsModal
            isOpen={sheetsOpen}
            user={googleUser}
            accessToken={accessToken}
            connectedSheet={connectedSheet}
            activeTab={activeSheetTab}
            appsScriptUrl={appsScriptUrl}
            appsScriptInfo={appsScriptInfo}
            leaks={leaks}
            onClose={() => setSheetsOpen(false)}
            onSaveAppsScriptUrl={(url, info) => {
              setAppsScriptUrl(url);
              saveAppsScriptUrl(url);
              setAppsScriptInfo(info);
            }}
            onSignIn={handleGoogleSignIn}
            onSignOut={handleGoogleSignOut}
            onConnectSheet={handleConnectSheet}
            onSelectTab={handleSelectTab}
            onImportFromSheet={handleImportFromSheet}
            onLeaksUpdated={handleLeaksUpdated}
            onMarkSynced={() => setPendingSheetSync(null)}
          />
        )}

        {/* Executive Excel / PDF Report Modal (Admin only) */}
        {isAdmin && (
          <ReportExportModal
            isOpen={reportOpen}
            leaks={leaks}
            initialDma={selectedDma}
            initialTechnician={selectedTechnician}
            initialDateFrom={tableDateFrom}
            initialDateTo={tableDateTo}
            initialMonthFrom={tableMonthFrom}
            initialMonthTo={tableMonthTo}
            initialSeverities={selectedSeverities}
            initialSearchQuery={searchQuery}
            onClose={() => setReportOpen(false)}
          />
        )}

        {/* Fullscreen Photo Lightbox */}
        {lightbox && (
          <PhotoLightbox
            photos={lightbox.photos}
            activeIndex={lightbox.index}
            title={lightbox.title}
            onClose={() => setLightbox(null)}
            onChangeIndex={(idx) =>
              setLightbox((prev) => (prev ? {...prev, index: idx} : null))
            }
          />
        )}
      </div>
      )}

      {/* Admin Login Modal available from both LandingPage and Main Workspace */}
      <AdminLoginModal
        isOpen={loginModalOpen}
        reasonMessage={loginReason}
        onClose={() => {
          pendingAuthActionRef.current = null;
          setLoginReason(null);
          setLoginModalOpen(false);
        }}
        onLoginSuccess={(token, username) => {
          handleAdminLoginSuccess(token, username);
        }}
      />

      {/* Illustrated PDF User Manual Modal available from LandingPage & Main Workspace */}
      <UserManualModal
        isOpen={manualOpen}
        autoDownload={manualAutoDownload}
        onAutoDownloadHandled={() => setManualAutoDownload(false)}
        onClose={() => {
          setManualOpen(false);
          setManualAutoDownload(false);
        }}
      />
    </>
  );
}
