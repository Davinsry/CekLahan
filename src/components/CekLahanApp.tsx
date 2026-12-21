'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CommunityNoteItem,
  InspectResponse,
  NationalLayerConfig,
  PoiCategoryId,
  RedFlagItem,
  RiskDisplayMode,
  ScoreWeights,
  SearchStatItem,
  WaybackRelease,
} from '@/lib/types';
import { DEFAULT_ENABLED_POI_CATEGORIES } from '@/lib/poi-filters';
import {
  clearLocalSearchStats,
  loadLocalSearchStats,
  recordLocalSearchStat,
} from '@/lib/search-stats';
import type { GeocodeHit } from './SearchBox';
import { OnboardingOverlay, type CookieConsentLevel } from './OnboardingOverlay';
import type { IsochroneMode, IsochroneResult } from '@/lib/upstream/isochrone';
import { isValidIndonesiaCoordinate } from '@/lib/geo';
import { calculateCompatibilityScore, DEFAULT_SCORE_WEIGHTS } from '@/lib/score';
import { TopSearchBar } from './TopSearchBar';
import {
  type ActiveLayerState,
  type BasemapId,
  LayerControlDrawer,
} from './LayerControlDrawer';
import { BasemapThumbnailSwitcher } from './BasemapThumbnailSwitcher';
import { DesktopTopCommandBar } from './DesktopTopCommandBar';
import { FloatingCardStack, type SidebarView } from './FloatingCardStack';
import { MapCanvas, type PinCalloutSummary, type SatelliteSourceId } from './MapCanvas';
import { LocationPanel, type PanelTabId } from './LocationPanel';
import { Toast } from './Toast';

interface CekLahanAppProps {
  initialLayers: NationalLayerConfig[];
  initialCommunityNotes: CommunityNoteItem[];
  githubRepoUrl: string;
}

function parseWeightParam(raw: string | null, fallback: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(5, Math.round(n)));
}

