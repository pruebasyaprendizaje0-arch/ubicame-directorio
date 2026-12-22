/**
 * Validación y normalización estricta de números de WhatsApp para Ecuador.
 *
 * Reglas:
 * - Formato válido final: 593 + 9 dígitos que empiezan por 9 (exactamente 12 dígitos: ^5939\d{8}$).
 * - Si empieza por 5930 y al quitar ese cero quedan 12 dígitos que empiezan por 5939,
 *   se acepta y se guarda ya normalizado.
 * - Si aun así no queda en 5939 + 8 dígitos (ej. 14 dígitos o fijo), se rechaza.
 * - Detecta el número de respaldo/administrador de Frank (593994916012) para no
 *   mostrarlo como contacto comercial en demos.
 */

export const FRANK_WHATSAPP = '593994916012';

export interface PhoneValidationResult {
  valid: boolean;
  normalized?: string;
  isFrankNumber: boolean;
  reason?:
    | 'empty'
    | 'leading_zero_after_593'
    | 'invalid_length'
    | 'invalid_prefix';
  errorMessage?: string;
}

export function normalizeEcuadorWhatsApp(raw?: string | null): PhoneValidationResult {
  if (!raw || typeof raw !== 'string') {
    return {
      valid: false,
      isFrankNumber: false,
      reason: 'empty',
    };
  }

  const digits = raw.replace(/\D/g, '');
  if (!digits) {
    return {
      valid: false,
      isFrankNumber: false,
      reason: 'empty',
    };
  }

  let candidate = digits;
  // Error de dedo más común: 5930 + 9 dígitos móviles -> quitar el 0 extra
  if (candidate.startsWith('5930')) {
    const withoutExtraZero = '593' + candidate.slice(4);
    if (/^5939\d{8}$/.test(withoutExtraZero)) {
      candidate = withoutExtraZero;
    } else {
      return {
        valid: false,
        isFrankNumber: false,
        reason: 'leading_zero_after_593',
        errorMessage: 'Número de WhatsApp inválido (solo celular): no queda en 5939 + 8 dígitos al quitar el 0 después de 593.',
      };
    }
  } else if (candidate.startsWith('09') && candidate.length === 10) {
    // Permitir entrada local de 10 dígitos (09XXXXXXXX)
    candidate = '593' + candidate.slice(1);
  } else if (candidate.startsWith('9') && candidate.length === 9) {
    // Permitir entrada local de 9 dígitos (9XXXXXXXX)
    candidate = '593' + candidate;
  }

  if (candidate.length !== 12) {
    return {
      valid: false,
      isFrankNumber: false,
      reason: 'invalid_length',
      errorMessage: `Número de WhatsApp inválido (solo celular): debe tener 12 dígitos (593 + 9 dígitos móviles). Se recibieron ${digits.length}.`,
    };
  }

  if (!/^5939\d{8}$/.test(candidate)) {
    return {
      valid: false,
      isFrankNumber: false,
      reason: 'invalid_prefix',
      errorMessage: 'Número de WhatsApp inválido (solo celular): debe comenzar con 593 seguido de 9 dígitos que inicien en 9.',
    };
  }

  return {
    valid: true,
    normalized: candidate,
    isFrankNumber: candidate === FRANK_WHATSAPP,
  };
}

export function isValidEcuadorWhatsApp(raw?: string | null): boolean {
  return normalizeEcuadorWhatsApp(raw).valid;
}

export function isFrankWhatsApp(raw?: string | null): boolean {
  if (!raw) return false;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return false;
  return digits === FRANK_WHATSAPP || digits === '0994916012' || digits === '994916012';
}

/**
 * Devuelve la URL segura de wa.me para un lugar o undefined si:
 * - No tiene número
 * - El número es inválido (ej. 14 dígitos o 5930...)
 * - Es un demo y el número es el de Frank (o no tiene número propio)
 */
export function getSafeWhatsAppUrl(place: {
  whatsapp?: string | null;
  es_demo?: boolean;
  whatsapp_invalido?: boolean;
  whatsapp_es_frank?: boolean;
}): string | undefined {
  if (place.whatsapp_invalido) return undefined;
  const res = normalizeEcuadorWhatsApp(place.whatsapp);
  if (!res.valid || !res.normalized) return undefined;
  if (place.es_demo && (place.whatsapp_es_frank || res.isFrankNumber)) {
    return undefined;
  }
  return `https://wa.me/${res.normalized}`;
}
