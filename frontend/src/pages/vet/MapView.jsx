import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import CountUp from '../../components/CountUp';
import UrgencyBadge from '../../components/UrgencyBadge';
import StatusBadge from '../../components/StatusBadge';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

function createUrgencyIcon(urgency = 'moderate', status = 'pending') {
  const isResolved = status?.toLowerCase() === 'resolved' || status?.toLowerCase() === 'treated';
  const u = urgency?.toLowerCase();

  let color = '#3b82f6';
  let badgeSymbol = '!';
  if (isResolved) {
    color = '#10b981';
    badgeSymbol = '✓';
  } else if (u === 'critical') {
    color = '#ef4444';
    badgeSymbol = '⚡';
  } else if (u === 'high') {
    color = '#f97316';
    badgeSymbol = '!';
  } else if (u === 'moderate') {
    color = '#eab308';
    badgeSymbol = '•';
  } else if (u === 'low') {
    color = '#10b981';
    badgeSymbol = '✓';
  }

  // Uber-style Lollipop Map Pin: circular head on top + vertical stem line + pinpoint ground anchor dot
  return L.divIcon({
    className: 'custom-lollipop-pin',
    html: `
      <div style="display: flex; flex-direction: column; align-items: center; cursor: pointer; filter: drop-shadow(0 3px 5px rgba(0,0,0,0.35)); pointer-events: auto;">
        <!-- Lollipop Circular Head -->
        <div style="width: 24px; height: 24px; border-radius: 50%; background: ${color}; border: 2px solid #ffffff; display: flex; align-items: center; justify-content: center; box-shadow: 0 1px 3px rgba(0,0,0,0.2);">
          <span style="font-size: 11px; font-weight: 900; color: #ffffff; line-height: 1;">
            ${badgeSymbol}
          </span>
        </div>
        <!-- Lollipop Vertical Stem -->
        <div style="width: 2px; height: 8px; background: #ffffff; margin-top: -1px; border-radius: 1px; box-shadow: 0 1px 2px rgba(0,0,0,0.25);"></div>
        <!-- Lollipop Ground Anchor Dot -->
        <div style="width: 4px; height: 4px; border-radius: 50%; background: ${color}; border: 1px solid #ffffff; margin-top: -1px;"></div>
      </div>
    `,
    iconSize: [24, 35],
    iconAnchor: [12, 34],
    popupAnchor: [0, -34]
  });
}

function ChangeView({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center && Array.isArray(center) && !isNaN(center[0]) && !isNaN(center[1])) {
      map.flyTo(center, zoom, { animate: true, duration: 1.2 });
    }
  }, [center?.[0], center?.[1], zoom, map]);
  return null;
}

