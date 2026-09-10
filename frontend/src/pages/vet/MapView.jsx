import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import UrgencyBadge from '../../components/UrgencyBadge';
import StatusBadge from '../../components/StatusBadge';

function createUrgencyIcon(urgency = 'low', status = 'pending') {
  const isResolved = status?.toLowerCase() === 'resolved' || status?.toLowerCase() === 'treated';
  const colors = {
    low: '#10b981',      
    moderate: '#f59e0b', 
    high: '#f97316',     
    critical: '#ef4444'  
  };
  const color = isResolved ? '#10b981' : (colors[urgency.toLowerCase()] || '#10b981');
  const iconEmoji = isResolved ? '✅' : urgency === 'critical' ? '⚠️' : urgency === 'high' ? '🚨' : '📍';

  return L.divIcon({
    className: 'custom-map-pin',
    html: `
      <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 38px; height: 38px;">
        ${!isResolved ? `<span style="position: absolute; width: 100%; height: 100%; border-radius: 9999px; background-color: ${color}; opacity: 0.45; animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;"></span>` : ''}
        <div style="width: 28px; height: 28px; border-radius: 9999px; background: linear-gradient(135deg, ${color}, #090D16); border: 2px solid #ffffff; box-shadow: 0 0 15px ${color}; display: flex; align-items: center; justify-content: center; color: white; font-size: 13px; font-weight: bold;">
          ${iconEmoji}
        </div>
      </div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    popupAnchor: [0, -20]
  });
}

function ChangeView({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom, { animate: true });
  }, [center, zoom, map]);
  return null;
}

export default function MapView() {
  const { user } = useAuth();
  const isHowrah = user?.district?.toLowerCase() === 'howrah';
  const initialCenter = isHowrah ? [22.5958, 88.2636] : [18.4350, 73.7650];

  const [reports, setReports] = useState([]);
  const [outbreaks, setOutbreaks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedUrgency, setSelectedUrgency] = useState('ALL');
  const [showOutbreakRadius, setShowOutbreakRadius] = useState(true);
  const [clusterOnly, setClusterOnly] = useState(true);
  const [mapCenter, setMapCenter] = useState(initialCenter);
  const [mapZoom, setMapZoom] = useState(10);

  useEffect(() => {
    async function loadMapData() {
      setLoading(true);
      try {
        const [repData, obData] = await Promise.all([
          api.getReports(),
          api.getOutbreaks()
        ]);
        setReports(repData);
        setOutbreaks(obData);

        if (obData && obData.length > 0 && obData[0].latitude) {
          setMapCenter([Number(obData[0].latitude), Number(obData[0].longitude)]);
          setMapZoom(11);
        } else if (repData && repData.length > 0 && repData[0].location?.lat) {
          setMapCenter([Number(repData[0].location.lat), Number(repData[0].location.lng)]);
          setMapZoom(10);
        }
      } catch (err) {
        console.error("Map data error:", err);
      } finally {
        setLoading(false);
      }
    }
    loadMapData();
  }, []);

  const activeOutbreaks = outbreaks.filter(ob => ob.status === 'Active' && Number(ob.casesCount) > 0);

  const filteredReports = reports.filter((r) => {
    const isResolved = r.status?.toLowerCase() === 'resolved' || r.status?.toLowerCase() === 'treated';
    const isNegative = r.labResult?.toLowerCase() === 'negative' || r.lab_result?.toLowerCase() === 'negative';

    if (isResolved || isNegative) {
      return false;
    }

    if (selectedUrgency !== 'ALL' && r.prediction?.urgency?.toLowerCase() !== selectedUrgency.toLowerCase()) {
      return false;
    }

    if (clusterOnly) {
      
      const inCluster = activeOutbreaks.some(ob => {
        const matchDistrict = String(ob.district).toLowerCase() === String(r.location?.district).toLowerCase();
        const rDisease = String(r.prediction?.disease || '').toLowerCase().replace(/[\s_]+/g, '');
        const obDisease = String(ob.disease || ob.diseaseName || '').toLowerCase().replace(/[\s_]+/g, '');
        return matchDistrict && (rDisease.includes(obDisease) || obDisease.includes(rDisease));
      });
      return inCluster;
    }

    return true;
  });

  const dynamicDistricts = reports.reduce((acc, rep) => {
    const dName = rep.location?.district || rep.location?.village;
    const lat = Number(rep.location?.lat);
    const lng = Number(rep.location?.lng);
    if (dName && lat && lng && !acc.find(item => item.name.toLowerCase() === dName.toLowerCase())) {
      acc.push({ name: dName, coords: [lat, lng] });
    }
    return acc;
  }, []);

  const handleDistrictJump = (coords, zoom = 10) => {
    setMapCenter(coords);
    setMapZoom(zoom);
  };

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col bg-[#080C15] text-slate-100 overflow-hidden">
      
      <div className="bg-[#0B101D]/95 backdrop-blur-xl border-b border-slate-800/90 px-4 py-3 z-20 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-lg shadow-black/40">
        
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">🗺️</span>
            <h1 className="text-sm sm:text-base font-black text-white">
              GIS Epidemiological Radar Map
            </h1>
          </div>
          <span className="text-xs font-mono font-bold bg-cyan-950/80 text-cyan-300 px-3 py-1 rounded-full border border-cyan-700/60 shadow-xs">
            {filteredReports.length} Cases Plotted
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
            {['ALL', 'CRITICAL', 'HIGH', 'MODERATE', 'LOW'].map((lvl) => (
              <button
                key={lvl}
                onClick={() => setSelectedUrgency(lvl)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  selectedUrgency === lvl
                    ? "bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowOutbreakRadius(!showOutbreakRadius)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
              showOutbreakRadius
                ? "bg-rose-950 text-rose-300 border-rose-600/70 shadow-sm"
                : "bg-slate-950 border-slate-800 text-slate-400"
            }`}
          >
            <span>🔥</span>
            <span>Hotspot Rings (10km)</span>
          </button>

          <button
            onClick={() => setClusterOnly(!clusterOnly)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
              clusterOnly
                ? "bg-cyan-950 text-cyan-300 border-cyan-600/70 shadow-sm"
                : "bg-slate-950 border-slate-800 text-slate-400"
            }`}
            title="When active, map exclusively displays cases belonging to epidemic outbreak clusters"
          >
            <span>🎯</span>
            <span>{clusterOnly ? "Outbreak Clusters Only" : "All Monitored Pins"}</span>
          </button>

          <div className="flex items-center gap-1 text-xs overflow-x-auto max-w-md">
            <button
              onClick={() => handleDistrictJump([20.5937, 78.9629], 5)}
              className="px-2.5 py-1 bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-700/60 rounded-lg font-bold transition whitespace-nowrap cursor-pointer"
            >
              🇮🇳 All India
            </button>
            <button
              onClick={() => handleDistrictJump([22.6455, 88.3491], 12)}
              className="px-2.5 py-1 bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/60 rounded-lg font-bold transition whitespace-nowrap cursor-pointer"
            >
              📍 Howrah (FMD)
            </button>
            <button
              onClick={() => handleDistrictJump([18.4350, 73.7650], 12)}
              className="px-2.5 py-1 bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-700/60 rounded-lg font-bold transition whitespace-nowrap cursor-pointer"
            >
              📍 Pune (Haveli - FMD)
            </button>
            <button
              onClick={() => handleDistrictJump([18.4650, 74.5820], 12)}
              className="px-2.5 py-1 bg-amber-950 hover:bg-amber-900 text-amber-300 border border-amber-700/60 rounded-lg font-bold transition whitespace-nowrap cursor-pointer"
            >
              📍 Pune (Daund - Anthrax)
            </button>
            <button
              onClick={() => handleDistrictJump([18.1519, 74.5778], 12)}
              className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg font-semibold transition whitespace-nowrap cursor-pointer"
            >
              📍 Baramati (LSD)
            </button>
          </div>

        </div>
      </div>

      <div className="relative flex-1 w-full h-full bg-[#090D16]">
        {loading && (
          <div className="absolute inset-0 z-30 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center text-cyan-300 font-bold text-sm">
            <span className="animate-spin text-2xl mr-2.5">⏳</span> Loading geospatial coordinates...
          </div>
        )}

        <MapContainer
          center={mapCenter}
          zoom={mapZoom}
          scrollWheelZoom={true}
          className="w-full h-full dark-map-tiles"
        >
          <ChangeView center={mapCenter} zoom={mapZoom} />

          <TileLayer
            attribution='&copy; <a href="https://www.esri.com/">Esri</a>, Maxar, Earthstar Geographics, and the GIS User Community'
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            maxZoom={19}
          />

          <TileLayer
            attribution='&copy; <a href="https://www.esri.com/">Esri</a>'
            url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
            maxZoom={19}
            opacity={0.92}
          />

          {showOutbreakRadius &&
            outbreaks
              .filter(ob => ob.status === 'Active' && Number(ob.casesCount) >= 3)
              .map((ob) => {
              const defaultLat = isHowrah ? 22.5958 : 18.5204;
              const defaultLng = isHowrah ? 88.2636 : 73.8567;
              const coords = [Number(ob.latitude) || defaultLat, Number(ob.longitude) || defaultLng];
              
              const zoneColorMap = {
                Green: '#10b981',   
                Yellow: '#eab308',  
                Orange: '#f97316',  
                Red: '#ef4444'      
              };
              const zoneColor = zoneColorMap[ob.riskZone] || (ob.riskScore >= 70 ? '#ef4444' : ob.riskScore >= 40 ? '#f97316' : ob.riskScore >= 20 ? '#eab308' : '#10b981');

              return (
                <Circle
                  key={ob.id}
                  center={coords}
                  radius={(Number(ob.radiusKm) || 10) * 1000}
                  pathOptions={{
                    color: zoneColor,
                    fillColor: zoneColor,
                    fillOpacity: 0.18,
                    weight: 2,
                    dashArray: '6, 6'
                  }}
                >
                  <Popup>
                    <div className="p-2.5 space-y-2.5 text-slate-100 max-w-xs">
                      <div className="flex items-center justify-between border-b border-slate-700/80 pb-1.5">
                        <span className="text-[10px] font-black uppercase tracking-wider text-rose-400">🔥 Epidemic Zone</span>
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded border"
                          style={{
                            color: zoneColor,
                            backgroundColor: `${zoneColor}18`,
                            borderColor: `${zoneColor}70`
                          }}
                        >
                          {ob.riskZone || 'Monitored'} Zone • {ob.status}
                        </span>
                      </div>

                      <div>
                        <div className="font-black text-sm text-white">{ob.diseaseName}</div>
                        <div className="text-xs text-slate-400">📍 {ob.block || 'Sector'}, {ob.district}</div>
                      </div>

                      <div className="text-xs bg-slate-900/95 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">ML Risk Score:</span>
                          <span className="font-bold" style={{ color: zoneColor }}>{ob.riskScore || 50}/100</span>
                        </div>
                        {ob.liveWeather && (
                          <div className="text-[11px] text-cyan-300 bg-cyan-950/60 px-2 py-1 rounded border border-cyan-800/40">
                            🌡️ {ob.liveWeather.temperature} • 💧 {ob.liveWeather.humidity} • 🌧️ {ob.liveWeather.rainfall}
                          </div>
                        )}
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">Active Unresolved Cases:</span>
                          <span className="font-bold text-rose-400">{ob.activeCases || ob.casesCount} cases</span>
                        </div>
                        {ob.resolvedCases > 0 && (
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">Resolved / Cleared:</span>
                            <span className="font-bold text-emerald-400">{ob.resolvedCases} cases</span>
                          </div>
                        )}
                        <div className="text-slate-400 text-[10px] flex items-center gap-1 pt-0.5">
                          <span>🛡️</span>
                          <span className="font-semibold text-rose-300">{ob.radiusKm || 10} km</span>
                          <span>surveillance & containment ring</span>
                        </div>
                      </div>

                      {ob.advisory && (
                        <div className="text-[10px] text-slate-400 italic bg-slate-950/80 p-2 rounded border border-slate-800">
                          📋 {ob.advisory}
                        </div>
                      )}

                      <div className="pt-1">
                        <Link
                          to="/cases"
                          className="w-full py-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-xl text-xs font-bold text-center block transition shadow-md"
                        >
                          Inspect Cluster Cases in Registry →
                        </Link>
                      </div>
                    </div>
                  </Popup>
                </Circle>
              );
            })}

          {(() => {
            const coordCounts = {};
            filteredReports.forEach((r) => {
              const baseLat = Number(r.location?.lat) || 18.5204;
              const baseLng = Number(r.location?.lng) || 73.8567;
              const key = `${baseLat.toFixed(4)},${baseLng.toFixed(4)}`;
              coordCounts[key] = (coordCounts[key] || 0) + 1;
            });
            const coordIndices = {};

            return filteredReports.map((rep) => {
              const baseLat = Number(rep.location?.lat) || 18.5204;
              const baseLng = Number(rep.location?.lng) || 73.8567;
              const key = `${baseLat.toFixed(4)},${baseLng.toFixed(4)}`;
              const totalAtCoord = coordCounts[key] || 1;
              const indexAtCoord = coordIndices[key] || 0;
              coordIndices[key] = indexAtCoord + 1;

              let pos = [baseLat, baseLng];
              if (totalAtCoord > 1) {
                const angle = (2 * Math.PI * indexAtCoord) / totalAtCoord;
                const offsetLat = 0.0022 * Math.cos(angle);
                const offsetLng = 0.0022 * Math.sin(angle);
                pos = [baseLat + offsetLat, baseLng + offsetLng];
              }

              const icon = createUrgencyIcon(rep.prediction?.urgency, rep.status);
              const rawConf = Number(rep.prediction?.confidence);
              const confidencePercent = isNaN(rawConf) || rawConf <= 0
                ? 88
                : rawConf <= 1
                  ? Math.round(rawConf * 100)
                  : Math.round(rawConf);

              return (
                <Marker key={rep.id} position={pos} icon={icon}>
                  <Popup>
                    <div className="p-2.5 space-y-2.5 max-w-xs text-slate-100">
                      <div className="flex items-center justify-between border-b border-slate-700/80 pb-1.5">
                        <span className="font-mono text-xs font-bold text-cyan-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                          {rep.id}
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
                          📍 {rep.location?.village || 'Village'}, {rep.location?.block ? `${rep.location.block}, ` : ''}{rep.location?.district}
                        </p>
                      </div>

                      <div className="text-xs bg-slate-900/95 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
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
                              : 'Fever, lesions'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Owner:</span>
                          <span className="font-semibold text-slate-300">{rep.farmer?.name || 'Local Farmer'}</span>
                        </div>
                      </div>

                      <div className="pt-1 flex items-center justify-between gap-2">
                        <StatusBadge status={rep.status} size="sm" />
                        <Link
                          to={`/cases/${rep.id}`}
                          className="px-3 py-1.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-xl text-xs font-bold transition shadow-md flex items-center gap-1 cursor-pointer"
                        >
                          <span>Inspect Case</span>
                          <span>→</span>
                        </Link>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            });
          })()}
        </MapContainer>

        <div className="absolute bottom-6 right-4 z-30 bg-slate-900/90 backdrop-blur-xl border border-slate-700/80 p-4 rounded-3xl shadow-2xl text-xs space-y-2 pointer-events-auto">
          <div className="font-black text-slate-200 border-b border-slate-800 pb-1.5 flex items-center gap-1.5">
            <span>📡</span>
            <span>Surveillance Legend</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-3 h-3 rounded-full bg-rose-500 shadow-sm shadow-rose-500 shrink-0 animate-ping" />
            <span className="font-medium">Critical Urgency (FMD/HS)</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-3 h-3 rounded-full bg-orange-500 shadow-sm shadow-orange-500 shrink-0" />
            <span className="font-medium">High Urgency (LSD/PPR/BQ)</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-3 h-3 rounded-full bg-amber-500 shadow-sm shadow-amber-500 shrink-0" />
            <span className="font-medium">Moderate Urgency</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500 shrink-0" />
            <span className="font-medium">Low Urgency / Routine</span>
          </div>
        </div>

      </div>
    </div>
  );
}
