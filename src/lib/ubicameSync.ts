import { Lugar, CampanaLugar } from '@/types/lugar';
import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import { getCoordinatesForPlace, inferProvinceAndCanton } from '@/lib/geo';
import { normalizeEcuadorWhatsApp, isFrankWhatsApp } from '@/lib/phone';
import { previewDuplicateMatches, DuplicatePreviewItem } from '@/lib/placeMatcher';

/**
 * Cadena de conexión para la base de datos de ubicame.cc
 */
function getUbicameCcDbUrl(): string {
  return (
    process.env.UBICAME_CC_DATABASE_URL ||
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/menuqr_pro'
  );
}

/**
 * Desglosa y estandariza la jerarquía territorial de 4 niveles:
 * Provincia -> Cantón -> Parroquia -> Comuna o Localidad
 * Soporta cualquier provincia y cantón del Ecuador mediante inferencia inteligente.
 */
export function parseTerritoryFromRestaurant(r: any): {
  prov: string;
  city: string;
  parish: string;
  sector: string;
} {
  const raw = r.locality || r.parish || r.neighborhood || '';
  const parts = raw.split(/[|,]/).map((s: string) => s.trim()).filter(Boolean);

  let prov = r.province;
  let city = r.city;
  let parish = r.parish && !r.parish.includes(',') && !r.parish.includes('|') ? r.parish : null;
  let sector = r.sector || r.neighborhood;

  if (parts.length >= 4) {
    prov = prov || parts[0];
    city = city || parts[1];
    parish = parish || parts[2];
    sector = sector || parts[3];
  } else if (parts.length === 3) {
    prov = prov || parts[0];
    city = city || parts[1];
    parish = parish || parts[2];
    sector = sector || parts[2];
  } else if (parts.length === 2) {
    prov = prov || parts[0];
    city = city || parts[1];
    parish = parish || parts[1];
    sector = sector || parts[1];
  }

  // Si no se proporcionó provincia explícita, inferir desde ciudad, sector o dirección
  if (!prov) {
    const candidateStrings = [city, sector, parish, r.address, r.locality, r.neighborhood].filter(Boolean);
    for (const cand of candidateStrings) {
      const inferred = inferProvinceAndCanton(cand);
      if (inferred?.provincia) {
        prov = inferred.provincia;
        if (!city && inferred.canton) city = inferred.canton;
        break;
      }
    }
  }

  // Si aún no hay cantón/ciudad, intentar inferir del sector
  if (!city && sector) {
    const inferred = inferProvinceAndCanton(sector);
    if (inferred?.canton) city = inferred.canton;
  }

  // Fallbacks predeterminados inteligentes
  prov = prov || 'Santa Elena';
  city = city || (prov === 'Santa Elena' ? 'Santa Elena' : prov);
  parish = parish || (prov === 'Santa Elena' ? 'Manglaralto' : city);
  sector = sector || parish;

  return { prov, city, parish, sector };
}

/**
 * Mapeo inteligente de las 5 Verticales de ubicame.cc:
 * 1. MenuQR Pro (Restaurantes, Bares, Cafés, Food Trucks)
 * 2. Catálogo E-Commerce (Tiendas, Ropa, Calzado, Joyería)
 * 3. Servicios Técnicos (Técnicos, Plomeros, Electricistas, Cerrajería)
 * 4. Agenda de Citas & Turnos (Consultorios Médicos, Dentistas, Barberías, Spas)
 * 5. Hospedaje & Cabañas (Hostales, Glampings, Casas Vacacionales)
 */
