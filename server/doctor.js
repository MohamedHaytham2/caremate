// حساب الدكتور: المريض بيعمل دعوة بإيميل الدكتور وبالمجالات اللي يوافق يشاركها،
// الدكتور بيعمل حسابه من نفس الدعوة وبيشوف اللي المريض وافق عليه بس، والمريض يقدر يوقفها في أي وقت.
// البيانات بتتقرا وتتقطع على السيرفر، مش في المتصفح، فاللي مش مسموح بيه مابيوصلش للدكتور أصلاً.
import { randomBytes } from 'node:crypto';
import { get, set } from './store.js';
import { readData } from './vault.js';
import { send, readJson, limited, countHit, clientIp } from './http.js';
import { currentUser, createAccount, openSession } from './auth.js';
import { logEvent } from './audit.js';

export const SCOPES = ['profile', 'vitals', 'meds', 'symptoms', 'labs', 'appts', 'vaccines', 'lifestyle', 'docs', 'plan'];
const DAY = 24 * 60 * 60 * 1000;
const MAX_INVITES = 20;
const MAX_NOTE = 2000;
const LINK_DAYS = 7;

// كل مفتاح في بيانات الحساب بيرجع لأنهي مجال
const KEY_SCOPE = {
  profile: 'profile',
  bp: 'vitals', sugar: 'vitals', temp: 'vitals', pulse: 'vitals', oxygen: 'vitals', resp: 'vitals',
  meds: 'meds', rx: 'meds', interactions: 'meds',
  symptoms: 'symptoms',
  labs: 'labs',
  appts: 'appts',
  vaccines: 'vaccines',
  life: 'lifestyle', lifeGoals: 'lifestyle', checkins: 'lifestyle',
  documents: 'docs',
  plan: 'plan',
};

const invKey = (id) => `cm:docinv:${id}`;
const ofPatient = (uid) => `cm:docinvs:${uid}`;
const ofDoctor = (uid) => `cm:docof:${uid}`;
const ALL = 'cm:docall';

const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max).trim() : '');
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const add = (list, v) => (list.includes(v) ? list : [...list, v]);
const linkAlive = (inv) => inv && inv.status === 'pending' && (!inv.linkExpiresAt || inv.linkExpiresAt > Date.now());
const live = (inv) => inv && inv.status === 'accepted' && (!inv.expiresAt || inv.expiresAt > Date.now());

const DATE_FIELDS = ['date', 'at', 'ts', 'takenAt', 'startedAt', 'createdAt', 'day', 'when'];
const itemDate = (item) => {
  if (!item || typeof item !== 'object') return '';
  for (const f of DATE_FIELDS) {
    const v = item[f];
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  }
  return '';
};

// نقص الفترة الزمنية اللي المريض حددها، من غير ما نغيّر شكل البيانات
function within(value, since) {
  if (!since) return value;
  if (Array.isArray(value)) return value.filter((x) => { const d = itemDate(x); return !d || d >= since; });
  if (value && typeof value === 'object') {
    const keys = Object.keys(value);
    const dated = keys.filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k));
    if (dated.length && dated.length === keys.length) {
      const out = {};
      for (const k of keys) if (k >= since) out[k] = value[k];
      return out;
    }
  }
  return value;
}

async function snapshotFor(inv) {
  const doc = await readData(inv.patientId);
  const map = (doc && doc.data) || {};
  const since = inv.days ? new Date(Date.now() - inv.days * DAY).toISOString().slice(0, 10) : '';
  const out = {};
  for (const [name, raw] of Object.entries(map)) {
    if (name.includes(':')) continue; // ملفات أفراد العيلة ليها موافقة لوحدها، مش بتتشارك هنا
    const scope = KEY_SCOPE[name];
    if (!scope || !inv.scope.includes(scope)) continue;
    let value;
    try { value = JSON.parse(raw); } catch { continue; }
    const cut = within(value, since);
    // الجزء الفاضي مايتبعتش للدكتور
    if (cut === null || cut === '' || (Array.isArray(cut) && cut.length === 0)) continue;
    if (cut && typeof cut === 'object' && !Array.isArray(cut) && Object.keys(cut).length === 0) continue;
    out[name] = cut;
  }
  return out;
}

const patientView = (inv) => ({
  id: inv.id,
  doctorName: inv.doctorName,
  doctorEmail: inv.doctorEmail,
  scope: inv.scope,
  days: inv.days,
  status: inv.status,
  createdAt: inv.createdAt,
  acceptedAt: inv.acceptedAt || null,
  expiresAt: inv.expiresAt || null,
  linkExpiresAt: inv.linkExpiresAt || null,
  lastSeenAt: inv.lastSeenAt || null,
  notes: inv.notes || [],
  expired: !!(inv.expiresAt && inv.expiresAt <= Date.now()),
});

