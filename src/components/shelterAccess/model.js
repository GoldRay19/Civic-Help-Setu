export const sites = {
  patapur: { name: 'Patapur Pry. School', lat: 21.420694, lon: 86.75111, page: 214 },
  bishnupur: { name: 'Bishnupur Cyclone Shelter', lat: 21.265961, lon: 86.81982, page: 226 },
  baripada: { name: 'Baripada Cyclone Shelter', lat: 21.275457, lon: 86.84611, page: 226 },
};
export const plan = 'https://www.osdma.org/wp-content/uploads/2019/05/BALASORE_DDMP_2025-26.pdf#page=';
export const contacts = 'https://www.osdma.org/emergency-contacts/';
export const needs = {
  step: ['Step-free entrance','बिना सीढ़ी प्रवेश'],
  toilet: ['Accessible toilet','सुलभ शौचालय'],
  power: ['Backup power','बैकअप बिजली'],
  communication: ['Communication assistance','संचार सहायता'],
  quiet: ['Low-sensory space','शांत स्थान'],
  family: ['Family space','परिवार के लिए जगह'],
  care: ['Caregiver access','देखभालकर्ता के लिए प्रवेश'],
  animal: ['Service animals permitted','सहायक पशुओं की अनुमति'],
  transport: ['Accessible transport route','सुलभ परिवहन मार्ग'],
};
export const concerns = {
  unsafe: ['Safety concern','सुरक्षा की चिंता'],
  conflict: ['Conflicting information','विरोधी जानकारी'],
  blocked: ['Access blocked','मार्ग अवरुद्ध'],
  capacity: ['Capacity may have changed','क्षमता बदलने की संभावना'],
};
export function validCheck(data) {
  return data && Number.isInteger(data.spaces) && data.spaces >= 0 && data.spaces <= 100000 &&
    data.features && Object.keys(data.features).length === Object.keys(needs).length &&
    Object.keys(needs).every(key => ['yes','no','unknown'].includes(data.features[key]));
}
export function state(data, now) {
  if (!validCheck(data) || !Number.isFinite(data.checked) || data.checked > now) return 'unknown';
  if (now - data.checked >= 30 * 60000) return 'stale';
  return data.spaces ? 'available' : 'full';
}
export function matches(data, filters, now) {
  return state(data, now) === 'available' && filters.every(key => data.features[key] === 'yes');
}