export function detectVerticalDetails(r: any): {
  tipo: string;
  icono: string;
  es_servicio: boolean;
  verticalLabel: string;
  vertical: string;
} {
  const bType = (r.businessType || '').toUpperCase().trim();
  const spec = (r.specialty || '').toLowerCase();
  const rawName = (r.name || '').trim();
  const nameLower = rawName.toLowerCase();
  const descLower = (r.description || '').toLowerCase();

  // Inspeccionar customLabels JSON si está presente
  let customVertical = '';
  let customSubType = '';
  if (r.customLabels) {
    try {
      const parsed = typeof r.customLabels === 'string' ? JSON.parse(r.customLabels) : r.customLabels;
      customVertical = (parsed.vertical || '').toLowerCase().trim();
      customSubType = (parsed.businessSubType || '').toUpperCase().trim();
    } catch (e) {}
  }

  const gastronomyResult = {
    tipo: 'Gastronomía',
    icono: spec.includes('café') || spec.includes('cafe') || nameLower.includes('cafeteria') ? 'cafeteria.svg' : 'restaurante.svg',
    es_servicio: false,
    verticalLabel: 'MenuQR Pro (menuqr.ubicame.cc)',
    vertical: 'menuqr',
  };

  const retailResult = {
    tipo: 'Comercio & Catálogo',
    icono: nameLower.includes('liquor') || spec.includes('licor') ? 'bar.svg' : 'supermercado.svg',
    es_servicio: false,
    verticalLabel: 'Catálogo E-Commerce (catalogo.ubicame.cc)',
    vertical: 'catalogo',
  };

  const serviceResult = {
    tipo: 'Servicios Técnicos',
    icono: 'servicio.svg',
    es_servicio: true,
    verticalLabel: 'Servicios Técnicos (servicios.ubicame.cc)',
    vertical: 'servicios',
  };

  const appointmentsResult = {
    tipo: 'Citas & Salud / Belleza',
    icono: 'salud.svg',
    es_servicio: true,
    verticalLabel: 'Agenda de Citas & Turnos (citas.ubicame.cc)',
    vertical: 'citas',
  };

  const bookingResult = {
    tipo: 'Hospedaje & Cabañas',
    icono: 'hotel.svg',
    es_servicio: false,
    verticalLabel: 'Hospedaje & Cabañas (reservas.ubicame.cc)',
    vertical: 'reservas',
  };

  // 1. PRIORIDAD ABSOLUTA: Vertical guardada en customLabels / businessType enum de ubicame.cc
  // Nunca adivinar por el nombre cuando la vertical ya viene guardada (ej. Cabaña D' Rocío es restaurante).
  if (
    customVertical === 'reservas' ||
    customSubType === 'RESERVAS' ||
    bType === 'RESERVAS' ||
    bType === 'BOOKING' ||
    bType === 'HOSPITALITY' ||
    bType === 'LODGING' ||
    bType === 'HOTEL' ||
    bType === 'HOSPEDAJE'
  ) {
    return bookingResult;
  }

  if (
    customVertical === 'citas' ||
    customSubType === 'CITAS' ||
    bType === 'CITAS' ||
    bType === 'APPOINTMENTS' ||
    bType === 'HEALTH' ||
    bType === 'SALUD' ||
    bType === 'BEAUTY'
  ) {
    return appointmentsResult;
  }

  if (
    customVertical === 'servicios' ||
    customSubType === 'SERVICIOS' ||
    bType === 'SERVICES' ||
    bType === 'SERVICIOS' ||
    bType === 'TECHNICAL'
  ) {
    return serviceResult;
  }

  if (
    bType === 'RETAIL' ||
    bType === 'CATALOGO' ||
    bType === 'ECOMMERCE' ||
    bType === 'STORE' ||
    bType === 'SHOP' ||
    customVertical === 'catalogo' ||
    customVertical === 'ctalo' ||
    customSubType === 'RETAIL'
  ) {
    return retailResult;
  }

  if (
    bType === 'RESTAURANT' ||
    bType === 'RESTAURANTE' ||
    bType === 'MENUQR' ||
    bType === 'FOOD' ||
    bType === 'GASTRONOMIA' ||
    bType === 'CAFE' ||
    bType === 'BAR' ||
    customVertical === 'menuqr' ||
    customVertical === 'restaurante' ||
    customVertical === 'gastronomia' ||
    customSubType === 'RESTAURANT'
  ) {
    return gastronomyResult;
  }

  // 2. Solo si NO hay businessType ni vertical guardada, usar heurística por nombre/descripción
  if (
    nameLower.includes('hostal') ||
    nameLower.includes('hotel') ||
    nameLower.includes('lodge') ||
    nameLower.includes('glamping') ||
    descLower.includes('hospedaje') ||
    descLower.includes('habitacion')
  ) {
    return bookingResult;
  }

  if (
    nameLower.includes('clinica') ||
    nameLower.includes('clínica') ||
    nameLower.includes('dentista') ||
    nameLower.includes('odont') ||
    nameLower.includes('medico') ||
    nameLower.includes('médico') ||
    nameLower.includes('doctor') ||
    nameLower.includes('barber') ||
    nameLower.includes('spa') ||
    nameLower.includes('estetica') ||
    nameLower.includes('estética') ||
    spec.includes('salud') ||
    descLower.includes('citas')
  ) {
    return appointmentsResult;
  }

  if (
    nameLower.includes('plomer') ||
    nameLower.includes('electric') ||
    nameLower.includes('cerraj') ||
    nameLower.includes('tecnico') ||
    nameLower.includes('técnico') ||
    nameLower.includes('reparac') ||
    nameLower.includes('mantenimiento')
  ) {
    return serviceResult;
  }

  if (
    nameLower.includes('liquor') ||
    nameLower.includes('licor') ||
    nameLower.includes('boutique') ||
    nameLower.includes('tienda') ||
    nameLower.includes('ropa') ||
    nameLower.includes('zapater') ||
    nameLower.includes('joyer') ||
    spec.includes('licores') ||
    spec.includes('artículos')
  ) {
    return retailResult;
  }

  return gastronomyResult;
}