async function publicInvite(res, token) {
  const inv = await get(invKey(token));
  if (!inv) return send(res, 404, { error: 'not_found' });
  if (inv.status === 'revoked') return send(res, 410, { error: 'revoked' });
  if (inv.status === 'accepted') return send(res, 409, { error: 'already_accepted' });
  if (!linkAlive(inv)) return send(res, 410, { error: 'expired' });
  return send(res, 200, {
    invite: { patientName: inv.patientName, doctorName: inv.doctorName, doctorEmail: inv.doctorEmail, scope: inv.scope, days: inv.days, linkExpiresAt: inv.linkExpiresAt },
  });
}

async function patientSide(res, user) {
  const ids = (await get(ofPatient(user.id))) || [];
  const list = [];
  for (const id of ids) {
    const inv = await get(invKey(id));
    if (inv && inv.patientId === user.id) list.push(patientView(inv));
  }
  list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return send(res, 200, { invites: list });
}

async function doctorDesk(res, user) {
  if ((user.role || 'patient') !== 'doctor') return send(res, 403, { error: 'not_doctor' });
  const ids = (await get(ofDoctor(user.id))) || [];
  const list = [];
  for (const id of ids) {
    const inv = await get(invKey(id));
    if (!inv || inv.doctorId !== user.id) continue;
    if (inv.status !== 'accepted') continue;
    list.push({ id: inv.id, patientName: inv.patientName, scope: inv.scope, days: inv.days, acceptedAt: inv.acceptedAt, expiresAt: inv.expiresAt || null, lastSeenAt: inv.lastSeenAt || null, active: live(inv) });
  }
  list.sort((a, b) => (b.acceptedAt || 0) - (a.acceptedAt || 0));
  return send(res, 200, { patients: list });
}

async function doctorRead(res, user, id) {
  if ((user.role || 'patient') !== 'doctor') return send(res, 403, { error: 'not_doctor' });
  const inv = await get(invKey(id));
  if (!inv || inv.doctorId !== user.id || inv.status !== 'accepted') return send(res, 404, { error: 'not_found' });
  if (!live(inv)) return send(res, 410, { error: inv.expiresAt && inv.expiresAt <= Date.now() ? 'expired' : 'revoked' });
  const snapshot = await snapshotFor(inv);
  inv.lastSeenAt = Date.now();
  await set(invKey(id), inv);
  await logEvent(inv.patientId, 'doctor.view', { who: inv.doctorName, email: inv.doctorEmail, id });
  return send(res, 200, {
    patient: { name: inv.patientName, scope: inv.scope, days: inv.days, acceptedAt: inv.acceptedAt, expiresAt: inv.expiresAt || null },
    snapshot,
    notes: inv.notes || [],
  });
}

async function invite(res, user, body) {
  if ((user.role || 'patient') === 'doctor') return send(res, 403, { error: 'doctor_account' });
  const doctorName = str(body.doctorName, 80);
  const doctorEmail = str(body.doctorEmail, 200).toLowerCase();
  const scope = (Array.isArray(body.scope) ? body.scope : []).filter((s) => SCOPES.includes(s));
  const days = [7, 30, 90, 365].includes(Number(body.days)) ? Number(body.days) : 30;
  if (!doctorName || !emailOk(doctorEmail) || scope.length === 0) return send(res, 400, { error: 'invalid_input' });

  const ids = (await get(ofPatient(user.id))) || [];
  let active = 0;
  for (const id of ids) {
    const inv = await get(invKey(id));
    if (inv && (linkAlive(inv) || live(inv))) active += 1;
  }
  if (active >= MAX_INVITES) return send(res, 429, { error: 'too_many' });

  const now = Date.now();
  const inv = {
    id: randomBytes(18).toString('base64url'),
    patientId: user.id,
    patientName: user.name,
    doctorName,
    doctorEmail,
    scope,
    days,
    status: 'pending',
    createdAt: now,
    linkExpiresAt: now + LINK_DAYS * DAY,
    expiresAt: null,
    doctorId: null,
    acceptedAt: null,
    lastSeenAt: null,
    notes: [],
  };
  await set(invKey(inv.id), inv);
  await set(ofPatient(user.id), add(ids, inv.id));
  await set(ALL, add((await get(ALL)) || [], inv.id));
  await logEvent(user.id, 'doctor.invited', { who: doctorName, email: doctorEmail, scope: scope.join(',') });
  return send(res, 201, { invite: patientView(inv) });
}

