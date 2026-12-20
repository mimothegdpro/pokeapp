import { Building2, Compass, RotateCcw, Sparkles, TreePine } from 'lucide-react';
import { useRef, useState } from 'react';
import { getCollectorTitle, getXpForLevel, SHOP_STATIONS } from '../data/shopData';
import { QualityMode, ShopStationId } from '../data/types';

interface ShopWorldViewProps {
  level: number;
  xp: number;
  selectedTitle?: string;
  nearStationId: ShopStationId | null;
  playerPose: { x: number; z: number; yaw: number };
  qualityMode: QualityMode;
  onChangeQuality: (mode: QualityMode) => void;
  onMoveInput: (x: number, y: number) => void;
  onInteractStation: (id: ShopStationId) => void;
  onWalkToStation: (id: ShopStationId) => void;
  onGoOutside: () => void;
  onEnterShop: () => void;
  onResetCamera: () => void;
}

function getZoneLabel(x: number, z: number): string {
  if (z < 7.8 && Math.abs(x) < 10.6) return 'Flagship Card Shop';
  if (z >= 25.0) return 'Battle Stadium Plaza';
  if (z >= 20.5 && z < 25.0) return 'Main Boulevard';
  if (x <= -11.5) return 'Arcade Row';
  if (x >= 11.5) return 'Gallery District';
  return 'Fountain Plaza';
}

