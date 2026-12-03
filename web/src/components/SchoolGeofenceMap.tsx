import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { LatLng } from "../geo";

type BaseLayerId = "hybrid" | "satellite" | "streets" | "dark";

const BASE_LABELS: Array<{ id: BaseLayerId; label: string }> = [
  { id: "hybrid", label: "Гибрид (Спутник)" },
  { id: "satellite", label: "Спутник" },
  { id: "streets", label: "Схема улиц" },
  { id: "dark", label: "Тёмная" },
];

export default function SchoolGeofenceMap({
  center,
  radius,
  mode,
  polygon,
  onCenterChange,
  onPolygonChange,
}: {
  center: [number, number];
  radius: number;
  mode: "polygon" | "circle";
  polygon: LatLng[];
  onCenterChange: (lat: number, lng: number) => void;
  onPolygonChange: (next: LatLng[]) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);

  const [baseLayer, setBaseLayer] = useState<BaseLayerId>("hybrid");

  const propsRef = useRef({ mode, polygon, onCenterChange, onPolygonChange });
  propsRef.current = { mode, polygon, onCenterChange, onPolygonChange };

  // Инициализация карты один раз
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center,
      zoom: 17,
      zoomControl: true,
    });

    const baseGroup = L.layerGroup().addTo(map);
    const overlayGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    baseLayerGroupRef.current = baseGroup;
    overlayGroupRef.current = overlayGroup;

    map.on("click", (ev: L.LeafletMouseEvent) => {
      const lat = Number(ev.latlng.lat.toFixed(6));
      const lng = Number(ev.latlng.lng.toFixed(6));
      const current = propsRef.current;
      if (current.mode === "polygon") {
        if (current.polygon.length >= 50) return;
        current.onPolygonChange([...current.polygon, [lat, lng]]);
      } else {
        current.onCenterChange(lat, lng);
      }
    });

    const timer = window.setTimeout(() => map.invalidateSize(), 150);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      baseLayerGroupRef.current = null;
      overlayGroupRef.current = null;
    };
  }, []);

  // Переключение базового слоя карты (Esri Satellite / Carto)
  useEffect(() => {
    const group = baseLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (baseLayer === "hybrid" || baseLayer === "satellite") {
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { maxZoom: 19, attribution: "Esri World Imagery" },
      ).addTo(group);
      if (baseLayer === "hybrid") {
        L.tileLayer(
          "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
          { maxZoom: 19, opacity: 0.9 },
        ).addTo(group);
      }
    } else if (baseLayer === "streets") {
      L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
        { maxZoom: 19, attribution: "© OpenStreetMap, © CARTO" },
      ).addTo(group);
    } else {
      L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
        { maxZoom: 19, attribution: "© OpenStreetMap, © CARTO" },
      ).addTo(group);
    }
  }, [baseLayer]);

  // Синхронизация центра при вводе координат или смене пресета
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const [lat, lng] = center;
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const cur = map.getCenter();
      if (Math.abs(cur.lat - lat) > 0.002 || Math.abs(cur.lng - lng) > 0.002) {
        map.setView([lat, lng], Math.max(map.getZoom(), 17), { animate: true });
      }
    }
  }, [center]);

  // Перерисовка круга или вершин многоугольника
  useEffect(() => {
    const group = overlayGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (mode === "polygon") {
      if (polygon.length >= 3) {
        L.polygon(polygon, {
          color: "#2563eb",
          weight: 2.5,
          fillColor: "#3b82f6",
          fillOpacity: 0.25,
        }).addTo(group);
      } else if (polygon.length === 2) {
        L.polyline(polygon, {
          color: "#2563eb",
          weight: 2.5,
          dashArray: "6 4",
        }).addTo(group);
      }

      polygon.forEach(([ptLat, ptLng], idx) => {
        const icon = L.divIcon({
          className: "",
          html: `<div style="width:24px;height:24px;border-radius:9999px;background:#1d4ed8;color:#fff;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;cursor:grab;">${idx + 1}</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });

        const marker = L.marker([ptLat, ptLng], { icon, draggable: true }).addTo(group);
        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          const next = [...propsRef.current.polygon];
          next[idx] = [Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6))];
          propsRef.current.onPolygonChange(next);
        });
        marker.on("dblclick", (ev) => {
          L.DomEvent.stopPropagation(ev);
          const cur = propsRef.current.polygon;
          if (cur.length <= 3) return;
          propsRef.current.onPolygonChange(cur.filter((_, i) => i !== idx));
        });
      });
    } else {
      const [cLat, cLng] = center;
      if (Number.isFinite(cLat) && Number.isFinite(cLng)) {
        L.circle([cLat, cLng], {
          radius,
          color: "#2563eb",
          weight: 2.5,
          fillColor: "#3b82f6",
          fillOpacity: 0.2,
        }).addTo(group);

        const icon = L.divIcon({
          className: "",
          html: `<div style="width:20px;height:20px;border-radius:9999px;background:#1d4ed8;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);cursor:grab;"></div>`,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        });
        const marker = L.marker([cLat, cLng], { icon, draggable: true }).addTo(group);
        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          propsRef.current.onCenterChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        });
      }
    }
  }, [mode, polygon, center, radius]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {BASE_LABELS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setBaseLayer(item.id)}
              className={`sm text-xs ${
                baseLayer === item.id
                  ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-700"
                  : ""
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {mode === "polygon"
            ? "Клик по карте — добавить угол • перетащите точку для точной подгонки • 2×клик — удалить"
            : "Клик или перетаскивание маркера — центр геозоны"}
        </span>
      </div>
      <div
        ref={containerRef}
        className="h-80 w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
      />
    </div>
  );
}
