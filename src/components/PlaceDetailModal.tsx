'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  MessageCircle,
  ExternalLink,
  Navigation,
  Check,
  Share2,
  Sparkles,
  ShieldCheck,
  Landmark,
  Wrench,
  UtensilsCrossed,
  ShoppingBag,
  Calendar,
  BedDouble,
  Camera,
  Flame,
  Clock,
} from 'lucide-react';
import { Lugar } from '@/types/lugar';
import { formatDistance } from '@/lib/geo';
import { getPlaceActionConfig } from '@/lib/placeActions';
import { getCategoryStyle, getCategoryCoverBanner } from '@/lib/categoryStyles';
import { getSafeWhatsAppUrl } from '@/lib/phone';
import { EditBannerModal } from '@/components/EditBannerModal';

interface PlaceDetailModalProps {
  place: Lugar | null;
  onClose: () => void;
  onViewOnMap?: (place: Lugar) => void;
  onRelocate?: (place: Lugar) => void;
  onPlaceUpdated?: (updated: Lugar) => void;
}

function formatRemainingDays(endDateStr?: string, eventDateStr?: string): string | null {
  const targetDateStr = eventDateStr || endDateStr;
  if (!targetDateStr) return null;
  try {
    const target = new Date(targetDateStr);
    const now = new Date();
    const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const diffDays = Math.ceil((targetDay - today) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return 'Concluido';
    if (diffDays === 0) return 'Hoy';
    if (diffDays === 1) return 'Termina mañana';
    return `Termina en ${diffDays} días`;
  } catch (e) {
    return null;
  }
}

export const PlaceDetailModal: React.FC<PlaceDetailModalProps> = ({
  place,
  onClose,
  onViewOnMap,
  onRelocate,
  onPlaceUpdated,
}) => {
  const [currentPlace, setCurrentPlace] = useState<Lugar | null>(place);
  const [isEditBannerOpen, setIsEditBannerOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    setCurrentPlace(place);
  }, [place]);

  useEffect(() => {
    let isMounted = true;
    fetch('/api/admin/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (isMounted && data.authenticated) setIsAdmin(true);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  if (!place) return null;
  const activePlace = currentPlace || place;

  const isDemo = Boolean(activePlace.es_demo);
  const isExpired = Boolean(activePlace.suscripcion_vencida || activePlace.suspendido);
  const isUbicameClient = !isDemo && !isExpired && (activePlace.prioridad === 1 || activePlace.origen === 'ubicame_cc');
  const isVerified = !isDemo && !isExpired && activePlace.prioridad === 2;
  const category = getCategoryStyle(activePlace);
  const coverBannerUrl = getCategoryCoverBanner(activePlace);

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${activePlace.latitud},${activePlace.longitud}`;
  const whatsappUrl = getSafeWhatsAppUrl(activePlace);

  const actionConfig = getPlaceActionConfig(activePlace);

  const renderActionIcon = () => {
    switch (actionConfig.actionType) {
      case 'booking':
        return <BedDouble size={15} className="shrink-0" />;
      case 'appointments':
        return <Calendar size={15} className="shrink-0" />;
      case 'service':
        return <Wrench size={15} className="shrink-0" />;
      case 'catalog':
        return <ShoppingBag size={15} className="shrink-0" />;
      case 'menu':
      default:
        return <UtensilsCrossed size={15} className="shrink-0" />;
    }
  };

  const iconSrc =
    activePlace.icono.startsWith('/') || activePlace.icono.startsWith('http')
      ? activePlace.icono
      : `/icons/${activePlace.icono}`;

  const handleShare = () => {
    if (typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/?q=${encodeURIComponent(activePlace.nombre)}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#040711]/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full sm:max-w-xl bg-[#0c1322] border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl relative max-h-[88vh] sm:max-h-[92vh] overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-slate-700 animate-slide-up sm:animate-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ========================================================
            1. HERO HEADER PANORÁMICO INMERSIVO (IDEA 1)
            Banner comercial o vitrina oficial de ubicame.cc
            ======================================================== */}
        <div className="relative w-full h-48 sm:h-56 bg-slate-950 overflow-hidden shrink-0 group">
          {/* Imagen de Portada / Banner Comercial */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverBannerUrl}
            alt={`Banner comercial de ${activePlace.nombre}`}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover object-center filter brightness-[0.88] transition-transform duration-700 group-hover:scale-105"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src =
                'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80';
            }}
          />

          {/* Gradiente cinemático de fusión hacia la base */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0c1322] via-[#0c1322]/40 to-black/35 pointer-events-none" />

          {/* Pull Down Bar en Móvil */}
          <div className="absolute top-2 inset-x-0 flex justify-center z-30 sm:hidden">
            <div className="w-10 h-1 rounded-full bg-white/40 shadow" />
          </div>

          {/* Insignia Superior Izquierda */}
          <div className="absolute top-3 left-3 z-30 flex items-center gap-1.5 flex-wrap">
            {isExpired ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-rose-950/90 border border-rose-500/60 text-rose-300 shadow-lg backdrop-blur-md">
                <span>{activePlace.suspendido ? 'Cuenta Suspendida' : 'Suscripción Vencida'}</span>
              </span>
            ) : isDemo ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-slate-900/90 border border-slate-500/60 text-slate-200 shadow-lg backdrop-blur-md">
                <span>Perfil de Demostración</span>
              </span>
            ) : isUbicameClient ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-lg backdrop-blur-md">
                <Sparkles size={12} className="text-slate-950 fill-current" />
                <span>Cliente Oficial ubicame.cc</span>
              </span>
            ) : isVerified ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 shadow backdrop-blur-md">
                <ShieldCheck size={12} />
                <span>Verificado</span>
              </span>
            ) : (
              <span
                className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold shadow backdrop-blur-md"
                style={{
                  backgroundColor: `${category.borderColor}30`,
                  color: category.borderColor,
                  border: `1px solid ${category.borderColor}60`,
                }}
              >
                {category.name}
              </span>
            )}
          </div>

          {/* Botón para Cambiar / Poner Portada o Banner Comercial */}
          <button
            type="button"
            onClick={() => setIsEditBannerOpen(true)}
            className="absolute top-3 right-14 z-30 min-h-[44px] px-3 rounded-full bg-black/65 hover:bg-black/85 text-slate-200 hover:text-white border border-white/20 backdrop-blur-md text-xs font-bold flex items-center gap-1.5 shadow-lg active:scale-95 transition-all cursor-pointer"
            title="Personalizar imagen de portada / banner comercial"
          >
            <Camera size={14} className="text-cyan-400" />
            <span>{activePlace.foto_url ? 'Cambiar Portada' : 'Poner Portada'}</span>
          </button>

          {/* Botón Cerrar Flotante */}
          <button
            onClick={onClose}
            className="absolute top-3 right-2.5 z-30 w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-black/65 hover:bg-black/85 text-white/90 hover:text-white flex items-center justify-center border border-white/20 backdrop-blur-md transition-all cursor-pointer shadow-lg active:scale-90"
            aria-label="Cerrar modal"
          >
            <X size={20} />
          </button>

          {/* Avatar / Icono Flotante Superpuesto en el borde inferior */}
          <div className="absolute -bottom-5 left-4 sm:left-6 z-20 flex items-end gap-3.5">
            <div
              className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl flex items-center justify-center p-3 shadow-2xl backdrop-blur-md shrink-0"
              style={{
                backgroundColor: '#090e1a',
                border: `2.5px solid ${category.borderColor}`,
                boxShadow: `0 8px 24px ${category.glowColor}`,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={iconSrc}
                alt={place.tipo}
                loading="lazy"
                decoding="async"
                className="w-full h-full invert object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = '/icons/lugar.svg';
                }}
              />
            </div>
          </div>
        </div>

        {/* ========================================================
            2. CUERPO DEL MODAL (Con Avatar Spacing y Datos Completos)
            ======================================================== */}
        <div className="pt-7 p-4 sm:p-6 space-y-4">
          {/* Nombre del Negocio y Ubicación */}
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white leading-tight tracking-tight">
                  {place.nombre}
                </h2>
                <div className="flex items-center gap-1.5 text-xs text-cyan-400 font-medium mt-1">
                  <MapPin size={13} className="shrink-0 text-cyan-400" />
                  <span>
                    {place.zona}, {place.ciudad} ({place.provincia})
                  </span>
                </div>
              </div>

              {place.distancia_km !== undefined && (
                <span className="inline-block shrink-0 font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded text-xs border border-emerald-500/30">
                  {formatDistance(place.distancia_km)}
                </span>
              )}
            </div>

            {/* Etiquetas de Rubro / Tipo */}
            <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
              <span
                className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider"
                style={{
                  color: category.borderColor,
                  backgroundColor: `${category.borderColor}15`,
                  border: `1px solid ${category.borderColor}40`,
                }}
              >
                {category.name}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono text-slate-400 bg-slate-800/80 border border-slate-700/60">
                {place.tipo}
              </span>
              {place.es_servicio && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
                  <Wrench size={11} />
                  <span>Servicio Activo</span>
                </span>
              )}
              {place.es_referencia && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-purple-500/15 border border-purple-500/40 text-purple-300">
                  <Landmark size={11} />
                  <span>Punto Clave</span>
                </span>
              )}
            </div>
          </div>

          {/* Descripción */}
          {place.descripcion && (
            <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 text-slate-300 text-xs sm:text-sm leading-relaxed">
              {place.descripcion}
            </div>
          )}

          {/* Promociones, Eventos & Actividades Oficiales de ubicame.cc */}
          {activePlace.campanas && activePlace.campanas.length > 0 && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-orange-400">
                  <Flame size={14} className="fill-orange-400 text-orange-400" />
                  <span>Promociones & Eventos ({activePlace.campanas.length})</span>
                </div>
                <span className="text-xs text-slate-400">Oficial en ubicame.cc</span>
              </div>

              {activePlace.campanas.map((c) => {
                const remaining = formatRemainingDays(c.fecha_fin, c.fecha_evento);
                const promoWhatsappUrl = activePlace.whatsapp
                  ? `https://wa.me/${activePlace.whatsapp.replace(/\+/g, '')}?text=${encodeURIComponent(
                      c.mensaje_whatsapp || `¡Hola ${activePlace.nombre}! Vi en su perfil de Ubicame el evento/promo *${c.titulo}* y deseo más información.`
                    )}`
                  : undefined;

                return (
                  <div
                    key={c.id}
                    className="relative rounded-2xl bg-gradient-to-br from-[#12192c] via-[#0d1424] to-[#090f1e] border border-orange-500/35 p-4 shadow-xl overflow-hidden group"
                  >
                    <div className="absolute top-0 right-0 w-44 h-44 bg-orange-500/5 rounded-full blur-3xl pointer-events-none" />

                    {/* Fila superior de insignias */}
                    <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider bg-rose-500/20 border border-rose-500/40 text-rose-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                          {c.badge || (c.tipo === 'EVENT' ? 'Evento Especial' : 'Promoción')}
                        </span>
                        {c.dias_semana && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold text-slate-300 bg-slate-800/80 border border-slate-700">
                            {c.dias_semana}
                          </span>
                        )}
                      </div>

                      {remaining && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/25">
                          <Clock size={11} className="shrink-0" />
                          <span>{remaining}</span>
                        </span>
                      )}
                    </div>

                    {/* Contenido con imagen */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className={`${c.imagen_url ? 'sm:col-span-8' : 'sm:col-span-12'} space-y-2`}>
                        <h3 className="text-base sm:text-lg font-black text-white leading-tight">
                          {c.titulo}
                        </h3>
                        {c.descripcion && (
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {c.descripcion}
                          </p>
                        )}

                        {/* Horario y Fechas */}
                        {(c.hora_inicio || c.dias_semana) && (
                          <div className="flex items-center gap-1.5 text-xs text-amber-300 font-semibold pt-0.5">
                            <Calendar size={13} className="shrink-0 text-amber-400" />
                            <span>
                              {c.dias_semana ? `${c.dias_semana} ` : ''}
                              {c.hora_inicio ? `| ${c.hora_inicio} ${c.hora_fin ? `- ${c.hora_fin}` : ''}` : ''}
                            </span>
                          </div>
                        )}

                        {/* Botones de acción del evento */}
                        <div className="pt-2 flex items-center gap-2 flex-wrap">
                          {promoWhatsappUrl && (
                            <a
                              href={promoWhatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 py-2 px-3 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950/40 active:scale-95 transition-all cursor-pointer"
                            >
                              <MessageCircle size={14} />
                              <span>{c.texto_cta || 'Aprovechar por WhatsApp'}</span>
                            </a>
                          )}
                          {c.url_externa && (
                            <a
                              href={c.url_externa}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 active:scale-95 transition-all"
                            >
                              <ExternalLink size={13} />
                              <span>Más detalles</span>
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Afiche / Foto de la promo */}
                      {c.imagen_url && (
                        <div className="sm:col-span-4 w-full h-40 sm:h-32 rounded-xl overflow-hidden border border-slate-700/60 bg-slate-950 shadow-inner shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={c.imagen_url}
                            alt={c.titulo}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Desglose Territorial 4 Niveles */}
          <div className="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-slate-900/60 border border-slate-800 text-xs">
            <div>
              <span className="text-slate-400 text-xs uppercase font-bold tracking-wider">Provincia</span>
              <div className="font-semibold text-white mt-0.5">{place.provincia}</div>
            </div>
            <div>
              <span className="text-slate-400 text-xs uppercase font-bold tracking-wider">Cantón</span>
              <div className="font-semibold text-white mt-0.5">{place.ciudad}</div>
            </div>
            <div>
              <span className="text-slate-400 text-xs uppercase font-bold tracking-wider">Parroquia</span>
              <div className="font-semibold text-white mt-0.5">{place.parroquia || 'Manglaralto'}</div>
            </div>
            <div>
              <span className="text-slate-400 text-xs uppercase font-bold tracking-wider">Comuna / Sector</span>
              <div className="font-semibold text-white mt-0.5">{place.comuna || place.zona}</div>
            </div>
          </div>

          {/* Aviso de suscripción vencida / demo */}
          {isExpired && (
            <div className="p-3 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs font-medium">
              {activePlace.suspendido
                ? `Este negocio se encuentra suspendido en ubicame.cc${activePlace.motivo_suspension ? `: ${activePlace.motivo_suspension}` : '.'}`
                : 'La suscripción de este negocio en ubicame.cc ha vencido. El enlace principal está desactivado.'}
            </div>
          )}
          {!isExpired && isDemo && (
            <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-600/50 text-slate-300 text-xs font-medium">
              Perfil de demostración: la información y precios pueden ser referenciales. No representa un cliente oficial activo.
            </div>
          )}

          {/* Botones de Acción */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 pt-2 border-t border-slate-800">
            {place.url_perfil && isExpired ? (
              <button
                type="button"
                disabled
                className="col-span-2 sm:flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl text-xs font-bold bg-rose-950/50 text-rose-300/80 border border-rose-500/40 cursor-not-allowed opacity-80"
                title="Suscripción vencida o suspendida en ubicame.cc"
              >
                <span>{activePlace.suspendido ? 'Cuenta Suspendida' : 'Suscripción Vencida'}</span>
              </button>
            ) : place.url_perfil ? (
              <a
                href={place.url_perfil}
                target="_blank"
                rel="noopener noreferrer"
                className="col-span-2 sm:flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl text-xs font-black bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 active:scale-95 transition-all shadow-md shadow-amber-500/25"
              >
                {renderActionIcon()}
                <span>{actionConfig.detailLabel}</span>
                <ExternalLink size={13} className="stroke-[2.5]" />
              </a>
            ) : null}

            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`col-span-1 sm:flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold shadow-md active:scale-95 transition-all ${
                  isDemo
                    ? 'bg-slate-700 text-slate-200 border border-slate-500/60 hover:bg-slate-600'
                    : 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-emerald-950/40'
                }`}
              >
                <MessageCircle size={15} />
                <span>{isDemo ? 'WhatsApp (Demo)' : 'WhatsApp'}</span>
              </a>
            ) : isDemo ? (
              <button
                type="button"
                disabled
                className="col-span-1 sm:flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold bg-slate-900 text-slate-500 border border-slate-700/80 cursor-not-allowed"
                title="Perfil de demostración sin WhatsApp comercial"
              >
                <span>Perfil Demo</span>
              </button>
            ) : activePlace.whatsapp_invalido ? (
              <button
                type="button"
                disabled
                className="col-span-1 sm:flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold bg-slate-900 text-slate-400 border border-slate-700/80 cursor-not-allowed"
                title="Número de WhatsApp no disponible o inválido"
              >
                <span>WhatsApp no disponible</span>
              </button>
            ) : null}

            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="col-span-1 sm:flex-none inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold bg-slate-800 text-cyan-300 hover:text-white hover:bg-slate-700 border border-slate-700/80 active:scale-95 transition-all shadow-sm"
              title="Cómo llegar con Google Maps"
            >
              <Navigation size={14} />
              <span>GPS</span>
            </a>

            {onViewOnMap && (
              <button
                onClick={() => {
                  onViewOnMap(place);
                  onClose();
                }}
                className="col-span-1 sm:flex-none inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold bg-slate-800 text-slate-100 hover:bg-cyan-500 hover:text-slate-950 hover:border-cyan-400 border border-slate-700/80 active:scale-95 transition-all cursor-pointer shadow-sm"
              >
                <MapPin size={14} />
                <span>Ver Mapa</span>
              </button>
            )}

            <button
              onClick={handleShare}
              className="col-span-1 sm:flex-none inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 active:scale-95 transition-all cursor-pointer"
              title="Copiar enlace"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Share2 size={14} />}
              <span>{copied ? 'Copiado' : 'Compartir'}</span>
            </button>
          </div>

          {/* Sección Reubicar Icono y Banner Protegida */}
          <div className="mt-4 pt-3.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1 text-slate-400 text-xs">
              <span>¿Datos o portada desactualizados?</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsEditBannerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-200 hover:text-white bg-slate-800/90 hover:bg-slate-700 border border-slate-700 active:scale-95 transition-all cursor-pointer shadow-sm"
              >
                <Camera size={13} className="text-cyan-400" />
                <span>{activePlace.foto_url ? 'Cambiar Banner' : 'Poner Banner'}</span>
              </button>

              {onRelocate ? (
                <button
                  onClick={() => {
                    onRelocate(activePlace);
                    onClose();
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 border ${
                    isAdmin
                      ? 'text-purple-300 hover:text-white bg-purple-950/70 hover:bg-purple-900/90 border-purple-500/40 shadow-sm'
                      : 'text-cyan-300 hover:text-white bg-cyan-950/70 hover:bg-cyan-900/90 border-cyan-500/30'
                  }`}
                >
                  <span>🛰️ {isAdmin ? 'Reubicar (Super Admin)' : 'Soy el dueño: Reubicar'}</span>
                </button>
              ) : (
                <a
                  href={`/mi-negocio?slug=${activePlace.id_slug}`}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95 border ${
                    isAdmin
                      ? 'text-purple-300 hover:text-white bg-purple-950/70 hover:bg-purple-900/90 border-purple-500/40 shadow-sm'
                      : 'text-cyan-300 hover:text-white bg-cyan-950/70 hover:bg-cyan-900/90 border-cyan-500/30'
                  }`}
                >
                  <span>🛰️ {isAdmin ? 'Reubicar (Super Admin)' : 'Soy el dueño: Reubicar'}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal para Editar / Poner Banner */}
      {isEditBannerOpen && activePlace && (
        <EditBannerModal
          place={activePlace}
          isOpen={isEditBannerOpen}
          onClose={() => setIsEditBannerOpen(false)}
          onSaved={(updated) => {
            setCurrentPlace(updated);
            if (onPlaceUpdated) onPlaceUpdated(updated);
          }}
        />
      )}
    </div>
  );
};

export default PlaceDetailModal;