export function ShopWorldView({
  level,
  xp,
  selectedTitle,
  nearStationId,
  playerPose,
  qualityMode,
  onChangeQuality,
  onMoveInput,
  onInteractStation,
  onWalkToStation,
  onGoOutside,
  onEnterShop,
  onResetCamera,
}: ShopWorldViewProps) {
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [navExpanded, setNavExpanded] = useState(false);

  const nearStation = SHOP_STATIONS.find((s) => s.id === nearStationId) ?? null;
  const xpNeeded = getXpForLevel(level);
  const xpPct = Math.min(100, Math.round((xp / Math.max(1, xpNeeded)) * 100));
  const isInsideShop = playerPose.z < 7.8 && Math.abs(playerPose.x) < 10.6;
  const zoneLabel = getZoneLabel(playerPose.x, playerPose.z);

  const indoorStations = SHOP_STATIONS.filter((s) => s.zone === 'shop');
  const cityStations = SHOP_STATIONS.filter((s) => s.zone === 'city');

  // Map world coordinates (x: -25..25, z: -8..30) onto 76×76 SVG radar
  const mapX = (wx: number) => ((wx + 25) / 50) * 76;
  const mapY = (wz: number) => ((wz + 8) / 38) * 76;
  const headingDeg = (-playerPose.yaw * 180) / Math.PI;

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onMoveInput(dx / maxR, -dy / maxR);
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    activePointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    activePointerRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMoveInput(0, 0);
  };

  const cycleQuality = () => {
    const order: QualityMode[] = ['auto', 'eco', 'high'];
    const next = order[(order.indexOf(qualityMode) + 1) % order.length];
    onChangeQuality(next);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between pt-16 pb-20 md:pb-5 px-3 sm:px-5">
      {/* Top Row: Live District Label + Compact Mini-Map Radar & Quality Controls */}
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto rounded-xl bg-[#090d16]/88 border border-white/10 px-3 py-2 max-w-[62vw]">
          <p className="text-[10.5px] text-slate-300 font-medium tabular-nums truncate">
            Lv. {level} · {selectedTitle || getCollectorTitle(level)}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <h1 className="font-display text-sm sm:text-base font-bold text-white leading-none whitespace-nowrap">
              {zoneLabel}
            </h1>
            <div className="w-14 h-1.5 rounded-full bg-white/12 overflow-hidden shrink-0">
              <div className="h-full bg-amber-400" style={{ width: `${xpPct}%` }} />
            </div>
          </div>
          <p className="hidden sm:block text-[10px] text-slate-400 mt-1">
            Drag to look · Walk through the front doors to explore PokéVault City
          </p>
        </div>

        <div className="pointer-events-auto flex flex-col items-end gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={cycleQuality}
              className="px-2.5 h-10 rounded-lg bg-[#090d16]/88 border border-white/12 hover:bg-white/12 text-[11px] font-mono font-bold text-slate-100 whitespace-nowrap"
              title="Switch 3D performance mode"
            >
              {qualityMode === 'eco' ? 'ECO' : qualityMode === 'high' ? 'HIGH' : 'AUTO'}
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#090d16]/88 border border-white/12 hover:bg-white/12 text-slate-100"
              aria-label="Reset camera position"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Compact Solid SVG Mini-Map Radar (Zero backdrop-blur for silky FPS) */}
          <div className="rounded-xl bg-[#090d16]/90 border border-white/14 p-1 shadow-xl">
            <svg width="76" height="76" viewBox="0 0 76 76" className="block rounded-lg bg-[#11192b]">
              {/* Flagship shop footprint */}
              <rect
                x={mapX(-10.6)}
                y={mapY(-7.6)}
                width={mapX(10.6) - mapX(-10.6)}
                height={mapY(7.8) - mapY(-7.6)}
                fill="#1e293b"
                stroke="#f59e0b"
                strokeOpacity="0.45"
                strokeWidth="0.9"
              />
              {/* Main boulevard */}
              <rect
                x={0}
                y={mapY(20.8)}
                width={76}
                height={mapY(25.6) - mapY(20.8)}
                fill="#0b101b"
              />
              <line
                x1={0}
                y1={mapY(23.2)}
                x2={76}
                y2={mapY(23.2)}
                stroke="#facc15"
                strokeOpacity="0.55"
                strokeDasharray="3 3"
                strokeWidth="0.7"
              />
              {/* Pokéball Fountain dot */}
              <circle cx={mapX(0)} cy={mapY(14.6)} r="2.8" fill="#38bdf8" fillOpacity="0.7" />
              {/* Station markers */}
              {SHOP_STATIONS.map((st) => (
                <circle
                  key={st.id}
                  cx={mapX(st.spotX)}
                  cy={mapY(st.spotZ)}
                  r={st.zone === 'city' ? '2.1' : '1.7'}
                  fill={st.color}
                />
              ))}
              {/* Player directional arrow */}
              <g transform={`translate(${mapX(playerPose.x)}, ${mapY(playerPose.z)}) rotate(${headingDeg})`}>
                <polygon points="0,-4.4 3.2,3.4 0,1.6 -3.2,3.4" fill="#ffffff" stroke="#090d16" strokeWidth="0.6" />
              </g>
            </svg>
          </div>
        </div>
      </div>

      {/* Bottom Controls: Virtual Thumb Joystick (Left) + Context Interact (Center) + City / Shop Travel (Right) */}
      <div className="flex items-end justify-between gap-2">
        {/* Mobile Thumb Joystick */}
        <div
          ref={stickBaseRef}
          onPointerDown={handleStickDown}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickUp}
          onPointerCancel={handleStickUp}
          className="pointer-events-auto relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#090d16]/68 border border-white/22 touch-none select-none shrink-0 flex items-center justify-center"
          aria-label="Walk joystick"
        >
          <div className="w-10 h-10 rounded-full border border-white/10 pointer-events-none" />
          <div
            className="absolute w-11 h-11 rounded-full bg-amber-400/90 border-2 border-white/80 shadow-lg pointer-events-none"
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          />
        </div>

        {/* Center Contextual Action Button when near a station */}
        <div className="flex-1 flex flex-col items-center justify-end gap-2 px-1 min-w-0">
          {nearStation && (
            <button
              type="button"
              onClick={() => onInteractStation(nearStation.id)}
              className="pointer-events-auto inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-xs sm:text-sm font-display font-bold text-slate-950 shadow-2xl min-h-[46px] max-w-full truncate whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="truncate">{nearStation.actionLabel}</span>
            </button>
          )}
        </div>

        {/* Quick Walk Drawer + 1-Tap Step Outside / Enter Shop */}
        <div className="pointer-events-auto flex flex-col items-end gap-2 shrink-0">
          {navExpanded && (
            <div className="rounded-xl bg-[#090d16]/96 border border-white/14 p-2.5 flex flex-col gap-2 min-w-[168px] max-h-[52vh] overflow-y-auto shadow-2xl">
              <div>
                <p className="px-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-amber-300">
                  Inside Shop
                </p>
                <div className="flex flex-col gap-0.5">
                  {indoorStations.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        onWalkToStation(st.id);
                        setNavExpanded(false);
                      }}
                      className="text-left px-2.5 py-2 rounded-lg hover:bg-white/10 text-xs font-medium text-slate-100 whitespace-nowrap min-h-[38px]"
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="border-t border-white/10 pt-1.5">
                <p className="px-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-cyan-300">
                  PokéVault City
                </p>
                <div className="flex flex-col gap-0.5">
                  {cityStations.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        onWalkToStation(st.id);
                        setNavExpanded(false);
                      }}
                      className="text-left px-2.5 py-2 rounded-lg hover:bg-white/10 text-xs font-medium text-slate-100 whitespace-nowrap min-h-[38px]"
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={isInsideShop ? onGoOutside : onEnterShop}
            className="inline-flex items-center gap-1.5 px-3.5 h-11 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-display font-bold whitespace-nowrap shadow-xl"
          >
            {isInsideShop ? <TreePine className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
            <span>{isInsideShop ? 'City' : 'Shop'}</span>
          </button>

          <button
            type="button"
            onClick={() => setNavExpanded((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 h-11 rounded-xl border text-xs font-display font-bold whitespace-nowrap ${
              navExpanded
                ? 'bg-white text-slate-950 border-white'
                : 'bg-[#090d16]/90 text-white border-white/20'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Zones</span>
          </button>
        </div>
      </div>
    </div>
  );
}