/**
 * Transforma un registro de la tabla Restaurant de ubicame.cc a la estructura oficial Lugar
 * GARANTIZANDO que siempre tenga latitud y longitud válidas
 */
export interface SubscriptionSnapshot {
  plan?: string;
  status?: string;
  amount?: number;
  startsAt?: string | Date | null;
  expiresAt?: string | Date | null;
  approvedAt?: string | Date | null;
}

export function mapRestaurantToLugar(r: any, latestSubscription?: SubscriptionSnapshot): Lugar {
  const { prov, city, parish, sector } = parseTerritoryFromRestaurant(r);
  const { tipo, icono, es_servicio, vertical } = detectVerticalDetails(r);

  const rawName = (r.name || '').trim();
  let formattedName = rawName.replace(/\s+/g, ' ');
  if (formattedName.toLowerCase() === 'sonrisas del mar') formattedName = 'Sonrisas del Mar';
  if (formattedName.toLowerCase() === 'hostal roses') formattedName = 'Hostal Roses';
  if (formattedName.toLowerCase() === 'clinica santa lucia') formattedName = 'Clínica Santa Lucía';
  if (formattedName.toLowerCase() === 'sumeria liquors' || formattedName.toLowerCase() === 'sumeria  liquors') {
    formattedName = 'Sumeria Liquors';
  }

  // OBLIGATORIO: Resolver y garantizar latitud y longitud válidas para TODOS los negocios
  const coords = getCoordinatesForPlace(
    sector,
    parish,
    city,
    prov,
    r.latitude,
    r.longitude,
    r.slug
  );

  const isDemo = Boolean(r.isDemo);
  const isSuspended = Boolean(r.isSuspended);
  const publicVisible = r.publicVisible !== false;

  // Regla definitiva de vencimiento:
  // - isSuspended = true siempre marca suspendido/vencido.
  // - Si NO es suspendido, solo se marca vencida cuando su última suscripción con
  //   status = 'APPROVED' tiene amount > 0 y expiresAt ya pasó.
  //   (Sin fila, amount = 0 / cortesía, o fecha futura => ficha normal y botón activo).
  const expiresAtIso = latestSubscription?.expiresAt
    ? new Date(latestSubscription.expiresAt).toISOString()
    : undefined;
  const subAmount = latestSubscription?.amount !== undefined ? Number(latestSubscription.amount) : 0;
  const isPaidApproved = latestSubscription?.status === 'APPROVED' && subAmount > 0;
  const isExpiredByDate =
    isPaidApproved && expiresAtIso ? new Date(expiresAtIso).getTime() < Date.now() : false;
  const isExpired = isSuspended || isExpiredByDate;

  // Validación estricta de WhatsApp (593 + 9 dígitos que inicien en 9)
  const rawPhone = (r.whatsapp || r.contactNumbers || '').trim();
  const phoneValidation = normalizeEcuadorWhatsApp(rawPhone);
  const isFrank = phoneValidation.isFrankNumber || isFrankWhatsApp(rawPhone);
  const hasRawPhone = rawPhone.replace(/\D/g, '').length > 0;
  const whatsappInvalid = hasRawPhone && !phoneValidation.valid;

  // En perfiles demo, nunca exponer el número de Frank como si fuera contacto comercial del negocio
  const safeWhatsapp =
    phoneValidation.valid && phoneValidation.normalized && !(isDemo && isFrank)
      ? phoneValidation.normalized
      : undefined;

  let desc = r.description;
  if (!desc) {
    if (isDemo) {
      desc = `Perfil de demostración de ${formattedName} en ${sector}, ${prov}.`;
    } else if (formattedName === 'Clínica Santa Lucía') {
      desc = 'Atención médica general y servicios de salud para residentes y visitantes en Montañita y la Ruta del Spondylus. Agenda de citas y consultas.';
    } else if (formattedName === 'Hostal Roses') {
      desc = 'Hospedaje acogedor y confortable en Montañita con WiFi de alta velocidad, parqueadero gratuito, piscina y pet friendly. Reservas directas.';
    } else if (formattedName === 'Sonrisas del Mar') {
      desc = 'Servicios profesionales y atención personalizada en la comuna de Montañita, Santa Elena.';
    } else if (formattedName === 'Msd') {
      desc = 'Tienda y comercio en Manglaralto. Catálogo digital de artículos y atención directa.';
    } else {
      desc = `${formattedName} en ${sector}, ${prov}. Menú digital y catálogo oficial en ubicame.cc.`;
    }
  }

  return {
    id_slug: r.slug,
    nombre: formattedName,
    tipo,
    icono,
    provincia: prov,
    ciudad: city,
    parroquia: parish,
    zona: sector,
    comuna: sector,
    latitud: coords.lat,
    longitud: coords.lng,
    es_referencia: false,
    es_servicio,
    prioridad: isDemo ? 3 : 1, // Demos NO llevan prioridad 1 ni sello de cliente oficial
    origen: 'ubicame_cc',
    whatsapp: safeWhatsapp,
    whatsapp_invalido: whatsappInvalid,
    whatsapp_es_frank: isFrank,
    url_perfil: `https://ubicame.cc/${r.slug}`,
    estado: !publicVisible || isSuspended ? 'pendiente' : 'activo',
    descripcion: desc,
    foto_url: r.coverUrl || r.bannerUrl || r.imageUrl || r.logoUrl || (r.slug === 'gitana' ? 'https://lh3.googleusercontent.com/grass-cs/AABkmLdzW8bg1HYlFnCye4q9VTgl9t29GaMcP5HCFyvzqhKmLGRjUVTEF1Bt-xrk5rewvyqvBB6eRQVBGQQYBEaE7Zhm1_EqhUQc09Ohg2N8nV5he6m6mW47hU-XYpqmFvHFrXqHXv2r=w413-h240-k-no' : undefined),
    business_type: r.businessType || undefined,
    vertical,
    es_demo: isDemo,
    public_visible: publicVisible,
    suspendido: isSuspended,
    motivo_suspension: r.suspendedReason || undefined,
    suscripcion_vencida: isExpired,
    suscripcion_expira_en: expiresAtIso,
    suscripcion_plan: latestSubscription?.plan || undefined,
  };
}

