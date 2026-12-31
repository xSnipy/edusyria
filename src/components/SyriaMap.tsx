import L from 'leaflet';
import { Compass, LocateFixed } from 'lucide-react';
import { memo, useCallback, useEffect, useRef } from 'react';
import { FEE_TIER_LABELS, GOVERNORATES, UI_TEXT } from '../i18n/translations';
import { getGoogleMapsDirectionsUrl } from '../services/institutionService';
import type {
  FundingTab,
  GovernorateId,
  Institution,
  Language,
} from '../types/institution';

export type MobileSheetSnap = 'peek' | 'half' | 'full';

interface SyriaMapProps {
  language: Language;
  institutions: Institution[];
  selectedInstitution: Institution | null;
  onSelectInstitution: (inst: Institution) => void;
  mobileSheetSnap: MobileSheetSnap;
  activeFundingTab: FundingTab;
  activeGovernorate: GovernorateId | 'all';
  onSelectGovernorate: (gov: GovernorateId | 'all') => void;
  focusTrigger: number;
  resetTrigger: number;
}

const SYRIA_DEFAULT_CENTER: [number, number] = [34.85, 38.6];
const SYRIA_DEFAULT_ZOOM = 7;

function getSyriaMaxBounds(isDesktop: boolean): L.LatLngBounds {
  // Mobile container spans ~14° lat behind the bottom sheet at zoom 6, so allow south buffer
  // behind the sheet while capping the northern edge right above Syria's border (~39°N).
  return isDesktop
    ? L.latLngBounds([29.5, 33.8], [39.2, 44.5])
    : L.latLngBounds([23.5, 33.5], [39.0, 44.8]);
}

function getDefaultMapView(): { center: [number, number]; zoom: number } {
  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
    return { center: [34.85, 38.9], zoom: 6 };
  }
  return { center: SYRIA_DEFAULT_CENTER, zoom: SYRIA_DEFAULT_ZOOM };
}

// Cache reusable base DivIcons so marker rendering & selection reuse 4 singleton icons
const SVG_GRAD = `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/></svg>`;

const PIN_ICON_CACHE = new Map<string, L.DivIcon>();

