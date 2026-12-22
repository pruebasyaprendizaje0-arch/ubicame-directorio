import { Lugar } from '@/types/lugar';
import { calculateDistanceKm } from '@/lib/geo';
import { normalizeEcuadorWhatsApp } from '@/lib/phone';

export type MatchCriterion = 'slug' | 'coordinates' | 'whatsapp' | 'name';

export interface LugarMatch {
  index: number;
  criterion: MatchCriterion;
  existing: Lugar;
}

export interface DuplicatePreviewItem {
  incomingSlug: string;
  incomingNombre: string;
  existingSlug: string;
  existingNombre: string;
  criterion: MatchCriterion;
  distanceMeters?: number;
  whatsapp?: string;
  normalizedName?: string;
}

/**
 * Normaliza un nombre de negocio para comparación estable:
 * - Minúsculas
 * - Sin tildes / diacríticos
 * - Sin signos de puntuación ni apóstrofes ("Rose's" -> "roses")
 * - Espacios colapsados
 */
export function normalizeBusinessName(name?: string | null): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasValidCoords(l: Pick<Lugar, 'latitud' | 'longitud'>): boolean {
  return (
    typeof l.latitud === 'number' &&
    typeof l.longitud === 'number' &&
    !isNaN(l.latitud) &&
    !isNaN(l.longitud) &&
    l.latitud !== 0 &&
    l.longitud !== 0
  );
}

/**
 * Busca si un negocio entrante de ubicame.cc ya existe en el directorio
 * usando criterios estables en este orden:
 * 1. Mismo id_slug
 * 2. Coordenadas cercanas (≤ 30 metros)
 * 3. WhatsApp normalizado válido (excluyendo el número de respaldo de Frank)
 * 4. Nombre normalizado sin tildes ni puntuación
 */
export function findMatchingLugar(
  existingList: Lugar[],
  candidate: Lugar,
  maxDistanceKm: number = 0.03
): LugarMatch | null {
  // 0. Coincidencia exacta por slug
  const slugIdx = existingList.findIndex(l => l.id_slug === candidate.id_slug);
  if (slugIdx >= 0) {
    return { index: slugIdx, criterion: 'slug', existing: existingList[slugIdx] };
  }

  // 1. Coordenadas cercanas (≤ 30 m por defecto)
  if (hasValidCoords(candidate)) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < existingList.length; i++) {
      const existing = existingList[i];
      if (!hasValidCoords(existing)) continue;
      const dist = calculateDistanceKm(
        candidate.latitud,
        candidate.longitud,
        existing.latitud,
        existing.longitud
      );
      if (dist <= maxDistanceKm && dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      return { index: bestIdx, criterion: 'coordinates', existing: existingList[bestIdx] };
    }
  }

  // 2. WhatsApp normalizado válido (ignorar número de respaldo de Frank)
  const candPhone = normalizeEcuadorWhatsApp(candidate.whatsapp);
  if (candPhone.valid && candPhone.normalized && !candPhone.isFrankNumber) {
    const waIdx = existingList.findIndex(l => {
      const existingPhone = normalizeEcuadorWhatsApp(l.whatsapp);
      return (
        existingPhone.valid &&
        !existingPhone.isFrankNumber &&
        existingPhone.normalized === candPhone.normalized
      );
    });
    if (waIdx >= 0) {
      return { index: waIdx, criterion: 'whatsapp', existing: existingList[waIdx] };
    }
  }

  // 3. Nombre normalizado sin tildes ni puntuación
  const candName = normalizeBusinessName(candidate.nombre);
  if (candName.length >= 3) {
    const nameIdx = existingList.findIndex(
      l => normalizeBusinessName(l.nombre) === candName
    );
    if (nameIdx >= 0) {
      return { index: nameIdx, criterion: 'name', existing: existingList[nameIdx] };
    }
  }

  return null;
}

/**
 * Modo lectura: lista qué fichas entrantes coincidirían con fichas existentes
 * SIN unir ni borrar ningún registro.
 */
export function previewDuplicateMatches(
  existingList: Lugar[],
  incomingList: Lugar[],
  maxDistanceKm: number = 0.03
): DuplicatePreviewItem[] {
  const previews: DuplicatePreviewItem[] = [];

  for (const incoming of incomingList) {
    const match = findMatchingLugar(existingList, incoming, maxDistanceKm);
    if (!match || match.criterion === 'slug') continue;

    const item: DuplicatePreviewItem = {
      incomingSlug: incoming.id_slug,
      incomingNombre: incoming.nombre,
      existingSlug: match.existing.id_slug,
      existingNombre: match.existing.nombre,
      criterion: match.criterion,
    };

    if (match.criterion === 'coordinates') {
      item.distanceMeters = Math.round(
        calculateDistanceKm(
          incoming.latitud,
          incoming.longitud,
          match.existing.latitud,
          match.existing.longitud
        ) * 1000
      );
    } else if (match.criterion === 'whatsapp') {
      item.whatsapp = normalizeEcuadorWhatsApp(incoming.whatsapp).normalized;
    } else if (match.criterion === 'name') {
      item.normalizedName = normalizeBusinessName(incoming.nombre);
    }

    previews.push(item);
  }

  return previews;
}