/**
 * Consulta la base de datos de ubicame.cc para obtener todos los negocios registrados.
 * Si detecta que un negocio no tiene latitud o longitud en PostgreSQL, la calcula
 * y actualiza automáticamente la base de datos para que quede georreferenciado permanentemente.
 */
export async function fetchUbicameCcBusinesses(): Promise<Lugar[]> {
  const connectionString = getUbicameCcDbUrl();
  const pool = new Pool({
    connectionString,
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
    connectionTimeoutMillis: 3500,
  });

  try {
    // Incluir también negocios suspendidos para marcarlos como vencidos/suspendidos en el directorio
    const res = await pool.query('SELECT * FROM "Restaurant" ORDER BY "createdAt" DESC');

    // Obtener la última suscripción aprobada ('APPROVED') por restaurante desde ManualSubscriptionPayment
    const subscriptionsByRestaurantId = new Map<string, SubscriptionSnapshot>();
    try {
      const sRes = await pool.query(`
        SELECT DISTINCT ON ("restaurantId")
          "restaurantId", plan, status, amount, "startsAt", "expiresAt", "approvedAt"
        FROM "ManualSubscriptionPayment"
        WHERE status = 'APPROVED'
        ORDER BY "restaurantId", COALESCE("approvedAt", "expiresAt", "startsAt") DESC
      `);
      for (const s of sRes.rows) {
        subscriptionsByRestaurantId.set(s.restaurantId, {
          plan: s.plan || undefined,
          status: s.status || undefined,
          amount: s.amount !== null && s.amount !== undefined ? Number(s.amount) : 0,
          startsAt: s.startsAt || null,
          expiresAt: s.expiresAt || null,
          approvedAt: s.approvedAt || null,
        });
      }
    } catch (sErr: any) {
      console.warn('⚠️ [ubicameSync] No se pudo consultar "ManualSubscriptionPayment" en ubicame.cc:', sErr.message);
    }

    // Obtener campañas activas de BusinessCampaign en ubicame.cc
    const campaignsByRestaurantId = new Map<string, CampanaLugar[]>();
    try {
      const cRes = await pool.query(`
        SELECT * FROM "BusinessCampaign"
        WHERE "isActive" = true
        ORDER BY "order" ASC, "createdAt" DESC
      `);
      for (const c of cRes.rows) {
        const list = campaignsByRestaurantId.get(c.restaurantId) || [];
        list.push({
          id: c.id,
          titulo: c.title,
          tipo: c.type || 'PROMO',
          badge: c.badgeText || (c.type === 'EVENT' ? 'Evento Especial' : 'Promoción'),
          descripcion: c.description || undefined,
          imagen_url: c.imageUrl || undefined,
          fecha_inicio: c.startDate ? new Date(c.startDate).toISOString() : undefined,
          fecha_fin: c.endDate ? new Date(c.endDate).toISOString() : undefined,
          fecha_evento: c.eventDate ? new Date(c.eventDate).toISOString() : undefined,
          hora_inicio: c.startTime || undefined,
          hora_fin: c.endTime || undefined,
          dias_semana: c.daysOfWeek || undefined,
          tipo_descuento: c.discountType || undefined,
          valor_descuento: c.discountValue ? Number(c.discountValue) : undefined,
          tipo_cta: c.ctaType || 'WHATSAPP',
          texto_cta: c.ctaText || 'Aprovechar por WhatsApp',
          mensaje_whatsapp: c.whatsappMessage || undefined,
          url_externa: c.externalUrl || undefined,
          es_activa: Boolean(c.isActive),
        });
        campaignsByRestaurantId.set(c.restaurantId, list);
      }
    } catch (cErr: any) {
      console.warn('⚠️ [ubicameSync] No se pudo consultar "BusinessCampaign" en ubicame.cc:', cErr.message);
    }

    const lugares: Lugar[] = [];
    const updatePromises: Promise<any>[] = [];

    for (const r of res.rows) {
      const latestSub = subscriptionsByRestaurantId.get(r.id);
      const lugar = mapRestaurantToLugar(r, latestSub);
      const restCampaigns = campaignsByRestaurantId.get(r.id) || [];
      lugar.campanas = restCampaigns;
      lugar.tiene_promo = restCampaigns.length > 0;
      lugar.campana_destacada = restCampaigns[0] || undefined;

      lugares.push(lugar);

      // Si el registro original en PostgreSQL carecía de coordenadas, actualizar la base de datos de inmediato
      const hasMissingDbCoords =
        r.latitude == null ||
        r.longitude == null ||
        isNaN(parseFloat(r.latitude)) ||
        parseFloat(r.latitude) === 0 ||
        isNaN(parseFloat(r.longitude)) ||
        parseFloat(r.longitude) === 0;

      if (hasMissingDbCoords && r.id) {
        updatePromises.push(
          pool.query(
            'UPDATE "Restaurant" SET latitude = $1, longitude = $2 WHERE id = $3',
            [lugar.latitud, lugar.longitud, r.id]
          ).catch((e: any) => {
            console.warn(`[ubicameSync] No se pudo guardar lat/lng para ${r.slug}:`, e.message);
          })
        );
      }
    }

    if (updatePromises.length > 0) {
      await Promise.all(updatePromises);
    }

    // Auto-sincronizar en segundo plano con el archivo JSON local
    if (lugares.length > 0) {
      persistLugaresToJsonAsync(lugares);
    }

    return lugares;
  } catch (err: any) {
    console.warn('⚠️ [ubicameSync] No se pudo consultar "Restaurant" en ubicame.cc:', err.message);
    return [];
  } finally {
    await pool.end().catch(() => {});
  }
}

