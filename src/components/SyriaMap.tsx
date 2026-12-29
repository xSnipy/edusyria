import L from 'leaflet';
import { Compass, Info, LocateFixed, Navigation, Star, X } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import { FUNDING_LABELS, GOVERNORATES, UI_TEXT } from '../i18n/translations';
import { getGoogleMapsDirectionsUrl } from '../services/institutionService';
import type {
  FundingTab,
  GovernorateId,
  Institution,
  Language,
} from '../types/institution';

interface SyriaMapProps {
  language: Language;
  institutions: Institution[];
  selectedInstitution: Institution | null;
  onSelectInstitution: (inst: Institution) => void;
  onClearSelection: () => void;
  onOpenDetails: () => void;
  isVisible: boolean;
  activeFundingTab: FundingTab;
  activeGovernorate: GovernorateId | 'all';
  onSelectGovernorate: (gov: GovernorateId | 'all') => void;
  focusTrigger: number;
  resetTrigger: number;
}

const SYRIA_DEFAULT_CENTER: [number, number] = [34.75, 37.6];
const SYRIA_DEFAULT_ZOOM = 7;

function getDefaultMapView(): { center: [number, number]; zoom: number } {
  if (typeof window !== 'undefined' && window.innerWidth < 640) {
    return { center: [34.9, 38.4], zoom: 6 };
  }
  return { center: SYRIA_DEFAULT_CENTER, zoom: SYRIA_DEFAULT_ZOOM };
}

// Cache reusable base DivIcons by fundingType so marker creation does zero redundant string/icon work
const SVG_GRAD = `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/></svg>`;
const SVG_GLOBE = `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`;