function getPinIcon(fundingType: Institution['fundingType'], isSelected: boolean): L.DivIcon {
  const key = `${fundingType}:${isSelected ? 'sel' : 'base'}`;
  const cached = PIN_ICON_CACHE.get(key);
  if (cached) return cached;

  const bg = fundingType === 'private' ? '#0284c7' : '#0d9488';
  const icon = L.divIcon({
    className: 'edu-pin-wrapper',
    html: `<div class="edu-pin ${
      isSelected ? 'edu-pin--selected' : ''
    }" style="background:${bg}">${SVG_GRAD}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18],
  });
  PIN_ICON_CACHE.set(key, icon);
  return icon;
}

function createNavigationSvg(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const polygon = document.createElementNS(ns, 'polygon');
  polygon.setAttribute('points', '3 11 22 2 13 21 11 13 3 11');
  svg.appendChild(polygon);
  return svg;
}

/**
 * Builds popup content via DOM textContent instead of HTML strings so even
 * future user/API-sourced values cannot introduce XSS.
 */
function buildPopupElement(
  inst: Institution,
  language: Language,
  openInMapsLabel: string,
  noReviewsLabel: string
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'edu-popup-card';
  root.dir = language === 'ar' ? 'rtl' : 'ltr';

  const title = document.createElement('div');
  title.className = 'edu-popup-title';
  title.textContent = inst.name[language];

  const city = document.createElement('div');
  city.className = 'edu-popup-city';
  city.textContent = inst.city[language];

  const meta = document.createElement('div');
  meta.className = 'edu-popup-meta';

  const rating = document.createElement('span');
  rating.className = 'edu-popup-rating';
  rating.textContent =
    inst.reviewCount > 0 ? `★ ${inst.rating.toFixed(1)}` : noReviewsLabel;

  const fee = document.createElement('span');
  fee.className = 'edu-popup-fee';
  fee.textContent = FEE_TIER_LABELS[inst.fees.tier][language];

  meta.append(rating, fee);

  const link = document.createElement('a');
  link.className = 'edu-popup-btn';
  link.href = getGoogleMapsDirectionsUrl(inst, language);
  link.target = '_blank';
  link.rel = 'noopener noreferrer';

  const label = document.createElement('span');
  label.textContent = openInMapsLabel;
  link.append(createNavigationSvg(), label);

  root.append(title, city, meta, link);
  return root;
}

const QUICK_GOVS: GovernorateId[] = [
  'damascus',
  'rural-damascus',
  'aleppo',
  'homs',
  'latakia',
  'tartus',
  'hama',
  'idlib',
  'daraa',
  'sweida',
];

export const SyriaMap = memo(function SyriaMap({
  language,
  institutions,
  selectedInstitution,
  onSelectInstitution,
  mobileSheetSnap,
  activeFundingTab,
  activeGovernorate,
  onSelectGovernorate,
  focusTrigger,
  resetTrigger,
}: SyriaMapProps) {
  const t = UI_TEXT[language];
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<string, { marker: L.Marker; inst: Institution }>>(new Map());
  const prevSelectedIdRef = useRef<string | null>(null);
  const lastSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const onSelectRef = useRef(onSelectInstitution);
  const selectedRef = useRef<Institution | null>(selectedInstitution);
  const snapRef = useRef<MobileSheetSnap>(mobileSheetSnap);

  useEffect(() => {
    onSelectRef.current = onSelectInstitution;
  }, [onSelectInstitution]);

  useEffect(() => {
    selectedRef.current = selectedInstitution;
  }, [selectedInstitution]);

  useEffect(() => {
    snapRef.current = mobileSheetSnap;
  }, [mobileSheetSnap]);

  // Offset center on mobile so the target pin (and its popup card) lands cleanly in the visible top map area
  const getAdjustedCenter = useCallback(
    (
      map: L.Map,
      latLng: L.LatLngExpression,
      zoom: number,
      snap: MobileSheetSnap,
      popupHeadroomPx = 0
    ) => {
      if (window.matchMedia('(min-width: 1024px)').matches) {
        return L.latLng(latLng);
      }
      const h = mapContainerRef.current?.clientHeight || window.innerHeight - 56;
      const effectiveSnap = snap === 'full' ? 'half' : snap;
      const coveredPx = effectiveSnap === 'peek' ? 44 : Math.round(h * 0.54);
      const offsetY = Math.max(0, Math.round(coveredPx / 2) - popupHeadroomPx);
      return map.unproject(map.project(latLng, zoom).add([0, offsetY]), zoom);
    },
    []
  );

  const focusInstitutionOnMap = useCallback(
    (inst: Institution, animate: boolean) => {
      const map = mapInstanceRef.current;
      const el = mapContainerRef.current;
      if (!map || !el || el.clientWidth === 0 || el.clientHeight === 0) return;

      const size = map.getSize();
      if (size.x <= 0 || size.y <= 0) return;

      const rawLatLng = L.latLng(inst.coordinates.lat, inst.coordinates.lng);
      const currentZoom = map.getZoom();
      const targetZoom = Math.max(currentZoom, 14);
      const targetCenter = getAdjustedCenter(
        map,
        rawLatLng,
        targetZoom,
        snapRef.current,
        28
      );

      const pixelDistance = map
        .latLngToContainerPoint(rawLatLng)
        .distanceTo(L.point(size.x / 2, size.y / 2));

      if (!animate) {
        map.setView(targetCenter, targetZoom, { animate: false });
      } else if (currentZoom >= 12 && pixelDistance < 1200) {
        map.setView(targetCenter, targetZoom, {
          animate: true,
          duration: 0.45,
        });
      } else {
        map.flyTo(targetCenter, targetZoom, {
          duration: 0.55,
          easeLinearity: 0.45,
        });
      }

      const entry = markerMapRef.current.get(inst.id);
      if (entry) {
        entry.marker.closeTooltip();
        entry.marker.openPopup();
      } else {
        map.closePopup();
      }
    },
    [getAdjustedCenter]
  );

  // Initialize Leaflet Map once with smooth zoom/tile settings
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const container = mapContainerRef.current;
    const isDesktopInit = window.matchMedia('(min-width: 1024px)').matches;
    const initialView = getDefaultMapView();
    const map = L.map(container, {
      center: initialView.center,
      zoom: initialView.zoom,
      minZoom: initialView.zoom,
      maxZoom: 18,
      maxBounds: getSyriaMaxBounds(isDesktopInit),
      maxBoundsViscosity: 0.9,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: true,
      zoomSnap: 1,
      zoomDelta: 1,
      wheelDebounceTime: 40,
      wheelPxPerZoomLevel: 80,
      inertia: true,
      inertiaDeceleration: 3400,
      zoomAnimation: true,
      fadeAnimation: false,
      markerZoomAnimation: true,
    });

    // Shift initial Syria view up on phones so all governorates sit cleanly above the bottom sheet
    if (!isDesktopInit) {
      map.setView(
        getAdjustedCenter(map, initialView.center, initialView.zoom, snapRef.current),
        initialView.zoom,
        { animate: false }
      );
    }

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      noWrap: true,
      // Pre-buffer surrounding tiles & skip mid-zoom intermediate tile decoding for smooth panning
      updateWhenZooming: false,
      updateWhenIdle: true,
      keepBuffer: 6,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    markersLayerRef.current = layerGroup;

    // Only invalidateSize when dimensions actually change (e.g. window resize or rotation)
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      if (w <= 0 || h <= 0) return;
      if (lastSizeRef.current.w === w && lastSizeRef.current.h === h) return;
      lastSizeRef.current = { w, h };
      const nowDesktop = window.innerWidth >= 1024;
      map.setMinZoom(nowDesktop ? 7 : 6);
      map.setMaxBounds(getSyriaMaxBounds(nowDesktop));
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, [getAdjustedCenter]);

  // Build markers ONLY when filtered list or language changes (never tear down all markers on selection!)
  useEffect(() => {
    const layerGroup = markersLayerRef.current;
    if (!layerGroup) return;

    layerGroup.clearLayers();
    markerMapRef.current.clear();

    const currentSelectedId = prevSelectedIdRef.current;
    const supportsHover = window.matchMedia(
      '(hover: hover) and (pointer: fine)'
    ).matches;

    for (const inst of institutions) {
      const isSelected = currentSelectedId === inst.id;
      const marker = L.marker(
        [inst.coordinates.lat, inst.coordinates.lng],
        {
          icon: getPinIcon(inst.fundingType, isSelected),
          zIndexOffset: isSelected ? 1000 : 0,
        }
      );

      // Build popup DOM lazily only when opened (skips 35 unused popup DOM trees)
      marker.bindPopup(
        () =>
          buildPopupElement(
            inst,
            language,
            t.openInGoogleMaps,
            t.noReviewsYet
          ),
        { closeButton: false, autoPan: false }
      );

      // Bind centered top hover tooltip on mouse devices; clicking/tapping opens the full popup on both PC & mobile
      if (supportsHover) {
        marker.bindTooltip(inst.name[language], {
          className: 'edu-pin-tooltip',
          direction: 'top',
          offset: [0, -18],
          opacity: 1,
        });
      }

      marker.on('click', () => {
        onSelectRef.current(inst);
      });

      marker.addTo(layerGroup);
      markerMapRef.current.set(inst.id, { marker, inst });
    }
  }, [institutions, language, t.openInGoogleMaps, t.noReviewsYet]);

  // Lightweight O(1) selection update + smooth camera transition (no marker rebuild, no parabolic zoom-out lag)
  useEffect(() => {
    const prevId = prevSelectedIdRef.current;
    const nextId = selectedInstitution?.id ?? null;

    if (prevId && prevId !== nextId) {
      const prevEntry = markerMapRef.current.get(prevId);
      if (prevEntry) {
        prevEntry.marker.setIcon(getPinIcon(prevEntry.inst.fundingType, false));
        prevEntry.marker.setZIndexOffset(0);
        prevEntry.marker.closeTooltip();
      }
    }

    if (nextId && nextId !== prevId) {
      const nextEntry = markerMapRef.current.get(nextId);
      if (nextEntry) {
        nextEntry.marker.setIcon(getPinIcon(nextEntry.inst.fundingType, true));
        nextEntry.marker.setZIndexOffset(1000);
      }
    }

    prevSelectedIdRef.current = nextId;

    const map = mapInstanceRef.current;
    if (!selectedInstitution) {
      map?.closePopup();
      if (prevId) {
        markerMapRef.current.get(prevId)?.marker.closeTooltip();
      }
      return;
    }

    focusInstitutionOnMap(selectedInstitution, true);
  }, [selectedInstitution, focusTrigger, focusInstitutionOnMap]);

  // Reset map to All Syria when Home logo is clicked
  useEffect(() => {
    if (resetTrigger === 0) return;
    const map = mapInstanceRef.current;
    if (!map) return;
    const size = map.getSize();
    if (size.x <= 0 || size.y <= 0) return;
    map.closePopup();
    const def = getDefaultMapView();
    map.setView(
      getAdjustedCenter(map, def.center, def.zoom, snapRef.current),
      def.zoom,
      {
        animate: true,
        duration: 0.5,
      }
    );
  }, [resetTrigger, getAdjustedCenter]);

  // Fly to governorate when user clicks a governorate chip on the map
  const handleGovernorateClick = (gov: GovernorateId | 'all') => {
    onSelectGovernorate(gov);
    const map = mapInstanceRef.current;
    if (!map) return;
    const size = map.getSize();
    if (size.x <= 0 || size.y <= 0) return;

    if (gov === 'all') {
      const def = getDefaultMapView();
      map.setView(
        getAdjustedCenter(map, def.center, def.zoom, snapRef.current),
        def.zoom,
        {
          animate: true,
          duration: 0.5,
        }
      );
    } else {
      const target = GOVERNORATES[gov];
      map.setView(
        getAdjustedCenter(map, target.center, target.zoom, snapRef.current),
        target.zoom,
        {
          animate: true,
          duration: 0.55,
        }
      );
    }
  };

  const handleResetMap = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const size = map.getSize();
    if (size.x <= 0 || size.y <= 0) return;
    const def = getDefaultMapView();
    map.setView(
      getAdjustedCenter(map, def.center, def.zoom, snapRef.current),
      def.zoom,
      {
        animate: true,
        duration: 0.5,
      }
    );
  };

  return (
    <div
      className={`relative isolate h-full w-full bg-zinc-100 dark:bg-zinc-950 edu-map-snap-${mobileSheetSnap}`}
    >
      {/* Floating Governorate Quick-Jump Bar */}
      <div className="edu-no-scrollbar pointer-events-none absolute inset-x-3 top-3 z-[1000] flex items-center gap-1.5 overflow-x-auto pb-1">
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-zinc-200/90 bg-white/95 p-1 pe-1.5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/95">
          <button
            type="button"
            onClick={() => handleGovernorateClick('all')}
            className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              activeGovernorate === 'all'
                ? 'bg-zinc-950 text-white dark:bg-teal-600'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            {t.allSyria}
          </button>
          {QUICK_GOVS.map((govId) => (
            <button
              key={govId}
              type="button"
              onClick={() => handleGovernorateClick(govId)}
              className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                activeGovernorate === govId
                  ? 'bg-teal-600 text-white'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
            >
              {GOVERNORATES[govId][language]}
            </button>
          ))}
        </div>
      </div>

      {/* Leaflet Canvas */}
      <div ref={mapContainerRef} className="relative z-0 h-full w-full" />

      {/* Bottom-left Floating Reset & Legend (tracks mobile sheet top edge cleanly) */}
      <div
        className={`pointer-events-none absolute left-3 z-[1000] flex-wrap items-center gap-2 transition-all duration-300 lg:bottom-4 lg:flex ${
          mobileSheetSnap === 'peek'
            ? 'bottom-[54px] flex'
            : mobileSheetSnap === 'half'
              ? 'bottom-[calc(54%+10px)] flex'
              : 'hidden'
        }`}
      >
        <button
          type="button"
          onClick={handleResetMap}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white/95 px-2.5 py-1.5 text-xs font-medium text-zinc-700 shadow-xs transition hover:bg-white dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <LocateFixed className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          <span>{t.resetMap}</span>
        </button>

        <div className="pointer-events-auto hidden items-center gap-3 rounded-lg border border-zinc-200/90 bg-white/95 px-2.5 py-1.5 text-xs font-medium text-zinc-600 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-300 sm:inline-flex">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                activeFundingTab === 'private' ? 'bg-teal-600/35' : 'bg-teal-600'
              }`}
            />
            {t.legendPublic}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                activeFundingTab === 'public' ? 'bg-sky-600/35' : 'bg-sky-600'
              }`}
            />
            {t.legendPrivate}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums text-zinc-400">
            <Compass className="h-3.5 w-3.5" />
            {institutions.length}
          </span>
        </div>
      </div>
    </div>
  );
});