function CaseMarker({ pos, icon, isTarget, rep, confidencePercent, onResetFocus }) {
  const markerRef = useRef(null);

  useEffect(() => {
    if (isTarget && markerRef.current) {
      const timer = setTimeout(() => {
        if (markerRef.current) {
          markerRef.current.openPopup();
        }
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [isTarget]);

  return (
    <Marker
      ref={markerRef}
      position={pos}
      icon={icon}
      eventHandlers={{
        popupclose: () => {
          if (isTarget) {
            onResetFocus?.();
          }
        },
      }}
    >
      <Popup
        eventHandlers={{
          remove: () => {
            if (isTarget) {
              onResetFocus?.();
            }
          },
        }}
      >
        <div className="p-3 space-y-2.5 max-w-xs text-slate-100 bg-[#061A14] rounded-2xl border border-emerald-500/20 shadow-2xl">
          {isTarget && (
            <div className="flex items-center justify-between gap-1.5 px-2.5 py-1 bg-emerald-500/20 border border-emerald-500/40 rounded-lg text-[11px] font-extrabold text-emerald-300">
              <div className="flex items-center gap-1.5 min-w-0">
                <span>🎯</span>
                <span className="truncate">Target Case Located from Registry</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  markerRef.current?.closePopup();
                  onResetFocus?.();
                }}
                className="w-4 h-4 rounded text-[11px] font-bold text-emerald-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                title="Close and reset focus"
              >
                ✕
              </button>
            </div>
          )}
          <div className="flex items-center justify-between border-b border-emerald-500/20 pb-1.5">
            <span className="font-mono text-xs font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800/40">
              #{rep.id}
            </span>
            <UrgencyBadge urgency={rep.prediction?.urgency} status={rep.status} size="sm" />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-black text-sm text-white leading-tight">
                {rep.prediction?.disease || 'Differential Diagnosis'}
              </h4>
              <span className="text-[10px] font-bold text-emerald-300 bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-800/40 shrink-0">
                {confidencePercent}% AI Match
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              📍 {rep.location?.village || 'Village'}, {rep.location?.district}
            </p>
          </div>

          <div className="text-xs bg-slate-900/90 p-2.5 rounded-xl border border-emerald-500/15 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Subject:</span>
              <span className="font-bold text-slate-200">
                {rep.animalType || 'Livestock'} ({rep.ageYears ? `${rep.ageYears} yrs` : 'Adult'})
              </span>
            </div>
            <div className="flex items-start justify-between gap-1">
              <span className="text-slate-400 shrink-0">Symptoms:</span>
              <span className="text-right text-rose-300 font-medium">
                {Array.isArray(rep.symptoms) && rep.symptoms.length > 0
                  ? rep.symptoms.slice(0, 3).map(s => String(s).replace(/_/g, ' ')).join(', ')
                  : 'Fever, oral lesions'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Owner:</span>
              <span className="font-semibold text-slate-300">{rep.farmer?.name || 'Local Producer'}</span>
            </div>
          </div>

          <div className="pt-1 flex items-center justify-between gap-2">
            <StatusBadge status={rep.status} size="sm" />
            <Link
              to={`/cases/${rep.id}`}
              className="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition shadow-md flex items-center gap-1 cursor-pointer"
            >
              <span>Inspect Case</span>
              <span>→</span>
            </Link>
          </div>
        </div>
      </Popup>
    </Marker>
  );
}

export default function MapView() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const focusCaseId = searchParams.get('caseId');
  const focusLat = searchParams.get('lat');
  const focusLng = searchParams.get('lng');

  const isHowrah = user?.district?.toLowerCase() === 'howrah';
  const initialCenter = isHowrah ? [22.5958, 88.2636] : [18.3975, 74.0970];

  const [reports, setReports] = useState([]);
  const [outbreaks, setOutbreaks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedUrgency, setSelectedUrgency] = useState('ALL');
  const [showOutbreakRadius, setShowOutbreakRadius] = useState(true);
  const [showResolvedCases, setShowResolvedCases] = useState(true);
  const [clusterOnly, setClusterOnly] = useState(false);
  const [mapCenter, setMapCenter] = useState(initialCenter);
  const [mapZoom, setMapZoom] = useState(11);

  // Synchronize target case coordinate focus from URL query parameters
  useEffect(() => {
    if (focusLat && focusLng) {
      const lat = Number(focusLat);
      const lng = Number(focusLng);
      if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
        setMapCenter([lat, lng]);
        setMapZoom(16);
      }
    } else if (focusCaseId && reports.length > 0) {
      const found = reports.find(r => 
        String(r.id).toLowerCase() === String(focusCaseId).toLowerCase() ||
        String(r.dbId) === String(focusCaseId) ||
        (String(r.id).replace(/\D/g, '') !== '' && 
         String(r.id).replace(/\D/g, '') === String(focusCaseId).replace(/\D/g, ''))
      );
      if (found && found.location?.lat && found.location?.lng) {
        setMapCenter([Number(found.location.lat), Number(found.location.lng)]);
        setMapZoom(16);
      }
    }
  }, [focusLat, focusLng, focusCaseId, reports]);

  useEffect(() => {
    async function loadMapData() {
      setLoading(true);
      try {
        const [repData, obData] = await Promise.all([
          api.getReports(),
          api.getOutbreaks()
        ]);
        const cleanRep = Array.isArray(repData) ? repData : [];
        const cleanOb = Array.isArray(obData) ? obData : [];
        setReports(cleanRep);
        setOutbreaks(cleanOb);

        if (focusLat && focusLng) {
          const lat = Number(focusLat);
          const lng = Number(focusLng);
          if (!isNaN(lat) && !isNaN(lng)) {
            setMapCenter([lat, lng]);
            setMapZoom(16);
          }
        } else if (focusCaseId) {
          const found = cleanRep.find(r => 
            String(r.id).toLowerCase() === String(focusCaseId).toLowerCase() ||
            String(r.dbId) === String(focusCaseId) ||
            (String(r.id).replace(/\D/g, '') !== '' && 
             String(r.id).replace(/\D/g, '') === String(focusCaseId).replace(/\D/g, ''))
          );
          if (found && found.location?.lat && found.location?.lng) {
            setMapCenter([Number(found.location.lat), Number(found.location.lng)]);
            setMapZoom(16);
          }
        } else if (cleanOb.length > 0 && cleanOb[0].latitude) {
          setMapCenter([Number(cleanOb[0].latitude), Number(cleanOb[0].longitude)]);
          setMapZoom(12);
        } else if (cleanRep.length > 0 && cleanRep[0].location?.lat) {
          setMapCenter([Number(cleanRep[0].location.lat), Number(cleanRep[0].location.lng)]);
          setMapZoom(11);
        }
      } catch (err) {
        console.error("Map data error:", err);
      } finally {
        setLoading(false);
      }
    }
    loadMapData();
  }, [focusLat, focusLng, focusCaseId]);

  const filteredReports = reports.filter((r) => {
    // ALWAYS preserve the explicitly inspected target case, regardless of urgency/resolved filters
    const isThisTarget = Boolean(
      focusCaseId && (
        String(r.id).toLowerCase() === String(focusCaseId).toLowerCase() ||
        String(r.dbId) === String(focusCaseId) ||
        (String(r.id).replace(/\D/g, '') !== '' && 
         String(r.id).replace(/\D/g, '') === String(focusCaseId).replace(/\D/g, ''))
      )
    );
    if (isThisTarget) return true;

    const isResolved = r.status?.toLowerCase() === 'resolved' || r.status?.toLowerCase() === 'treated';
    const isNegative = r.labResult?.toLowerCase() === 'negative' || r.lab_result?.toLowerCase() === 'negative';

    if (isNegative) return false;
    if (!showResolvedCases && isResolved) return false;
    if (selectedUrgency !== 'ALL' && !isResolved && r.prediction?.urgency?.toLowerCase() !== selectedUrgency.toLowerCase()) return false;

    if (clusterOnly) {
      const belongsToCluster = outbreaks.some((ob) => {
        const matchDistrict = String(ob.district).toLowerCase() === String(r.location?.district).toLowerCase();
        const diseaseA = (ob.diseaseName || ob.disease || '').toLowerCase();
        const diseaseB = (r.prediction?.disease || '').toLowerCase();
        const cleanA = diseaseA.replace(/[\s_-]+/g, '');
        const cleanB = diseaseB.replace(/[\s_-]+/g, '');
        const matchDisease = cleanA.includes(cleanB) || cleanB.includes(cleanA);
        return matchDistrict && matchDisease;
      });
      return belongsToCluster;
    }

    return true;
  });

  const assignedDistrict = user?.district || 'Pune';
  const assignedBlock = user?.block || 'Haveli';

  const mySectorReports = reports.filter(r => {
    const d = String(r.location?.district || r.district || '').toLowerCase();
    const myD = assignedDistrict.toLowerCase();
    return d.includes(myD) || myD.includes(d);
  });

  let mySectorCoords = assignedDistrict.toLowerCase().includes('howrah') 
    ? [22.6089, 88.3095] 
    : [18.4350, 73.7650];

  if (mySectorReports.length > 0) {
    const validCoords = mySectorReports.filter(r => r.location?.lat && r.location?.lng);
    if (validCoords.length > 0) {
      const avgLat = validCoords.reduce((acc, r) => acc + Number(r.location.lat), 0) / validCoords.length;
      const avgLng = validCoords.reduce((acc, r) => acc + Number(r.location.lng), 0) / validCoords.length;
      mySectorCoords = [avgLat, avgLng];
    }
  }

  const handleDistrictJump = (coords, zoom = 12) => {
    setMapCenter(coords);
    setMapZoom(zoom);
  };

  const handleResetFocus = () => {
    setSearchParams({}, { replace: true });
    setMapCenter(mySectorCoords);
    setMapZoom(12);
  };

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] overflow-hidden bg-slate-950">
      
      {/* Dynamic Tile / Network Syncing Badge */}
      {loading && (
        <div className="absolute top-4 right-4 z-[1000] van-card px-3.5 py-2 flex items-center gap-2 text-xs text-emerald-400 border-emerald-500/30 shadow-lg pointer-events-none">
          <span className="animate-spin text-sm">⏳</span>
          <span>Synchronizing Geospatial Telemetry...</span>
        </div>
      )}

      {/* Floating Island: Top-Left Controls & Dynamic Sector Jumps */}
      <div className="absolute top-4 left-4 z-[999] flex flex-col gap-2 max-w-md sm:max-w-2xl pointer-events-auto">
        <div className="van-card p-3 shadow-xl space-y-2 border-emerald-500/30">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-emerald-500/15 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">🗺️</span>
              <span className="text-xs font-extrabold text-slate-900 dark:text-white tracking-tight">
                Geospatial Surveillance Map
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
              <CountUp end={filteredReports.length} /> Plotted (<CountUp end={filteredReports.filter(r => r.status?.toLowerCase() === 'resolved').length} /> Sentinels)
            </span>
          </div>

          {focusCaseId && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold animate-in fade-in duration-200">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
                <span className="truncate">🎯 Focused Pin: <strong className="font-mono text-white">{focusCaseId}</strong></span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleResetFocus}
                  className="px-2 py-0.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 text-[10px] font-bold border border-emerald-500/30 transition cursor-pointer"
                >
                  Reset Map
                </button>
                <button
                  type="button"
                  onClick={handleResetFocus}
                  className="w-5 h-5 rounded-lg bg-emerald-950/80 hover:bg-rose-950/80 text-emerald-300 hover:text-rose-200 text-xs font-bold border border-emerald-500/30 hover:border-rose-500/40 flex items-center justify-center transition cursor-pointer"
                  title="Close focused view"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {/* Dynamic Sector Quick Jumps */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 text-xs">
            {/* National View */}
            <button
              onClick={() => handleDistrictJump([20.5937, 78.9629], 5)}
              className="whitespace-nowrap px-3 py-1 rounded-lg border border-slate-200 dark:border-emerald-500/20 bg-white/80 dark:bg-[#061A14]/80 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:bg-emerald-500/10 transition shrink-0 cursor-pointer"
            >
              🇮🇳 All India
            </button>

            {/* Vet Assigned Sector (Primary Highlighted Beacon) */}
            <button
              onClick={() => handleDistrictJump(mySectorCoords, 13)}
              className="whitespace-nowrap px-3 py-1 rounded-lg border border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold hover:bg-emerald-500/30 transition shrink-0 cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              <span>🎯 My Sector: {assignedBlock ? `${assignedBlock} (${assignedDistrict})` : assignedDistrict}</span>
            </button>

            {/* Active Outbreaks & Containment Sectors (Dynamic from Database) */}
            {outbreaks
              .filter(ob => {
                const act = Number(ob.activeCases !== undefined ? ob.activeCases : (ob.caseCount || ob.casesCount || 0));
                return ob.status?.toLowerCase() === 'active' || act > 0;
              })
              .map(ob => {
                const act = Number(ob.activeCases !== undefined ? ob.activeCases : (ob.caseCount || ob.casesCount || 0));
                const blockLabel = ob.village || ob.block || ob.district || 'Sector';
                const diseaseShort = (ob.diseaseName || ob.disease || 'Alert').replace(/_/g, ' ').split(' ')[0];
                const lat = Number(ob.latitude) || (String(ob.district).toLowerCase().includes('howrah') ? 22.6089 : 18.4350);
                const lng = Number(ob.longitude) || (String(ob.district).toLowerCase().includes('howrah') ? 88.3095 : 73.7650);

                const isRed = act >= 5;
                const borderClass = isRed 
                  ? 'border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20' 
                  : 'border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20';

                return (
                  <button
                    key={ob.id}
                    onClick={() => handleDistrictJump([lat, lng], 13)}
                    className={`whitespace-nowrap px-3 py-1 rounded-lg border ${borderClass} text-[11px] font-bold transition shrink-0 cursor-pointer flex items-center gap-1`}
                  >
                    <span>📍</span>
                    <span>{blockLabel} ({diseaseShort})</span>
                    <span className="text-[10px] font-mono opacity-80">[{act}]</span>
                  </button>
                );
              })}
          </div>
        </div>
      </div>

      {/* Floating Island: Top-Right Filters & Toggles */}
      <div className="absolute top-4 right-4 z-[999] flex flex-col items-end gap-2 pointer-events-auto">
        <div className="van-card p-3 shadow-xl space-y-2 border-emerald-500/30 max-w-xs">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-emerald-500/15 pb-1.5">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Surveillance Filter
            </span>
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#061A14] p-0.5 rounded-lg border border-slate-200 dark:border-emerald-500/20">
              {['ALL', 'CRITICAL', 'HIGH'].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setSelectedUrgency(lvl)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                    selectedUrgency === lvl
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-emerald-600"
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 w-full">
            <button
              onClick={() => setShowOutbreakRadius(!showOutbreakRadius)}
              className={`px-2 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                showOutbreakRadius
                  ? "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/40"
                  : "bg-slate-100 dark:bg-[#061A14] text-slate-500 border-slate-200 dark:border-slate-800"
              }`}
              title="Toggle Outbreak Containment Buffer Ring"
            >
              <span>{showOutbreakRadius ? "🛡️" : "⚪"}</span>
              <span>Containment</span>
            </button>

            <button
              onClick={() => setShowResolvedCases(!showResolvedCases)}
              className={`px-2 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                showResolvedCases
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/40"
                  : "bg-slate-100 dark:bg-[#061A14] text-slate-500 border-slate-200 dark:border-slate-800"
              }`}
              title="Toggle historical resolved cases"
            >
              <span>{showResolvedCases ? "✓" : "👁️"}</span>
              <span>{showResolvedCases ? "All Cases" : "Active Only"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Floating Island: Bottom-Right Legend */}
      <div className="absolute bottom-6 right-4 z-[999] van-card p-3 shadow-xl space-y-1.5 text-[11px] pointer-events-auto border-emerald-500/30">
        <div className="font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-emerald-500/15 pb-1 flex items-center gap-1.5">
          <span>📡</span>
          <span>Surveillance Legend</span>
        </div>
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-xs shrink-0" />
          <span>Critical Urgency (FMD/HS)</span>
        </div>
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-xs shrink-0" />
          <span>High Urgency (LSD/PPR)</span>
        </div>
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-xs shrink-0" />
          <span>Resolved Case (Verified ✓)</span>
        </div>
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <span className="w-2.5 h-2.5 rounded-full border border-rose-500 bg-rose-500/20 shrink-0" />
          <span>Outbreak Containment Ring</span>
        </div>
      </div>

      {/* 100% Full Bleed Map Container with OpenStreetMap Tiles */}
      <MapContainer
        center={mapCenter}
        zoom={mapZoom}
        scrollWheelZoom={true}
        className="w-full h-full"
      >
        <ChangeView center={mapCenter} zoom={mapZoom} />

        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {/* ML Epizootic Containment & Quarantine Rings */}
        {showOutbreakRadius && (() => {
          const renderedSectors = new Set();
          return outbreaks
            .filter((ob) => {
              const status = String(ob.status || '').toLowerCase();
              const count = Number(ob.activeCases !== undefined ? ob.activeCases : (ob.caseCount || ob.casesCount || 0));
              // Strict Threshold: Containment ring ONLY drawn if Active and >= 3 confirmed cases
              // Resolved outbreaks completely dissolve and are never drawn on map
              return status === 'active' && count >= 3;
            })
            .filter((ob) => {
              const key = `${String(ob.district || '').toLowerCase()}-${String(ob.block || '').toLowerCase()}-${String(ob.diseaseName || ob.disease || '').toLowerCase()}`;
              if (renderedSectors.has(key)) return false;
              renderedSectors.add(key);
              return true;
            })
            .map((ob) => {
              const defaultLat = isHowrah ? 22.6089 : 18.3960;
              const defaultLng = isHowrah ? 88.3095 : 74.0950;

              // Dynamically calculate centroid of matching cluster reports in the same block/disease so circle wraps directly around the pins
              const obBlock = String(ob.block || '').toLowerCase();
              const matchingReports = reports.filter((r) => {
                if (ob.id && r.outbreakId === ob.id) return true;
                const rDis = String(r.prediction?.disease || '').toLowerCase();
                const obDis = String(ob.diseaseName || ob.disease || '').toLowerCase();
                const rDist = String(r.location?.district || '').toLowerCase();
                const obDist = String(ob.district || '').toLowerCase();
                const rBlock = String(r.location?.block || r.location?.village || '').toLowerCase();
                const blockMatches = !obBlock || rBlock.includes(obBlock) || obBlock.includes(rBlock);
                return rDis === obDis && (rDist.includes(obDist) || obDist.includes(rDist)) && blockMatches;
              });

              let centerLat = Number(ob.latitude);
              let centerLng = Number(ob.longitude);

              if (matchingReports.length > 0) {
                const valid = matchingReports.filter((r) => Number(r.location?.lat) && Number(r.location?.lng));
                if (valid.length > 0) {
                  centerLat = valid.reduce((sum, r) => sum + Number(r.location.lat), 0) / valid.length;
                  centerLng = valid.reduce((sum, r) => sum + Number(r.location.lng), 0) / valid.length;
                }
              }

              if (!centerLat) centerLat = defaultLat;
              if (!centerLng) centerLng = defaultLng;
              const coords = [centerLat, centerLng];

              const activeCount = Number(ob.activeCases !== undefined ? ob.activeCases : (ob.caseCount || ob.casesCount || 0));
              const resolvedCount = Number(ob.resolvedCases !== undefined ? ob.resolvedCases : 0);
              const isResolved = ob.status?.toLowerCase() === 'resolved' || activeCount === 0;

              // If resolved, the ring completely dissolves (no green circle clutter)
              if (isResolved || activeCount < 3) {
                return null;
              }

              const isRed = activeCount >= 5;
              const zoneBadgeText = isRed ? 'Red Zone • Active Quarantine' : 'Orange Zone • Buffer Surveillance';
              const zoneColor = isRed ? '#ef4444' : '#f97316';
              const zoneBadgeClass = isRed ? 'bg-rose-500/20 text-rose-300 border-rose-500/40' : 'bg-orange-500/20 text-orange-300 border-orange-500/40';

              // Containment radius calibrated
              const isHowrahOb = String(ob.district || '').toLowerCase().includes('howrah');
              let radiusKm = isHowrahOb
                ? 3.5
                : (Number(ob.radiusKm) > 0 ? Number(ob.radiusKm) : (activeCount >= 5 ? 5 : 3));

              return (
                <Circle
                  key={ob.id}
                  center={coords}
                  radius={radiusKm * 1000}
                  pathOptions={{
                    color: zoneColor,
                    fillColor: zoneColor,
                    fillOpacity: 0.14,
                    weight: 2,
                    dashArray: '6, 6'
                  }}
                >
                  <Popup>
                    <div className="p-3 space-y-2.5 max-w-xs text-slate-100 bg-[#061A14] rounded-2xl border border-emerald-500/20 shadow-2xl">
                      <div className="flex items-center justify-between border-b border-emerald-500/20 pb-1.5">
                        <span className="font-mono text-xs font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800/40">
                          {ob.id}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${zoneBadgeClass}`}>
                          {zoneBadgeText}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <h4 className="font-black text-sm text-white leading-tight">
                          {ob.diseaseName || ob.disease}
                        </h4>

                        {/* Both Active and Treated Cases Displayed */}
                        <div className="flex items-center gap-2 pt-0.5">
                          <span className="text-[11px] font-bold text-rose-300 bg-rose-950/80 px-2 py-0.5 rounded-lg border border-rose-800/40 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                            <span><CountUp end={activeCount} /> Active</span>
                          </span>
                          <span className="text-[11px] font-bold text-emerald-300 bg-emerald-950/80 px-2 py-0.5 rounded-lg border border-emerald-800/40 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            <span><CountUp end={resolvedCount} /> Treated</span>
                          </span>
                        </div>

                        <p className="text-xs text-slate-400 mt-0.5">
                          📍 {ob.village || ob.block || 'Central'}, {ob.district}
                        </p>
                        <div className="text-slate-400 text-[10px] flex items-center gap-1">
                          <span>🛡️</span>
                          <span className="font-semibold text-emerald-300">{radiusKm} km</span>
                          <span>quarantine containment buffer</span>
                        </div>
                      </div>

                      {ob.liveWeather && (
                        <div className="text-[10px] text-emerald-300 bg-emerald-950/70 px-2.5 py-1.5 rounded-xl border border-emerald-500/30 flex items-center justify-between font-mono">
                          <span>🌡️ {ob.liveWeather.temperature || '30°C'}</span>
                          <span>💧 {ob.liveWeather.humidity || '75%'}</span>
                          <span>🌧️ {ob.liveWeather.rainfall || '0.0mm'}</span>
                        </div>
                      )}

                      {ob.advisory && (
                        <div className="text-[10px] text-slate-300 italic bg-emerald-950/40 p-2 rounded-xl border border-emerald-500/20">
                          📋 {ob.advisory}
                        </div>
                      )}

                      <div className="pt-1">
                        <Link
                          to={`/cases?disease=${encodeURIComponent(ob.diseaseName || ob.disease || '')}&outbreak=${encodeURIComponent(ob.id || '')}&district=${encodeURIComponent(ob.district || '')}`}
                          className="w-full py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold text-center block transition shadow-md cursor-pointer"
                        >
                          Inspect Cluster Cases in Registry →
                        </Link>
                      </div>
                    </div>
                  </Popup>
                </Circle>
              );
            });
        })()}

        {/* Case Markers */}
        {(() => {
          const coordCounts = {};
          filteredReports.forEach((r) => {
            const baseLat = Number(r.location?.lat) || 18.3960;
            const baseLng = Number(r.location?.lng) || 74.0950;
            const key = `${baseLat.toFixed(4)},${baseLng.toFixed(4)}`;
            coordCounts[key] = (coordCounts[key] || 0) + 1;
          });
          const coordIndices = {};

          return filteredReports.map((rep) => {
            const baseLat = Number(rep.location?.lat) || 18.3960;
            const baseLng = Number(rep.location?.lng) || 74.0950;
            const key = `${baseLat.toFixed(4)},${baseLng.toFixed(4)}`;
            const totalAtCoord = coordCounts[key] || 1;
            const indexAtCoord = coordIndices[key] || 0;
            coordIndices[key] = indexAtCoord + 1;

            let pos = [baseLat, baseLng];
            if (totalAtCoord > 1) {
              const angle = (2 * Math.PI * indexAtCoord) / totalAtCoord;
              // Natural micro-jitter (~60-120m) rather than a rigid circular flower
              const radius = 0.0006 + (indexAtCoord % 3) * 0.00035;
              const offsetLat = radius * Math.cos(angle);
              const offsetLng = radius * Math.sin(angle);
              pos = [baseLat + offsetLat, baseLng + offsetLng];
            }

            const icon = createUrgencyIcon(rep.prediction?.urgency, rep.status);
            const rawConf = Number(rep.prediction?.confidence);
            const confidencePercent = isNaN(rawConf) || rawConf <= 0
              ? 88
              : rawConf <= 1
                ? Math.round(rawConf * 100)
                : Math.round(rawConf);

            const isTarget = Boolean(
              focusCaseId && (
                String(rep.id).toLowerCase() === String(focusCaseId).toLowerCase() ||
                String(rep.dbId) === String(focusCaseId) ||
                (String(rep.id).replace(/\D/g, '') !== '' && 
                 String(rep.id).replace(/\D/g, '') === String(focusCaseId).replace(/\D/g, ''))
              )
            );

            return (
              <CaseMarker
                key={rep.id}
                pos={pos}
                icon={icon}
                isTarget={isTarget}
                rep={rep}
                confidencePercent={confidencePercent}
                onResetFocus={handleResetFocus}
              />
            );
        });
        })()}

      </MapContainer>
    </div>
  );
}
