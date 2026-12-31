/**
 * Who may do what with election figures.
 *
 * Being signed in is not enough: a free shop account is a login too. Each
 * rule takes the full account record and answers true or false, so the rules
 * can be read and tested in one place (see __tests__/access.test.js).
 */

export const ADMIN_ROLES = ['admin', 'super_admin'];
export const AGENT_ROLES = ['polling_agent', 'agent', 'election_agent'];
export const MANAGER_ROLES = ['ward_manager', 'constituency_manager', 'district_manager', 'provincial_manager', 'province_manager', 'national_manager'];
/** Everyone who works on the election, from polling agents to super admin. */
export const STAFF_ROLES = [...AGENT_ROLES, ...MANAGER_ROLES, ...ADMIN_ROLES];
export const NATIONAL_ROLES = ['national_manager', ...ADMIN_ROLES];

const LEVELS = ['polling_station', 'ward', 'constituency', 'district', 'province', 'national'];
const PARENT_FIELD = { ward: 'wardId', constituency: 'constituencyId', district: 'districtId', province: 'provinceId' };

function levelOf(role) {
  if (AGENT_ROLES.includes(role)) return 'polling_station';
  if (role === 'province_manager' || role === 'provincial_manager') return 'province';
  if (MANAGER_ROLES.includes(role)) return role.replace('_manager', '');
  return ADMIN_ROLES.includes(role) ? 'national' : null;
}

export const isNational = (user) => NATIONAL_ROLES.includes(user?.role);

/** The polling station an agent is assigned to. */
export const stationOf = (user) => user?.pollingStationId || user?.scopeId || '';

/** Submit a station's results, or change its voter roll. */
export function canActForStation(user, pollingStationId) {
  if (isNational(user)) return true;
  return AGENT_ROLES.includes(user?.role) && !!pollingStationId && stationOf(user) === pollingStationId;
}

/** Enter or delete announced (ECZ) figures: only for the area you are assigned to. */
export function canEnterFigures(user, levelType, levelId) {
  if (isNational(user)) return true;
  if (levelType === 'station') levelType = 'polling_station'; // the name the entry screen sends
  const own = levelOf(user?.role);
  if (!own || !levelId) return false;
  if (own === 'polling_station') return levelType === own && stationOf(user) === levelId;
  return (levelType === own || levelType === user.scopeType) && user.scopeId === levelId;
}

/** Approve or reject something from a level below yours, inside your area. */
function canReview(user, levelType, record) {
  if (isNational(user)) return true;
  if (levelType === 'station') levelType = 'polling_station';
  if (!LEVELS.includes(levelType)) return false;
  const own = levelOf(user?.role);
  if (!own || !user.scopeId || LEVELS.indexOf(levelType) >= LEVELS.indexOf(own)) return false;
  const recordArea = record?.[PARENT_FIELD[own]];
  // Older records may not name their parent area.
  return !recordArea || recordArea === user.scopeId;
}
export const canReviewFigures = (user, figure) => canReview(user, figure?.levelType, figure);
export const canReviewSubmission = (user, submission) => canReview(user, 'polling_station', submission);

/** Vote counts must be whole numbers, zero or more. */
export const isCount = (v) => v === undefined || v === null || v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0);

/**
 * Applicants fill in these forms without logging in, so anything the office
 * decides (status, membership number, certificates, logins) is removed from
 * what they send.
 */
const OFFICE_ONLY = /^(id|status|statusNote|membershipNumber|joinDate|createdAt|updatedAt|approved.*|review.*|login.*|pendingPassword|account(Pending|Creation.*)|adoption.*|appointment.*|certificateIssuedAt|election(Position|Year)|registration(Id|Type)|orderId)$/;
export function applicantFields(input, { keep = [] } = {}) {
  refuseHarmful(input);
  return Object.fromEntries(Object.entries(input || {}).filter(([k]) => keep.includes(k) || !OFFICE_ONLY.test(k)));
}

// Administrators open what applicants send, so it may only be a picture or a
// PDF: a web page or a script would run with the administrator's rights.
const FILE_TYPES = /^data:(image\/(jpe?g|png|webp|gif|heic|heif)|application\/pdf)[;,]/i;
function refuseHarmful(value, depth = 0) {
  if (depth > 8) throw new Error('This application could not be read. Please try again.');
  if (typeof value === 'string') {
    const start = value.slice(0, 200).replace(/[\s\u0000-\u001f]/g, '');
    if (/^(javascript|vbscript|blob|file):/i.test(start) || (/^data:([\w.+-]+\/[\w.+-]+)?[;,]/i.test(start) && !FILE_TYPES.test(value.trim()))) throw new Error('Please send documents as a photo (JPG or PNG) or a PDF.');
  } else if (value && typeof value === 'object') for (const v of Object.values(value)) refuseHarmful(v, depth + 1);
}

/** The type to serve a stored file with. Anything a browser could run is offered as a plain download. */
export function safeFileType(meta) {
  const type = String(meta || '').replace(/^data:/, '').split(';')[0].toLowerCase();
  return /^(image\/(jpeg|jpg|png|webp|gif|avif)|application\/(pdf|msword|vnd\.[\w.+-]+)|audio\/[\w.+-]+|video\/[\w.+-]+)$/.test(type) ? type : 'application/octet-stream';
}

/** A cooperative or chamber as other partners may see it. */
export function publicOrg(reg) {
  if (!reg) return null;
  const { id, cooperativeName, chamberName, contactPerson, contactPhone, phone, email, website, ward, district, province, address, memberBusinesses, membershipNumbers, createdAt, updatedAt } = reg;
  return {
    id, cooperativeName, chamberName, contactPerson, contactPhone, phone, email, website, ward, district, province, address, memberBusinesses, createdAt, updatedAt,
    // Only how many members there are, not who they are.
    ...(Array.isArray(membershipNumbers) ? { membershipNumbers: membershipNumbers.map(() => '') } : {}),
  };
}

const HTML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (v) => String(v ?? '').replace(/[&<>"']/g, c => HTML[c]);
