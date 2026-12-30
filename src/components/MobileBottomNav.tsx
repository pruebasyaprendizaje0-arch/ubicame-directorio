'use client';

import React, { useState } from 'react';
import {
  Search,
  Compass,
  List as ListIcon,
  SlidersHorizontal,
  Sparkles,
  Loader2,
  X,
  Building,
  Landmark,
  MapPin,
  Home,
  ChevronDown,
} from 'lucide-react';

export interface MobileBottomNavProps {
  onFocusSearch: () => void;
  hasSearchQuery: boolean;
  cercaDeMi: boolean;
  isLocating: boolean;
  onToggleCercaDeMi: () => void;
  onSelectListView: () => void;
  onlyUbicameCc: boolean;
  onToggleOnlyUbicameCc: () => void;
  selectedProvincia: string;
  setSelectedProvincia: (p: string) => void;
  selectedCanton: string;
  setSelectedCanton: (c: string) => void;
  selectedParroquia: string;
  setSelectedParroquia: (p: string) => void;
  selectedComuna: string;
  setSelectedComuna: (c: string) => void;
  availableCantones: string[];
  availableParroquias: string[];
  availableComunas: string[];
  provincias: string[];
  totalResults: number;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  onFocusSearch,
  hasSearchQuery,
  cercaDeMi,
  isLocating,
  onToggleCercaDeMi,
  onSelectListView,
  onlyUbicameCc,
  onToggleOnlyUbicameCc,
  selectedProvincia,
  setSelectedProvincia,
  selectedCanton,
  setSelectedCanton,
  selectedParroquia,
  setSelectedParroquia,
  selectedComuna,
  setSelectedComuna,
  availableCantones,
  availableParroquias,
  availableComunas,
  provincias,
  totalResults,
}) => {
  const [showTerritoryDrawer, setShowTerritoryDrawer] = useState(false);

  const hasTerritorialFilter = Boolean(
    selectedProvincia || selectedCanton || selectedParroquia || selectedComuna
  );

  const isListActive = !showTerritoryDrawer && !cercaDeMi && !onlyUbicameCc;

  const clearTerritorialFilters = () => {
    setSelectedProvincia('');
    setSelectedCanton('');
    setSelectedParroquia('');
    setSelectedComuna('');
  };

  return (
    <>
      {/* Drawer de filtro territorial de 4 niveles */}
      {showTerritoryDrawer && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-end"
          onClick={() => setShowTerritoryDrawer(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filtrar por territorio"
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-[#090e1c] border-t border-slate-700 rounded-t-3xl p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] max-h-[82vh] overflow-y-auto space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2 text-base font-black text-white">
                <SlidersHorizontal size={18} className="text-purple-400" />
                <span>Territorio</span>
              </div>
              <div className="flex items-center gap-1">
                {hasTerritorialFilter && (
                  <button
                    type="button"
                    onClick={clearTerritorialFilters}
                    className="min-h-[44px] px-3 rounded-xl text-xs font-bold text-rose-300 hover:bg-rose-950/50 cursor-pointer"
                  >
                    Limpiar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowTerritoryDrawer(false)}
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                  aria-label="Cerrar filtro de territorio"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* 1. Provincia */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1">
                <Building size={13} className="text-cyan-400" />
                <span>1. Provincia</span>
              </label>
              <div className="relative">
                <select
                  value={selectedProvincia}
                  onChange={(e) => {
                    setSelectedProvincia(e.target.value);
                    setSelectedCanton('');
                    setSelectedParroquia('');
                    setSelectedComuna('');
                  }}
                  className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 pr-9 text-base text-white focus:outline-none focus:border-cyan-400 appearance-none cursor-pointer"
                >
                  <option value="">Todas las Provincias</option>
                  {provincias.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>

            {/* 2. Cantón */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1">
                <Landmark size={13} className="text-amber-400" />
                <span>2. Cantón</span>
              </label>
              <div className="relative">
                <select
                  value={selectedCanton}
                  onChange={(e) => {
                    setSelectedCanton(e.target.value);
                    setSelectedParroquia('');
                    setSelectedComuna('');
                  }}
                  className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 pr-9 text-base text-white focus:outline-none focus:border-cyan-400 appearance-none cursor-pointer"
                >
                  <option value="">Todos los Cantones</option>
                  {availableCantones.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>

            {/* 3. Parroquia */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1">
                <MapPin size={13} className="text-purple-400" />
                <span>3. Parroquia</span>
              </label>
              <div className="relative">
                <select
                  value={selectedParroquia}
                  onChange={(e) => {
                    setSelectedParroquia(e.target.value);
                    setSelectedComuna('');
                  }}
                  className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 pr-9 text-base text-white focus:outline-none focus:border-cyan-400 appearance-none cursor-pointer"
                >
                  <option value="">Todas las Parroquias</option>
                  {availableParroquias.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>

            {/* 4. Comuna / Localidad */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1">
                <Home size={13} className="text-emerald-400" />
                <span>4. Comuna / Zona</span>
              </label>
              <div className="relative">
                <select
                  value={selectedComuna}
                  onChange={(e) => setSelectedComuna(e.target.value)}
                  className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 pr-9 text-base text-white focus:outline-none focus:border-cyan-400 appearance-none cursor-pointer"
                >
                  <option value="">Todas las Comunas</option>
                  {availableComunas.map((comuna) => (
                    <option key={comuna} value={comuna}>{comuna}</option>
                  ))}
                </select>
                <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowTerritoryDrawer(false)}
              className="w-full min-h-[44px] mt-2 rounded-xl bg-cyan-500 text-slate-950 font-black text-base shadow-md shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer"
            >
              Ver {totalResults} {totalResults === 1 ? 'lugar' : 'lugares'}
            </button>
          </div>
        </div>
      )}

      {/* Barra de navegación inferior fija (5 accesos, mínimo 44x44 y texto 12 px) */}
      <nav
        aria-label="Navegación móvil"
        className="fixed bottom-0 left-0 right-0 z-50 bg-[#070b16]/95 backdrop-blur-2xl border-t border-slate-800 px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom,8px))] shadow-[0_-12px_28px_rgba(0,0,0,0.85)]"
      >
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto items-center">
          {/* 1. Buscar (enfoca el único buscador superior) */}
          <button
            type="button"
            onClick={() => {
              setShowTerritoryDrawer(false);
              onFocusSearch();
            }}
            className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-all cursor-pointer active:scale-95 ${
              hasSearchQuery
                ? 'text-cyan-400 bg-cyan-950/50'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Search size={18} />
            <span className="text-xs font-bold leading-none">Buscar</span>
          </button>

          {/* 2. Cerca (GPS) */}
          <button
            type="button"
            onClick={() => {
              setShowTerritoryDrawer(false);
              onToggleCercaDeMi();
            }}
            disabled={isLocating}
            className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-all cursor-pointer active:scale-95 ${
              cercaDeMi
                ? 'text-emerald-400 bg-emerald-950/60'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {isLocating ? (
              <Loader2 size={18} className="animate-spin text-cyan-400" />
            ) : (
              <Compass size={18} />
            )}
            <span className="text-xs font-bold leading-none">Cerca</span>
          </button>

          {/* 3. Lista (vista por defecto: entrada limpia buscador + mapa + lista) */}
          <button
            type="button"
            onClick={() => {
              setShowTerritoryDrawer(false);
              onSelectListView();
            }}
            aria-current={isListActive ? 'page' : undefined}
            className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-all cursor-pointer active:scale-95 ${
              isListActive
                ? 'bg-gradient-to-tr from-cyan-500 to-teal-400 text-slate-950 shadow-md shadow-cyan-500/25'
                : 'text-cyan-300 hover:text-white'
            }`}
          >
            <ListIcon size={18} />
            <span className="text-xs font-black leading-none">Lista</span>
          </button>

          {/* 4. Territorio (drawer de 4 niveles) */}
          <button
            type="button"
            onClick={() => setShowTerritoryDrawer((prev) => !prev)}
            aria-expanded={showTerritoryDrawer}
            className={`relative min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-all cursor-pointer active:scale-95 ${
              showTerritoryDrawer || hasTerritorialFilter
                ? 'text-purple-300 bg-purple-950/60'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal size={18} />
            {hasTerritorialFilter && (
              <span className="w-2 h-2 rounded-full bg-cyan-400 absolute top-1.5 right-2 ring-2 ring-slate-950" />
            )}
            <span className="text-xs font-bold leading-none">Territorio</span>
          </button>

          {/* 5. Destacados (ubicame.cc) */}
          <button
            type="button"
            onClick={() => {
              setShowTerritoryDrawer(false);
              onToggleOnlyUbicameCc();
            }}
            aria-pressed={onlyUbicameCc}
            className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-all cursor-pointer active:scale-95 ${
              onlyUbicameCc
                ? 'text-amber-300 bg-amber-950/60'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles size={18} />
            <span className="text-xs font-bold leading-none">Destacados</span>
          </button>
        </div>
      </nav>
    </>
  );
};

export default MobileBottomNav;