function getPinIcon(fundingType: Institution['fundingType'], isSelected: boolean): L.DivIcon {
  const bg =
    fundingType === 'private'
      ? '#0284c7'
      : fundingType === 'virtual'
        ? '#d97706'
        : '#0d9488';
  const svgIcon = fundingType === 'virtual' ? SVG_GLOBE : SVG_GRAD;

  return L.divIcon({
    className: 'edu-pin-wrapper',
    html: `<div class="edu-pin ${
      isSelected ? 'edu-pin--selected' : ''
    }" style="background:${bg}">${svgIcon}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18],
  });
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
  fee.textContent = inst.fees.summary[language];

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

export function SyriaMap({
  language,
  institutions,
  selectedInstitution,
  onSelectInstitution,
  onClearSelection,
  onOpenDetails,
  isVisible,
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
  const needsInitialCenterRef = useRef(false);
  const onSelectRef = useRef(onSelectInstitution);
  const selectedRef = useRef<Institution | null>(selectedInstitution);

  useEffect(() => {
    onSelectRef.current = onSelectInstitution;
  }, [onSelectInstitution]);

  useEffect(() => {
    selectedRef.current = selectedInstitution;
  }, [selectedInstitution]);

  const focusInstitutionOnMap = useCallback(
    (inst: Institution, animate: boolean) => {
      const map = mapInstanceRef.current;
      const el = mapContainerRef.current;
      if (!map || !el || el.clientWidth === 0 || el.clientHeight === 0) return;

      const size = map.getSize();
      if (size.x <= 0 || size.y <= 0) return;

      const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
      const rawLatLng = L.latLng(inst.coordinates.lat, inst.coordinates.lng);
      const currentZoom = map.getZoom();
      const targetZoom = Math.max(currentZoom, 14);

      // On phones, shift map center slightly lower so the pin rests cleanly above the bottom card
      const targetCenter = isDesktop
        ? rawLatLng
        : map.unproject(
            map.project(rawLatLng, targetZoom).add([0, 75]),
            targetZoom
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
      if (isDesktop && entry) {
        entry.marker.openPopup();
      } else {
        map.closePopup();
      }
    },
    []
  );

  // Initialize Leaflet Map once with smooth zoom/tile settings
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const container = mapContainerRef.current;
    needsInitialCenterRef.current =
      container.clientWidth === 0 || container.clientHeight === 0;

    const initialView = getDefaultMapView();
    const map = L.map(container, {
      center: initialView.center,
      zoom: initialView.zoom,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: true,
      zoomSnap: 0.5,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 90,
      zoomAnimation: true,
      fadeAnimation: true,
      markerZoomAnimation: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      // Key optimization: avoid fetching/decoding intermediate tiles mid-zoom & keep nearby tiles buffered
      updateWhenZooming: false,
      updateWhenIdle: true,
      keepBuffer: 4,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    markersLayerRef.current = layerGroup;

    // Only invalidateSize when dimensions actually change (e.g. mobile List/Map toggle or window resize)
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      if (w <= 0 || h <= 0) return;
      const wasHidden = lastSizeRef.current.w === 0 || lastSizeRef.current.h === 0;
      if (lastSizeRef.current.w === w && lastSizeRef.current.h === h) return;
      lastSizeRef.current = { w, h };
      map.invalidateSize({ animate: false });

      if (wasHidden) {
        if (selectedRef.current) {
          focusInstitutionOnMap(selectedRef.current, false);
        } else if (needsInitialCenterRef.current) {
          needsInitialCenterRef.current = false;
          const def = getDefaultMapView();
          map.setView(def.center, def.zoom, {
            animate: false,
          });
        }
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, [focusInstitutionOnMap]);

  // Re-sync Leaflet dimensions & position right after toggling to mobile Map view
  useEffect(() => {
    if (!isVisible) return;
    const map = mapInstanceRef.current;
    if (!map) return;

    let timerId: number | null = null;
    const rafId = requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
      if (selectedRef.current) {
        focusInstitutionOnMap(selectedRef.current, false);
      } else if (needsInitialCenterRef.current) {
        needsInitialCenterRef.current = false;
        const def = getDefaultMapView();
        map.setView(def.center, def.zoom, {
          animate: false,
        });
      }
      timerId = window.setTimeout(() => {
        map.invalidateSize({ animate: false });
      }, 90);
    });

    return () => {
      cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [isVisible, focusInstitutionOnMap]);

  // Build markers ONLY when filtered list or language changes (never tear down all markers on selection!)
  useEffect(() => {
    const layerGroup = markersLayerRef.current;
    if (!layerGroup) return;

    layerGroup.clearLayers();
    markerMapRef.current.clear();

    const currentSelectedId = prevSelectedIdRef.current;
    const supportsHover = window.matchMedia('(hover: hover)').matches;

    for (const inst of institutions) {
      const isSelected = currentSelectedId === inst.id;
      const marker = L.marker(
        [inst.coordinates.lat, inst.coordinates.lng],
        {
          icon: getPinIcon(inst.fundingType, isSelected),
          zIndexOffset: isSelected ? 1000 : 0,
        }
      );

      const popupEl = buildPopupElement(
        inst,
        language,
        t.openInGoogleMaps,
        t.noReviewsYet
      );

      // autoPan: false prevents popup positioning from fighting flyTo/setView animations
      marker.bindPopup(popupEl, { closeButton: false, autoPan: false });

      // Only bind hover tooltips on mouse devices so touch screens don't get stuck tooltips
      if (supportsHover) {
        marker.bindTooltip(inst.name[language], {
          direction: 'top',
          offset: [0, -14],
          opacity: 0.92,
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
    map.setView(def.center, def.zoom, {
      animate: true,
      duration: 0.5,
    });
  }, [resetTrigger]);

  // Fly to governorate when user clicks a governorate chip on the map
  const handleGovernorateClick = (gov: GovernorateId | 'all') => {
    onSelectGovernorate(gov);
    const map = mapInstanceRef.current;
    if (!map) return;
    const size = map.getSize();
    if (size.x <= 0 || size.y <= 0) return;

    if (gov === 'all') {
      const def = getDefaultMapView();
      map.setView(def.center, def.zoom, {
        animate: true,
        duration: 0.5,
      });
    } else {
      const target = GOVERNORATES[gov];
      map.setView(target.center, target.zoom, {
        animate: true,
        duration: 0.55,
      });
    }
  };

  const handleResetMap = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const size = map.getSize();
    if (size.x <= 0 || size.y <= 0) return;
    const def = getDefaultMapView();
    map.setView(def.center, def.zoom, {
      animate: true,
      duration: 0.5,
    });
  };

  return (
    <div
      className={`relative isolate h-full w-full bg-slate-100 dark:bg-slate-950 ${
        selectedInstitution ? 'edu-map-has-card' : ''
      }`}
    >
      {/* Floating Governorate Quick-Jump Bar */}
      <div className="edu-no-scrollbar pointer-events-none absolute inset-x-3 top-3 z-[1000] flex items-center gap-1.5 overflow-x-auto pb-1">
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-slate-200/95 bg-white/95 p-1 shadow-sm dark:border-slate-700 dark:bg-slate-900/95">
          <button
            type="button"
            onClick={() => handleGovernorateClick('all')}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition lg:px-2.5 lg:py-1 lg:text-xs ${
              activeGovernorate === 'all'
                ? 'bg-slate-900 text-white dark:bg-teal-600'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t.allSyria}
          </button>
          {QUICK_GOVS.map((govId) => (
            <button
              key={govId}
              type="button"
              onClick={() => handleGovernorateClick(govId)}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition lg:px-2.5 lg:py-1 lg:text-xs ${
                activeGovernorate === govId
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {GOVERNORATES[govId][language]}
            </button>
          ))}
        </div>
      </div>

      {/* Leaflet Canvas */}
      <div ref={mapContainerRef} className="relative z-0 h-full w-full" />

      {/* Mobile Bottom Campus Preview Card when a pin is tapped on phones */}
      {selectedInstitution && (
        <div className="pointer-events-auto absolute inset-x-3 bottom-[76px] z-[1000] rounded-2xl border border-slate-200 bg-white/98 p-3.5 shadow-xl dark:border-slate-700 dark:bg-slate-900/98 lg:hidden">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                    selectedInstitution.fundingType === 'private'
                      ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                      : selectedInstitution.fundingType === 'virtual'
                        ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                  }`}
                >
                  {FUNDING_LABELS[selectedInstitution.fundingType][language]}
                </span>
                {selectedInstitution.reviewCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {selectedInstitution.rating.toFixed(1)}
                  </span>
                ) : (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {t.noReviewsYet}
                  </span>
                )}
              </div>

              <h3 className="text-base font-bold leading-snug text-slate-900 dark:text-slate-100">
                {selectedInstitution.name[language]}
              </h3>

              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {selectedInstitution.city[language]} •{' '}
                {selectedInstitution.fees.summary[language]}
              </p>
            </div>

            <button
              type="button"
              onClick={onClearSelection}
              className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label={t.close}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenDetails}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
            >
              <Info className="h-4 w-4" />
              <span>{t.viewDetails}</span>
            </button>

            <a
              href={getGoogleMapsDirectionsUrl(selectedInstitution, language)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <Navigation className="h-4 w-4" />
              <span>{t.directions}</span>
            </a>
          </div>
        </div>
      )}

      {/* Bottom-left Floating Reset & Legend */}
      <div
        className={`pointer-events-none absolute bottom-20 left-3 z-[1000] flex flex-wrap items-center gap-2 lg:bottom-4 ${
          selectedInstitution ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <button
          type="button"
          onClick={handleResetMap}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800 lg:text-xs"
        >
          <LocateFixed className="h-4 w-4 text-teal-600 dark:text-teal-400 lg:h-3.5 lg:w-3.5" />
          <span>{t.resetMap}</span>
        </button>

        <div className="pointer-events-auto hidden items-center gap-3 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs font-medium text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-300 sm:inline-flex">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                activeFundingTab === 'private' ? 'bg-teal-600/35' : 'bg-teal-600'
              }`}
            />
            {t.legendPublic}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                activeFundingTab === 'public' ? 'bg-sky-600/35' : 'bg-sky-600'
              }`}
            />
            {t.legendPrivate}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                activeFundingTab === 'private' ? 'bg-amber-600/35' : 'bg-amber-600'
              }`}
            />
            {t.legendVirtual}
          </span>
          <span className="inline-flex items-center gap-1 text-slate-400">
            <Compass className="h-3.5 w-3.5" />
            {institutions.length}
          </span>
        </div>
      </div>
    </div>
  );
}