async function accept(req, res, body) {
  if (countHit(`docaccept:${clientIp(req)}`, 10, 60_000)) return send(res, 429, { error: 'rate_limit' });
  const id = str(body.invite, 60);
  const inv = await get(invKey(id));
  if (!inv) return send(res, 404, { error: 'not_found' });
  if (inv.status === 'revoked') return send(res, 410, { error: 'revoked' });
  if (inv.status === 'accepted') return send(res, 409, { error: 'already_accepted' });
  if (!linkAlive(inv)) return send(res, 410, { error: 'expired' });

  const made = await createAccount({ name: str(body.name, 80) || inv.doctorName, email: inv.doctorEmail, password: String(body.password || ''), role: 'doctor' });
  if (!made.ok) return send(res, made.status, { error: made.error });

  inv.status = 'accepted';
  inv.doctorId = made.user.id;
  inv.doctorName = made.user.name;
  inv.acceptedAt = Date.now();
  inv.expiresAt = inv.days ? inv.acceptedAt + inv.days * DAY : null;
  await set(invKey(id), inv);
  await set(ofDoctor(made.user.id), add((await get(ofDoctor(made.user.id))) || [], inv.id));
  await openSession(req, res, made.user.id);
  await logEvent(inv.patientId, 'doctor.accepted', { who: made.user.name, email: inv.doctorEmail, id });
  await logEvent(made.user.id, 'doctor.account', { patient: inv.patientName, id });
  return send(res, 201, { user: made.user, invite: { id } });
}

async function revoke(res, user, body) {
  const id = str(body.id, 60);
  const inv = await get(invKey(id));
  if (!inv || inv.patientId !== user.id) return send(res, 404, { error: 'not_found' });
  inv.status = 'revoked';
  inv.revokedAt = Date.now();
  await set(invKey(id), inv);
  await logEvent(user.id, 'doctor.revoked', { who: inv.doctorName, email: inv.doctorEmail });
  if (inv.doctorId) await logEvent(inv.doctorId, 'doctor.revoked_by_patient', { patient: inv.patientName });
  return send(res, 200, { invite: patientView(inv) });
}

async function update(res, user, body) {
  const id = str(body.id, 60);
  const inv = await get(invKey(id));
  if (!inv || inv.patientId !== user.id) return send(res, 404, { error: 'not_found' });
  if (inv.status === 'revoked') return send(res, 410, { error: 'revoked' });
  const scope = (Array.isArray(body.scope) ? body.scope : []).filter((s) => SCOPES.includes(s));
  const days = [7, 30, 90, 365].includes(Number(body.days)) ? Number(body.days) : inv.days;
  if (scope.length === 0) return send(res, 400, { error: 'invalid_input' });
  inv.scope = scope;
  inv.days = days;
  if (inv.status === 'accepted') inv.expiresAt = days ? Date.now() + days * DAY : null;
  await set(invKey(id), inv);
  await logEvent(user.id, 'doctor.updated', { who: inv.doctorName, scope: scope.join(','), days });
  return send(res, 200, { invite: patientView(inv) });
}

async function note(res, user, body) {
  if ((user.role || 'patient') !== 'doctor') return send(res, 403, { error: 'not_doctor' });
  const id = str(body.id, 60);
  const text = str(body.text, MAX_NOTE);
  const inv = await get(invKey(id));
  if (!inv || inv.doctorId !== user.id || inv.status !== 'accepted') return send(res, 404, { error: 'not_found' });
  if (!live(inv)) return send(res, 410, { error: 'revoked' });
  if (!text) return send(res, 400, { error: 'invalid_input' });
  inv.notes = [...(inv.notes || []), { at: new Date().toISOString(), text, by: inv.doctorName }].slice(-50);
  await set(invKey(id), inv);
  await logEvent(inv.patientId, 'doctor.note', { who: inv.doctorName, text: text.slice(0, 160) });
  return send(res, 201, { notes: inv.notes });
}

export async function handleDoctor(req, res) {
  try {
    const url = new URL(req.url || '/', 'https://x');
    if (req.method === 'GET') {
      const token = str(url.searchParams.get('invite'), 60);
      if (token) return await publicInvite(res, token);
      const user = await currentUser(req);
      if (!user) return send(res, 401, { error: 'auth' });
      if (url.searchParams.get('mine')) return await patientSide(res, user);
      if (url.searchParams.get('desk')) {
        const id = str(url.searchParams.get('id'), 60);
        return id ? await doctorRead(res, user, id) : await doctorDesk(res, user);
      }
      return send(res, 400, { error: 'bad_request' });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'bad_request' });
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'bad_request' });

    const body = await readJson(req, 32 * 1024);
    const action = str(body.action, 20);
    if (action === 'accept') return await accept(req, res, body);
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'auth' });
    if (action === 'invite') return await invite(res, user, body);
    if (action === 'revoke') return await revoke(res, user, body);
    if (action === 'update') return await update(res, user, body);
    if (action === 'note') return await note(res, user, body);
    return send(res, 400, { error: 'bad_request' });
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) console.error('doctor', e);
    if (e.code === 'no_store') return send(res, 503, { error: 'store' });
    return send(res, status === 413 ? 413 : status === 400 ? 400 : 500, { error: status === 413 ? 'too_large' : status === 400 ? 'bad_request' : 'server' });
  }
}