/**
 * Registra qué campos fueron sobrescritos por el sync de ubicame.cc respecto
 * a la ficha existente en el directorio, para poder auditar si una edición
 * manual hecha desde el panel fue reemplazada.
 */
const OVERWRITE_TRACKED_FIELDS: (keyof Lugar)[] = [
  'nombre',
  'tipo',
  'icono',
  'vertical',
  'business_type',
  'es_servicio',
  'es_demo',
  'public_visible',
  'suspendido',
  'motivo_suspension',
  'suscripcion_vencida',
  'suscripcion_expira_en',
  'suscripcion_plan',
  'whatsapp',
  'whatsapp_invalido',
  'whatsapp_es_frank',
  'url_perfil',
  'estado',
  'prioridad',
  'provincia',
  'ciudad',
  'parroquia',
  'zona',
  'comuna',
];

function collectOverwrittenFields(existing: Lugar, incoming: Lugar): { field: string; before: unknown; after: unknown }[] {
  const changes: { field: string; before: unknown; after: unknown }[] = [];
  for (const field of OVERWRITE_TRACKED_FIELDS) {
    const before = existing[field];
    const after = incoming[field];
    if (before !== undefined && before !== after) {
      changes.push({ field, before, after });
    }
  }
  return changes;
}

function logOverwrittenFields(slug: string, changes: { field: string; before: unknown; after: unknown }[]) {
  if (changes.length === 0) return;
  const summary = changes.map(c => `${c.field}: ${JSON.stringify(c.before)} -> ${JSON.stringify(c.after)}`).join(' | ');
  console.info(`[ubicameSync] Campos sobrescritos en "${slug}": ${summary}`);
}