export function CekLahanApp({
  initialLayers,
  initialCommunityNotes,
  githubRepoUrl,
}: CekLahanAppProps) {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [basemap, setBasemap] = useState<BasemapId>('osm');
  const [satelliteSource, setSatelliteSource] = useState<SatelliteSourceId>('standard');
  const [currentZoom, setCurrentZoom] = useState<number>(4.5);

  // Sidebar dimulai tertutup agar peta penuh saat pertama kali dibuka.
  const [cardsOpen, setCardsOpen] = useState(false);
  const [sidebarView, setSidebarView] = useState<SidebarView>('inspect');
  const [onboardingMode, setOnboardingMode] = useState<'welcome' | 'tutorial' | 'closed'>('closed');
  const [cookieConsent, setCookieConsent] = useState<CookieConsentLevel>('essential');

  const [mobileLayerDrawerOpen, setMobileLayerDrawerOpen] = useState(false);
  const [mobileDrawerTab, setMobileDrawerTab] = useState<'layers' | 'settings'>('layers');
  const [showCommunityPins, setShowCommunityPins] = useState(true);
  const [showPoiLabels, setShowPoiLabels] = useState(true);
  const [showSatelliteRoads, setShowSatelliteRoads] = useState(true);
  const [riskDisplayMode, setRiskDisplayMode] = useState<RiskDisplayMode>('standard');
  const [enabledPoiCategories, setEnabledPoiCategories] = useState<Record<PoiCategoryId, boolean>>(
    DEFAULT_ENABLED_POI_CATEGORIES
  );
  const [localSearchStats, setLocalSearchStats] = useState<SearchStatItem[]>([]);
  const [communityNotes, setCommunityNotes] = useState<CommunityNoteItem[]>(initialCommunityNotes);

  const [layerStates, setLayerStates] = useState<Record<string, ActiveLayerState>>(() => {
    const initial: Record<string, ActiveLayerState> = {};
    for (const l of initialLayers) {
      initial[l.id] = {
        visible: false,
        opacity: l.default_opacity,
        status: 'idle',
      };
    }
    return initial;
  });

  const [waybackLoading, setWaybackLoading] = useState(false);
  const [waybackReleases, setWaybackReleases] = useState<WaybackRelease[]>([]);
  const [waybackIndex, setWaybackIndex] = useState(0);

  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [flyTarget, setFlyTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    bbox?: [number, number, number, number] | null;
    seq: number;
  } | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [inspectData, setInspectData] = useState<InspectResponse | null>(null);
  const [activeTab, setActiveTab] = useState<PanelTabId>('ringkasan');

  const [highlightedRedFlag, setHighlightedRedFlag] = useState<RedFlagItem | null>(null);
  const [isochroneActive, setIsochroneActive] = useState(false);
  const [isochroneLoading, setIsochroneLoading] = useState(false);
  const [isochroneMode, setIsochroneMode] = useState<IsochroneMode>('auto');
  const [isochroneError, setIsochroneError] = useState<string | null>(null);
  const [isochroneGeoJson, setIsochroneGeoJson] = useState<IsochroneResult['geojson']>(null);

  const [weights, setWeights] = useState<ScoreWeights>(DEFAULT_SCORE_WEIGHTS);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inspectAbortRef = useRef<AbortController | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 2800);
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem('ceklahan-theme');
    if (saved === 'dark' || saved === 'light') {
      setTheme(saved);
      document.documentElement.setAttribute('data-theme', saved);
      if (saved === 'dark') {
        setBasemap('dark');
      }
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
    }

    const savedPoi = window.localStorage.getItem('ceklahan-show-poi');
    if (savedPoi === 'false') setShowPoiLabels(false);

    const savedSatRoads = window.localStorage.getItem('ceklahan-show-sat-roads');
    if (savedSatRoads === 'false') setShowSatelliteRoads(false);

    const savedPins = window.localStorage.getItem('ceklahan-show-community-pins');
    if (savedPins === 'false') setShowCommunityPins(false);

    const savedRiskMode = window.localStorage.getItem('ceklahan-risk-mode');
    if (savedRiskMode === 'circle' || savedRiskMode === 'standard') {
      setRiskDisplayMode(savedRiskMode);
    }

    try {
      const savedPoiCats = window.localStorage.getItem('ceklahan-poi-cats');
      if (savedPoiCats) {
        const parsed = JSON.parse(savedPoiCats) as Partial<Record<PoiCategoryId, boolean>>;
        setEnabledPoiCategories({ ...DEFAULT_ENABLED_POI_CATEGORIES, ...parsed });
      }
    } catch {
      // Abaikan JSON preferensi corrupt.
    }

    const consentMatch = document.cookie.match(/(?:^|;\s*)ceklahan_consent=([^;]+)/);
    const savedConsent = consentMatch?.[1] as CookieConsentLevel | undefined;
    const params = new URLSearchParams(window.location.search);
    const hasCoords = Boolean(params.get('lat') && params.get('lng'));
    if (savedConsent === 'all' || savedConsent === 'essential') {
      setCookieConsent(savedConsent);
      if (savedConsent === 'all') {
        setLocalSearchStats(loadLocalSearchStats());
      }
    } else if (!hasCoords) {
      setOnboardingMode('welcome');
    }
  }, []);

  const handleStartOnboarding = useCallback((consent: CookieConsentLevel) => {
    setCookieConsent(consent);
    document.cookie = `ceklahan_consent=${consent}; path=/; max-age=31536000; SameSite=Lax`;
    if (consent === 'all') {
      setLocalSearchStats(loadLocalSearchStats());
    }
    setCardsOpen(false);
    setOnboardingMode('tutorial');
  }, []);

  const handleFinishTutorial = useCallback(() => {
    setOnboardingMode('closed');
  }, []);

  const handleChangeRiskDisplayMode = useCallback((mode: RiskDisplayMode) => {
    setRiskDisplayMode(mode);
    window.localStorage.setItem('ceklahan-risk-mode', mode);
  }, []);

  const handleTogglePoiCategory = useCallback((id: PoiCategoryId) => {
    setEnabledPoiCategories((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      window.localStorage.setItem('ceklahan-poi-cats', JSON.stringify(next));
      return next;
    });
  }, []);

  const handleSetAllPoiCategories = useCallback((enabled: boolean) => {
    const next: Record<PoiCategoryId, boolean> = {
      masjid: enabled,
      kesehatan: enabled,
      pendidikan: enabled,
      belanja: enabled,
      transport: enabled,
      taman: enabled,
      sungai: enabled,
    };
    setEnabledPoiCategories(next);
    window.localStorage.setItem('ceklahan-poi-cats', JSON.stringify(next));
  }, []);

  const recordSearchArea = useCallback(
    (rawLabel: string) => {
      if (!rawLabel.trim()) return;
      if (cookieConsent === 'all') {
        setLocalSearchStats(recordLocalSearchStat(rawLabel));
      }
      void fetch('/api/search-stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: rawLabel }),
      }).catch(() => undefined);
    },
    [cookieConsent]
  );

  const handleNoteCreated = useCallback((note: CommunityNoteItem) => {
    setCommunityNotes((prev) => [note, ...prev.filter((n) => n.id !== note.id)]);
    setInspectData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        communityNotes: {
          ...prev.communityNotes,
          notes: [note, ...prev.communityNotes.notes.filter((n) => n.id !== note.id)],
        },
      };
    });
  }, []);

  const handleNoteDeleted = useCallback((noteId: string) => {
    setCommunityNotes((prev) => prev.filter((n) => n.id !== noteId));
    setInspectData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        communityNotes: {
          ...prev.communityNotes,
          notes: prev.communityNotes.notes.filter((n) => n.id !== noteId),
        },
      };
    });
  }, []);

  const handleToggleCommunityPins = useCallback(() => {
    setShowCommunityPins((prev) => {
      const next = !prev;
      window.localStorage.setItem('ceklahan-show-community-pins', String(next));
      return next;
    });
  }, []);

  const handleTogglePoiLabels = useCallback(() => {
    setShowPoiLabels((prev) => {
      const next = !prev;
      window.localStorage.setItem('ceklahan-show-poi', String(next));
      return next;
    });
  }, []);

  const handleToggleSatelliteRoads = useCallback(() => {
    setShowSatelliteRoads((prev) => {
      const next = !prev;
      window.localStorage.setItem('ceklahan-show-sat-roads', String(next));
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      window.localStorage.setItem('ceklahan-theme', next);
      if (next === 'dark' && basemap === 'osm') {
        setBasemap('dark');
      } else if (next === 'light' && basemap === 'dark') {
        setBasemap('osm');
      }
      return next;
    });
  }, [basemap]);

  const handleChangeBasemap = useCallback(
    async (next: BasemapId) => {
      setBasemap(next);
      if (next === 'dark' || next === 'osm') {
        const nextTheme = next === 'dark' ? 'dark' : 'light';
        setTheme(nextTheme);
        document.documentElement.setAttribute('data-theme', nextTheme);
        window.localStorage.setItem('ceklahan-theme', nextTheme);
      }
      if (next !== 'satellite' || waybackReleases.length > 0 || waybackLoading) {
        return;
      }
      setWaybackLoading(true);
      try {
        const res = await fetch('/api/wayback');
        const json = (await res.json()) as { releases?: WaybackRelease[] };
        const list = json.releases ?? [];
        setWaybackReleases(list);
        setWaybackIndex(Math.max(0, list.length - 1));
      } catch {
        showToast('Daftar arsip satelit sementara tidak dapat dimuat.');
      } finally {
        setWaybackLoading(false);
      }
    },
    [showToast, waybackLoading, waybackReleases.length]
  );

  const syncUrlParams = useCallback(
    (coords: { lat: number; lng: number } | null, nextWeights: ScoreWeights) => {
      const url = new URL(window.location.href);
      if (coords) {
        url.searchParams.set('lat', coords.lat.toFixed(5));
        url.searchParams.set('lng', coords.lng.toFixed(5));
      } else {
        url.searchParams.delete('lat');
        url.searchParams.delete('lng');
      }

      const isCustom =
        nextWeights.bencana !== DEFAULT_SCORE_WEIGHTS.bencana ||
        nextWeights.lingkungan !== DEFAULT_SCORE_WEIGHTS.lingkungan ||
        nextWeights.aksesibilitas !== DEFAULT_SCORE_WEIGHTS.aksesibilitas ||
        nextWeights.fisik !== DEFAULT_SCORE_WEIGHTS.fisik;

      if (isCustom) {
        url.searchParams.set('w_b', String(nextWeights.bencana));
        url.searchParams.set('w_l', String(nextWeights.lingkungan));
        url.searchParams.set('w_a', String(nextWeights.aksesibilitas));
        url.searchParams.set('w_f', String(nextWeights.fisik));
      } else {
        url.searchParams.delete('w_b');
        url.searchParams.delete('w_l');
        url.searchParams.delete('w_a');
        url.searchParams.delete('w_f');
      }

      window.history.replaceState({}, '', url.toString());
    },
    []
  );

  const runInspection = useCallback(async (lat: number, lng: number) => {
    if (inspectAbortRef.current) {
      inspectAbortRef.current.abort();
    }
    const controller = new AbortController();
    inspectAbortRef.current = controller;

    setInspectLoading(true);
    setInspectError(null);
    setHighlightedRedFlag(null);
    setIsochroneActive(false);
    setIsochroneGeoJson(null);
    setIsochroneError(null);

    try {
      const res = await fetch(
        `/api/inspect?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
        { signal: controller.signal }
      );
      const body = (await res.json()) as InspectResponse & { error?: string };
      if (!res.ok) {
        setInspectData(null);
        setInspectError(body.error || 'Gagal memuat hasil inspeksi lokasi.');
      } else {
        setInspectData(body);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setInspectData(null);
        setInspectError('Koneksi ke server inspeksi terputus. Coba klik lagi.');
      }
    } finally {
      if (!controller.signal.aborted) {
        setInspectLoading(false);
      }
    }
  }, []);

  const selectLocation = useCallback(
    (
      lat: number,
      lng: number,
      shouldFly = false,
      zoom = 15,
      bbox?: [number, number, number, number] | null,
      searchLabel?: string
    ) => {
      if (!isValidIndonesiaCoordinate(lat, lng)) {
        showToast('Titik berada di luar wilayah geografis Indonesia.');
        return;
      }

      const coords = { lat, lng };
      setSelectedCoords(coords);
      setSidebarView('inspect');
      setCardsOpen(true);
      setMobileLayerDrawerOpen(false);
      syncUrlParams(coords, weights);
      if (shouldFly) {
        setFlyTarget({ lat, lng, zoom, bbox: bbox ?? null, seq: Date.now() });
      }
      if (searchLabel) {
        recordSearchArea(searchLabel);
      }
      void runInspection(lat, lng);
    },
    [recordSearchArea, runInspection, showToast, syncUrlParams, weights]
  );

  const handleSearchSelect = useCallback(
    (lat: number, lng: number, label: string, hit?: GeocodeHit) => {
      const targetZoom = hit?.isArea ? 13 : 15;
      selectLocation(lat, lng, true, targetZoom, hit?.bbox ?? null, hit?.shortLabel || label);
    },
    [selectLocation]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    let initialWeights = DEFAULT_SCORE_WEIGHTS;
    try {
      const savedWeights = window.localStorage.getItem('ceklahan-weights');
      if (savedWeights) {
        const parsed = JSON.parse(savedWeights) as Partial<ScoreWeights>;
        initialWeights = {
          bencana: parseWeightParam(String(parsed.bencana ?? ''), DEFAULT_SCORE_WEIGHTS.bencana),
          lingkungan: parseWeightParam(
            String(parsed.lingkungan ?? ''),
            DEFAULT_SCORE_WEIGHTS.lingkungan
          ),
          aksesibilitas: parseWeightParam(
            String(parsed.aksesibilitas ?? ''),
            DEFAULT_SCORE_WEIGHTS.aksesibilitas
          ),
          fisik: parseWeightParam(String(parsed.fisik ?? ''), DEFAULT_SCORE_WEIGHTS.fisik),
        };
      }
    } catch {
      // Abaikan localStorage corrupt
    }

    if (params.has('w_b') || params.has('w_l') || params.has('w_a') || params.has('w_f')) {
      initialWeights = {
        bencana: parseWeightParam(params.get('w_b'), initialWeights.bencana),
        lingkungan: parseWeightParam(params.get('w_l'), initialWeights.lingkungan),
        aksesibilitas: parseWeightParam(params.get('w_a'), initialWeights.aksesibilitas),
        fisik: parseWeightParam(params.get('w_f'), initialWeights.fisik),
      };
    }
    setWeights(initialWeights);

    const latParam = params.get('lat');
    const lngParam = params.get('lng');
    if (latParam && lngParam) {
      const lat = Number(latParam);
      const lng = Number(lngParam);
      if (isValidIndonesiaCoordinate(lat, lng)) {
        setSelectedCoords({ lat, lng });
        setSidebarView('inspect');
        setCardsOpen(true);
        void runInspection(lat, lng);
      }
    }
  }, [runInspection]);

  const handleChangeWeights = useCallback(
    (next: ScoreWeights) => {
      setWeights(next);
      window.localStorage.setItem('ceklahan-weights', JSON.stringify(next));
      syncUrlParams(selectedCoords, next);
    },
    [selectedCoords, syncUrlParams]
  );

  const handleResetPreferences = useCallback(() => {
    setWeights(DEFAULT_SCORE_WEIGHTS);
    setShowPoiLabels(true);
    setShowSatelliteRoads(true);
    setShowCommunityPins(true);
    setRiskDisplayMode('standard');
    setEnabledPoiCategories(DEFAULT_ENABLED_POI_CATEGORIES);
    setLocalSearchStats([]);
    try {
      clearLocalSearchStats();
      window.localStorage.removeItem('ceklahan-weights');
      window.localStorage.removeItem('ceklahan-show-poi');
      window.localStorage.removeItem('ceklahan-show-sat-roads');
      window.localStorage.removeItem('ceklahan-show-community-pins');
      window.localStorage.removeItem('ceklahan-risk-mode');
      window.localStorage.removeItem('ceklahan-poi-cats');
    } catch {
      // Abaikan penyimpanan browser yang diblokir
    }
    syncUrlParams(selectedCoords, DEFAULT_SCORE_WEIGHTS);
    showToast('Preferensi lokal dikembalikan ke awal');
  }, [selectedCoords, showToast, syncUrlParams]);

  const handleCopyShareLink = useCallback(async () => {
    const triggerCopiedFeedback = () => {
      setLinkCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setLinkCopied(false), 2200);
      showToast('Link berhasil disalin');
    };

    try {
      await navigator.clipboard.writeText(window.location.href);
      triggerCopiedFeedback();
    } catch {
      try {
        const tempInput = document.createElement('textarea');
        tempInput.value = window.location.href;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(tempInput);
        if (copied) {
          triggerCopiedFeedback();
          return;
        }
      } catch {
        // Clipboard API dan execCommand keduanya gagal; tampilkan petunjuk salin manual di bawah
      }
      showToast('Salin URL langsung dari bilah alamat browser');
    }
  }, [showToast]);

  const handleToggleLayer = useCallback((layerId: string) => {
    setLayerStates((prev) => {
      const current = prev[layerId];
      if (!current) return prev;
      const nextVisible = !current.visible;
      return {
        ...prev,
        [layerId]: {
          ...current,
          visible: nextVisible,
          status: nextVisible ? 'loading' : 'idle',
          errorMessage: undefined,
        },
      };
    });
  }, []);

  const handleChangeOpacity = useCallback((layerId: string, opacity: number) => {
    setLayerStates((prev) => {
      const current = prev[layerId];
      if (!current) return prev;
      return {
        ...prev,
        [layerId]: { ...current, opacity },
      };
    });
  }, []);

  const handleLayerStatusChange = useCallback(
    (layerId: string, status: 'loading' | 'loaded' | 'error', errorMessage?: string) => {
      setLayerStates((prev) => {
        const current = prev[layerId];
        if (!current || !current.visible) return prev;
        if (current.status === status && current.errorMessage === errorMessage) {
          return prev;
        }
        return {
          ...prev,
          [layerId]: { ...current, status, errorMessage },
        };
      });
    },
    []
  );

  const fetchIsochroneForMode = useCallback(
    async (mode: IsochroneMode) => {
      if (!selectedCoords) return;
      setIsochroneLoading(true);
      setIsochroneError(null);
      try {
        const res = await fetch(
          `/api/isochrone?lat=${encodeURIComponent(selectedCoords.lat)}&lng=${encodeURIComponent(
            selectedCoords.lng
          )}&mode=${mode}`
        );
        const json = (await res.json()) as IsochroneResult & { error?: string };
        if (!res.ok || json.status !== 'ok' || !json.geojson) {
          setIsochroneActive(false);
          setIsochroneGeoJson(null);
          setIsochroneError(
            json.note || json.error || 'Area jangkauan tidak dapat dihitung saat ini.'
          );
        } else {
          setIsochroneGeoJson(json.geojson);
          setIsochroneActive(true);
        }
      } catch {
        setIsochroneActive(false);
        setIsochroneGeoJson(null);
        setIsochroneError('Layanan routing isochrone sedang tidak dapat dijangkau.');
      } finally {
        setIsochroneLoading(false);
      }
    },
    [selectedCoords]
  );

  const handleToggleIsochrone = useCallback(() => {
    if (isochroneActive) {
      setIsochroneActive(false);
      setIsochroneGeoJson(null);
      setIsochroneError(null);
      return;
    }
    void fetchIsochroneForMode(isochroneMode);
  }, [fetchIsochroneForMode, isochroneActive, isochroneMode]);

  const handleChangeIsochroneMode = useCallback(
    (mode: IsochroneMode) => {
      setIsochroneMode(mode);
      if (isochroneActive) {
        void fetchIsochroneForMode(mode);
      }
    },
    [fetchIsochroneForMode, isochroneActive]
  );

  const clearSelection = useCallback(() => {
    setSelectedCoords(null);
    setInspectData(null);
    setInspectError(null);
    setHighlightedRedFlag(null);
    setIsochroneActive(false);
    setIsochroneGeoJson(null);
    setSidebarView('layers');
    syncUrlParams(null, weights);
  }, [syncUrlParams, weights]);

  const activeLayerCount = useMemo(
    () => Object.values(layerStates).filter((s) => s.visible).length,
    [layerStates]
  );

  const compatibilityScore = useMemo(() => {
    if (!inspectData) return null;
    return calculateCompatibilityScore(inspectData, weights);
  }, [inspectData, weights]);

  const pinCallout = useMemo<PinCalloutSummary | null>(() => {
    if (!selectedCoords) return null;
    if (inspectLoading || !inspectData || !compatibilityScore) {
      return {
        loading: true,
        score: null,
        tier: 'tidak_tersedia',
        primaryMetricLabel: 'Status',
        primaryMetricValue: 'Memuat...',
        elevationLabel: '-',
      };
    }

    const anyDisasterOk = inspectData.disasters.some((d) => d.status === 'ok');
    const highDisaster = inspectData.disasters.find((d) => d.level === 'tinggi');
    const midDisaster = inspectData.disasters.find((d) => d.level === 'sedang');
    const shortName = (label: string) =>
      label.replace(/\s*\(InaRISK\)/i, '').replace(/^Bahaya\s+/i, '').trim();

    let primaryMetricLabel = 'Risiko Utama';
    let primaryMetricValue = anyDisasterOk ? 'Relatif Rendah' : 'Tidak Tersedia';
    if (highDisaster) {
      primaryMetricLabel = `Bahaya ${shortName(highDisaster.label)}`;
      primaryMetricValue = 'Tinggi';
    } else if (midDisaster) {
      primaryMetricLabel = `Bahaya ${shortName(midDisaster.label)}`;
      primaryMetricValue = 'Sedang';
    }

    const elevationLabel =
      inspectData.environment.elevationStatus === 'ok' &&
      inspectData.environment.elevationMeters !== null
        ? `${inspectData.environment.elevationMeters} mdpl`
        : '-';

    return {
      loading: false,
      score: compatibilityScore.total,
      tier: compatibilityScore.tier,
      primaryMetricLabel,
      primaryMetricValue,
      elevationLabel,
    };
  }, [compatibilityScore, inspectData, inspectLoading, selectedCoords]);

  const latestWaybackIdx = Math.max(0, waybackReleases.length - 1);
  const isHistoricalWayback =
    basemap === 'satellite' &&
    satelliteSource === 'standard' &&
    waybackReleases.length > 0 &&
    waybackIndex < latestWaybackIdx;

  const activeWaybackRelease = isHistoricalWayback
    ? waybackReleases[waybackIndex] ?? null
    : null;

  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <div className="relative h-dvh w-full">
        <MapCanvas
          basemap={basemap}
          satelliteSource={satelliteSource}
          waybackRelease={activeWaybackRelease}
          pinCallout={pinCallout}
          onZoomChange={setCurrentZoom}
          layers={initialLayers}
          layerStates={layerStates}
          onLayerStatusChange={handleLayerStatusChange}
          selectedCoords={selectedCoords}
          flyTarget={flyTarget}
          onMapClick={(lat, lng) => selectLocation(lat, lng, false)}
          highlightedRedFlag={highlightedRedFlag}
          isochroneGeoJson={isochroneGeoJson}
          communityNotes={communityNotes}
          showCommunityPins={showCommunityPins}
          showPoiLabels={showPoiLabels}
          showSatelliteRoads={showSatelliteRoads}
          enabledPoiCategories={enabledPoiCategories}
          onSelectCommunityNote={(note) => {
            setActiveTab('catatan');
            selectLocation(note.lat, note.lng, true, 15.5);
          }}
        />

        <DesktopTopCommandBar
          onSelectSearchResult={handleSearchSelect}
          linkCopied={linkCopied}
          onCopyShareLink={() => void handleCopyShareLink()}
        />

        <BasemapThumbnailSwitcher
          basemap={basemap}
          onChangeBasemap={(next) => void handleChangeBasemap(next)}
        />

        <FloatingCardStack
          open={cardsOpen}
          onSetOpen={setCardsOpen}
          activeView={sidebarView}
          onSelectView={setSidebarView}
          activeLayerCount={activeLayerCount}
          basemap={basemap}
          onChangeBasemap={(next) => void handleChangeBasemap(next)}
          satelliteSource={satelliteSource}
          onChangeSatelliteSource={setSatelliteSource}
          currentZoom={currentZoom}
          waybackLoading={waybackLoading}
          waybackReleases={waybackReleases}
          waybackIndex={waybackIndex}
          onSelectWaybackIndex={setWaybackIndex}
          layers={initialLayers}
          layerStates={layerStates}
          onToggleLayer={handleToggleLayer}
          onChangeOpacity={handleChangeOpacity}
          showCommunityPins={showCommunityPins}
          onToggleCommunityPins={handleToggleCommunityPins}
          showPoiLabels={showPoiLabels}
          onTogglePoiLabels={handleTogglePoiLabels}
          showSatelliteRoads={showSatelliteRoads}
          onToggleSatelliteRoads={handleToggleSatelliteRoads}
          riskDisplayMode={riskDisplayMode}
          onChangeRiskDisplayMode={handleChangeRiskDisplayMode}
          enabledPoiCategories={enabledPoiCategories}
          onTogglePoiCategory={handleTogglePoiCategory}
          onSetAllPoiCategories={handleSetAllPoiCategories}
          localSearchStats={localSearchStats}
          onResetPreferences={handleResetPreferences}
          onReplayTutorial={() => setOnboardingMode('tutorial')}
          onNoteCreated={handleNoteCreated}
          onNoteDeleted={handleNoteDeleted}
          selectedCoords={selectedCoords}
          inspectLoading={inspectLoading}
          inspectError={inspectError}
          inspectData={inspectData}
          score={compatibilityScore}
          weights={weights}
          onChangeWeights={handleChangeWeights}
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          onClearSelection={clearSelection}
          onRetryInspect={() => {
            if (selectedCoords) {
              void runInspection(selectedCoords.lat, selectedCoords.lng);
            }
          }}
          highlightedRedFlagId={highlightedRedFlag?.id ?? null}
          onHighlightRedFlag={(flag) => setHighlightedRedFlag(flag)}
          isochroneActive={isochroneActive}
          isochroneLoading={isochroneLoading}
          isochroneMode={isochroneMode}
          isochroneError={isochroneError}
          onChangeIsochroneMode={handleChangeIsochroneMode}
          onToggleIsochrone={handleToggleIsochrone}
          onFocusPoint={(lat, lng) => setFlyTarget({ lat, lng, zoom: 16, seq: Date.now() })}
          onFocusNote={(note) =>
            setFlyTarget({ lat: note.lat, lng: note.lng, zoom: 16, seq: Date.now() })
          }
          onNotify={showToast}
          githubRepoUrl={githubRepoUrl}
        />
      </div>

      <TopSearchBar
        activeLayerCount={activeLayerCount}
        layerDrawerOpen={mobileLayerDrawerOpen}
        mobileDrawerTab={mobileDrawerTab}
        onToggleLayerDrawer={() => {
          setMobileDrawerTab('layers');
          setMobileLayerDrawerOpen((v) => (mobileDrawerTab === 'layers' ? !v : true));
        }}
        onOpenMobileSettings={() => {
          setMobileDrawerTab('settings');
          setMobileLayerDrawerOpen((v) => (mobileDrawerTab === 'settings' ? !v : true));
        }}
        onSelectSearchResult={handleSearchSelect}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <LayerControlDrawer
        open={mobileLayerDrawerOpen}
        initialTab={mobileDrawerTab}
        onClose={() => setMobileLayerDrawerOpen(false)}
        basemap={basemap}
        onChangeBasemap={(next) => void handleChangeBasemap(next)}
        satelliteSource={satelliteSource}
        onChangeSatelliteSource={setSatelliteSource}
        currentZoom={currentZoom}
        waybackLoading={waybackLoading}
        waybackReleases={waybackReleases}
        waybackIndex={waybackIndex}
        onSelectWaybackIndex={setWaybackIndex}
        layers={initialLayers}
        layerStates={layerStates}
        onToggleLayer={handleToggleLayer}
        onChangeOpacity={handleChangeOpacity}
        showCommunityPins={showCommunityPins}
        onToggleCommunityPins={handleToggleCommunityPins}
        showPoiLabels={showPoiLabels}
        onTogglePoiLabels={handleTogglePoiLabels}
        showSatelliteRoads={showSatelliteRoads}
        onToggleSatelliteRoads={handleToggleSatelliteRoads}
        riskDisplayMode={riskDisplayMode}
        onChangeRiskDisplayMode={handleChangeRiskDisplayMode}
        enabledPoiCategories={enabledPoiCategories}
        onTogglePoiCategory={handleTogglePoiCategory}
        onSetAllPoiCategories={handleSetAllPoiCategories}
        localSearchStats={localSearchStats}
        onResetPreferences={handleResetPreferences}
        onReplayTutorial={() => setOnboardingMode('tutorial')}
        githubRepoUrl={githubRepoUrl}
      />

      <LocationPanel
        selectedCoords={selectedCoords}
        loading={inspectLoading}
        error={inspectError}
        data={inspectData}
        score={compatibilityScore}
        weights={weights}
        onChangeWeights={handleChangeWeights}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onClose={clearSelection}
        onRetry={() => {
          if (selectedCoords) {
            void runInspection(selectedCoords.lat, selectedCoords.lng);
          }
        }}
        onCopyShareLink={() => void handleCopyShareLink()}
        linkCopied={linkCopied}
        riskDisplayMode={riskDisplayMode}
        onNoteCreated={handleNoteCreated}
        onNoteDeleted={handleNoteDeleted}
        highlightedRedFlagId={highlightedRedFlag?.id ?? null}
        onHighlightRedFlag={(flag) => setHighlightedRedFlag(flag)}
        isochroneActive={isochroneActive}
        isochroneLoading={isochroneLoading}
        isochroneMode={isochroneMode}
        isochroneError={isochroneError}
        onChangeIsochroneMode={handleChangeIsochroneMode}
        onToggleIsochrone={handleToggleIsochrone}
        onFocusPoint={(lat, lng) => setFlyTarget({ lat, lng, zoom: 16, seq: Date.now() })}
        onFocusNote={(note) =>
          setFlyTarget({ lat: note.lat, lng: note.lng, zoom: 16, seq: Date.now() })
        }
        onNotify={showToast}
        githubRepoUrl={githubRepoUrl}
      />

      <OnboardingOverlay
        mode={onboardingMode}
        onStart={handleStartOnboarding}
        onFinishTutorial={handleFinishTutorial}
      />

      <Toast message={toastMessage} />
    </main>
  );
}
