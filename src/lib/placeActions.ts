/**
 * Configurador inteligente de botones de acción para ubicame.info
 * Adapta el CTA principal según la vertical o categoría del negocio:
 *
 * REGLA PERMANENTE:
 * Si el negocio tiene vertical o business_type guardado (o tipo canónico),
 * ESA vertical manda siempre y NO se adivina por el nombre (ej. Cabaña D' Rocío
 * es restaurante/menú, no hospedaje).
 */

export interface PlaceActionConfig {
  label: string;          // Texto compacto para tarjetas y mapa
  detailLabel: string;    // Texto descriptivo para modales
  actionType: 'menu' | 'catalog' | 'service' | 'appointments' | 'booking';
}

const MENU_ACTION: PlaceActionConfig = {
  label: 'Ver Menú',
  detailLabel: 'Ver Menú Digital',
  actionType: 'menu',
};

const CATALOG_ACTION: PlaceActionConfig = {
  label: 'Ver Catálogo',
  detailLabel: 'Ver Catálogo Digital',
  actionType: 'catalog',
};

const SERVICE_ACTION: PlaceActionConfig = {
  label: 'Cotizar',
  detailLabel: 'Cotizar Servicio Express',
  actionType: 'service',
};

const APPOINTMENTS_ACTION: PlaceActionConfig = {
  label: 'Citas y Turnos',
  detailLabel: 'Agendar Citas y Turnos',
  actionType: 'appointments',
};

const BOOKING_ACTION: PlaceActionConfig = {
  label: 'Reservas',
  detailLabel: 'Reservas Directas',
  actionType: 'booking',
};

function resolveFromExplicitVertical(raw?: string | null): PlaceActionConfig | null {
  if (!raw) return null;
  const v = raw.toLowerCase().trim();

  if (
    v === 'reservas' ||
    v === 'booking' ||
    v === 'hospitality' ||
    v === 'lodging' ||
    v === 'hotel' ||
    v === 'hospedaje' ||
    v === 'hospedaje & cabañas' ||
    v === 'hospedaje & cabanas'
  ) {
    return BOOKING_ACTION;
  }

  if (
    v === 'citas' ||
    v === 'appointments' ||
    v === 'health' ||
    v === 'salud' ||
    v === 'beauty' ||
    v === 'belleza' ||
    v === 'citas & salud / belleza'
  ) {
    return APPOINTMENTS_ACTION;
  }

  if (
    v === 'servicios' ||
    v === 'services' ||
    v === 'technical' ||
    v === 'servicios técnicos' ||
    v === 'servicios tecnicos'
  ) {
    return SERVICE_ACTION;
  }

  if (
    v === 'catalogo' ||
    v === 'ctalo' ||
    v === 'retail' ||
    v === 'ecommerce' ||
    v === 'store' ||
    v === 'shop' ||
    v === 'comercio & catálogo' ||
    v === 'comercio & catalogo'
  ) {
    return CATALOG_ACTION;
  }

  if (
    v === 'menuqr' ||
    v === 'restaurant' ||
    v === 'restaurante' ||
    v === 'gastronomia' ||
    v === 'gastronomía' ||
    v === 'food' ||
    v === 'cafe' ||
    v === 'cafeteria' ||
    v === 'cafetería' ||
    v === 'bar'
  ) {
    return MENU_ACTION;
  }

  return null;
}

export function getPlaceActionConfig(place: {
  tipo?: string;
  icono?: string;
  nombre?: string;
  descripcion?: string;
  es_servicio?: boolean;
  vertical?: string;
  business_type?: string;
}): PlaceActionConfig {
  // 1. PRIORIDAD ABSOLUTA: vertical guardada o businessType enum de ubicame.cc
  const fromVertical = resolveFromExplicitVertical(place.vertical);
  if (fromVertical) return fromVertical;

  const fromBusinessType = resolveFromExplicitVertical(place.business_type);
  if (fromBusinessType) return fromBusinessType;

  // 2. Tipo canónico asignado (no adivinar por nombre si ya hay tipo claro)
  const fromTipo = resolveFromExplicitVertical(place.tipo);
  if (fromTipo) return fromTipo;

  const tipo = (place.tipo || '').toLowerCase();
  const icono = (place.icono || '').toLowerCase();

  // 3. Clasificación por tipo/icono antes de tocar el nombre
  if (
    tipo.includes('hospedaje') ||
    tipo.includes('cabaña') ||
    tipo.includes('cabana') ||
    tipo.includes('alojamiento') ||
    tipo.includes('hotel') ||
    icono.includes('hotel')
  ) {
    return BOOKING_ACTION;
  }

  if (
    tipo.includes('citas') ||
    tipo.includes('salud') ||
    tipo.includes('odontolog') ||
    tipo.includes('dent') ||
    tipo.includes('médic') ||
    tipo.includes('medic') ||
    tipo.includes('belleza') ||
    tipo.includes('spa') ||
    tipo.includes('estética') ||
    tipo.includes('estetica') ||
    icono.includes('salud')
  ) {
    return APPOINTMENTS_ACTION;
  }

  if (
    tipo.includes('técnico') ||
    tipo.includes('tecnico') ||
    tipo.includes('servicio') ||
    icono.includes('servicio') ||
    place.es_servicio
  ) {
    return SERVICE_ACTION;
  }

  if (
    tipo.includes('catálogo') ||
    tipo.includes('catalogo') ||
    tipo.includes('comercio') ||
    tipo.includes('artesanía') ||
    tipo.includes('artesania') ||
    tipo.includes('retail') ||
    tipo.includes('tienda') ||
    tipo.includes('boutique') ||
    tipo.includes('supermercado') ||
    icono.includes('supermercado')
  ) {
    return CATALOG_ACTION;
  }

  // 4. Fallback heurístico por nombre/descripción SOLO si no hay vertical ni tipo específico
  const name = (place.nombre || '').toLowerCase();
  const desc = (place.descripcion || '').toLowerCase();

  if (
    name.includes('hostal') ||
    name.includes('hotel') ||
    name.includes('lodge') ||
    name.includes('glamping') ||
    name.includes('suites') ||
    desc.includes('hospedaje') ||
    desc.includes('habitacion')
  ) {
    return BOOKING_ACTION;
  }

  if (
    name.includes('clinica') ||
    name.includes('clínica') ||
    name.includes('dentista') ||
    name.includes('odont') ||
    name.includes('medico') ||
    name.includes('médico') ||
    name.includes('doctor') ||
    name.includes('barber') ||
    name.includes('spa') ||
    desc.includes('citas') ||
    desc.includes('consultas') ||
    desc.includes('turnos')
  ) {
    return APPOINTMENTS_ACTION;
  }

  if (
    name.includes('plomer') ||
    name.includes('electric') ||
    name.includes('cerraj') ||
    name.includes('reparac') ||
    name.includes('mantenimiento') ||
    name.includes('instalac') ||
    name.includes('taller') ||
    name.includes('mecanic')
  ) {
    return SERVICE_ACTION;
  }

  if (
    name.includes('liquor') ||
    name.includes('licor') ||
    name.includes('boutique') ||
    name.includes('tienda') ||
    name.includes('ropa') ||
    name.includes('zapater') ||
    name.includes('joyer') ||
    name.includes('msd')
  ) {
    return CATALOG_ACTION;
  }

  return MENU_ACTION;
}