/**
 * Persiste los negocios en el archivo JSON local de forma no bloqueante
 */
function persistLugaresToJsonAsync(newUbicameLugares: Lugar[]) {
  try {
    const filePath = path.join(process.cwd(), 'src', 'data', 'lugares.json');
    if (!fs.existsSync(filePath)) return;

    const currentLugares: Lugar[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    let hasChanges = false;

    for (const u of newUbicameLugares) {
      const idx = currentLugares.findIndex(l => l.id_slug === u.id_slug);
      if (idx >= 0) {
        const existing = currentLugares[idx];
        // Preservar estrictamente las coordenadas existentes (especialmente reubicaciones satelitales)
        const hasExistingValidCoords =
          existing.latitud !== undefined &&
          !isNaN(existing.latitud) &&
          existing.longitud !== undefined &&
          !isNaN(existing.longitud);

        const merged: Lugar = {
          ...existing,
          ...u,
          // Preservar coordenadas satelitales y ediciones de propietario locales
          latitud: hasExistingValidCoords ? existing.latitud : u.latitud,
          longitud: hasExistingValidCoords ? existing.longitud : u.longitud,
          exactitud_gps: existing.exactitud_gps || u.exactitud_gps,
          foto_url: existing.foto_url || u.foto_url,
          descripcion: existing.descripcion || u.descripcion,
          email_propietario: existing.email_propietario || u.email_propietario,
          nombre_propietario: existing.nombre_propietario || u.nombre_propietario,
          campanas: u.campanas && u.campanas.length > 0 ? u.campanas : existing.campanas,
          tiene_promo: u.tiene_promo !== undefined ? u.tiene_promo : existing.tiene_promo,
          campana_destacada: u.campana_destacada || existing.campana_destacada,
        };

        // Detectar cambios en datos clave o campañas
        if (
          existing.latitud !== merged.latitud ||
          existing.longitud !== merged.longitud ||
          existing.tipo !== merged.tipo ||
          existing.vertical !== merged.vertical ||
          existing.es_demo !== merged.es_demo ||
          existing.suscripcion_vencida !== merged.suscripcion_vencida ||
          existing.suspendido !== merged.suspendido ||
          existing.whatsapp !== merged.whatsapp ||
          existing.whatsapp_invalido !== merged.whatsapp_invalido ||
          existing.url_perfil !== merged.url_perfil ||
          existing.tiene_promo !== merged.tiene_promo ||
          JSON.stringify(existing.campanas) !== JSON.stringify(merged.campanas)
        ) {
          logOverwrittenFields(u.id_slug, collectOverwrittenFields(existing, merged));
          currentLugares[idx] = merged;
          hasChanges = true;
        }
      } else {
        currentLugares.unshift(u);
        hasChanges = true;
      }
    }

    if (hasChanges) {
      currentLugares.sort((a, b) => {
        if (a.prioridad !== b.prioridad) return a.prioridad - b.prioridad;
        return a.nombre.localeCompare(b.nombre, 'es');
      });
      fs.writeFileSync(filePath, JSON.stringify(currentLugares, null, 2), 'utf-8');
    }
  } catch (e) {
    // Continuar sin interrumpir el flujo
  }
}

/**
 * Sincroniza los negocios de ubicame.cc tanto en el archivo JSON local como en PostgreSQL
 */
export async function syncUbicameCcWithDirectory(): Promise<{
  success: boolean;
  syncedCount: number;
  totalLugares: number;
  duplicatePreviews: DuplicatePreviewItem[];
  businesses: { nombre: string; vertical: string; lat: number; lng: number }[];
}> {
  const businesses = await fetchUbicameCcBusinesses();

  const filePath = path.join(process.cwd(), 'src', 'data', 'lugares.json');
  let currentLugares: Lugar[] = [];

  try {
    if (fs.existsSync(filePath)) {
      currentLugares = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (e) {
    console.error('Error leyendo lugares.json:', e);
  }

  // Vista previa SIN unir ni borrar duplicados todavía
  const duplicatePreviews = previewDuplicateMatches(currentLugares, businesses);

  if (businesses.length > 0) {
    for (const b of businesses) {
      const idx = currentLugares.findIndex(l => l.id_slug === b.id_slug);
      if (idx >= 0) {
        const existing = currentLugares[idx];
        const hasExistingValidCoords =
          existing.latitud !== undefined &&
          !isNaN(existing.latitud) &&
          existing.longitud !== undefined &&
          !isNaN(existing.longitud);

        const merged: Lugar = {
          ...existing,
          ...b,
          latitud: hasExistingValidCoords ? existing.latitud : b.latitud,
          longitud: hasExistingValidCoords ? existing.longitud : b.longitud,
          exactitud_gps: existing.exactitud_gps || b.exactitud_gps,
        };
        logOverwrittenFields(b.id_slug, collectOverwrittenFields(existing, merged));
        currentLugares[idx] = merged;
      } else {
        currentLugares.unshift(b);
      }
    }

    currentLugares.sort((a, b) => {
      if (a.prioridad !== b.prioridad) return a.prioridad - b.prioridad;
      return a.nombre.localeCompare(b.nombre, 'es');
    });

    try {
      fs.writeFileSync(filePath, JSON.stringify(currentLugares, null, 2), 'utf-8');
    } catch (e) {
      console.error('Error guardando en lugares.json:', e);
    }
  }

  return {
    success: true,
    syncedCount: businesses.length,
    totalLugares: currentLugares.length,
    duplicatePreviews,
    businesses: businesses.map(b => ({
      nombre: b.nombre,
      vertical: b.tipo,
      lat: b.latitud,
      lng: b.longitud,
    })),
  };
}
