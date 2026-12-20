// SumberKopi browser runtime — original implementation for the Open Agentic Web
// Challenge. Runs a data-only agent network (Neuro SAN data model, JSON form)
// entirely in the visitor's browser. Zero-key deterministic demo mode by
// default; optional BYOK to an OpenAI-compatible router chosen by the visitor.
export const CATALOG = [
  { id: 'kawi-robusta', name: 'Kawi Robusta', origin: 'Gunung Kawi, Malang (demo)', roast: 'medium-dark', notes: ['chocolate', 'nutty'], acidity: 2, body: 5, caffeine: 'high', price_idr_250g: 45000, stock_kg: 18 },
  { id: 'kawi-arabica', name: 'Kawi Arabica', origin: 'Gunung Kawi, Malang (demo)', roast: 'medium', notes: ['citrus', 'caramel'], acidity: 4, body: 3, caffeine: 'medium', price_idr_250g: 85000, stock_kg: 9 },
  { id: 'liberica-blend', name: 'Liberica Blend', origin: 'East Java (demo)', roast: 'medium', notes: ['smoky', 'jackfruit'], acidity: 2, body: 4, caffeine: 'medium', price_idr_250g: 60000, stock_kg: 6 },
];
export const VISIT_SLOTS = [
  { id: 'sat-0900', label: 'Saturday 09:00 WIB', capacity: 12, includes: ['farm walk', 'roasting demo', 'cupping'] },
  { id: 'sun-0900', label: 'Sunday 09:00 WIB', capacity: 12, includes: ['farm walk', 'harvest talk', 'cupping'] },
];
export const BREW_RATIOS = { tubruk: { ratio: 12, grind: 'fine', temp_c: 92 }, v60: { ratio: 15, grind: 'medium', temp_c: 93 }, 'french-press': { ratio: 12, grind: 'coarse', temp_c: 94 }, moka: { ratio: 10, grind: 'fine-medium', temp_c: 90 } };

export function validateNetwork(net) {
  const errors = [];
  if (!net || typeof net !== 'object') return ['network must be an object'];
  const tools = Array.isArray(net.tools) ? net.tools : [];
  if (!tools.length) errors.push('network.tools must be a non-empty array');
  const names = new Set();
  for (const a of tools) {
    if (!a.name) errors.push('agent missing name');
    if (names.has(a.name)) errors.push(`duplicate agent: ${a.name}`);
    names.add(a.name);
    if (!a.function?.description) errors.push(`${a.name}: missing function.description`);
    if (!a.instructions) errors.push(`${a.name}: missing instructions`);
  }
  const front = net.metadata?.front_man;
  if (!front || !names.has(front)) errors.push(`front_man "${front}" is not a declared agent`);
  for (const a of tools) for (const t of a.tools || []) {
    if (typeof t === 'string' && !t.startsWith('http') && !names.has(t)) errors.push(`${a.name} references unknown agent/tool: ${t}`);
  }
  return errors;
}

export function validateManifest(m) {
  const errors = [];
  if (!Array.isArray(m?.networks) || !m.networks.length) errors.push('manifest.networks must be non-empty');
  for (const n of m?.networks || []) {
    if (!n.name || !n.front_man || !n.hocon) errors.push('each network needs name, front_man and hocon');
  }
  if (!m?.runtime) errors.push('manifest.runtime is required');
  if (!m?.peer_policy) errors.push('manifest.peer_policy is required');
  return errors;
}

// Site actions: same handlers the page buttons call. Writes require confirmation.
export function createSite(state = { basket: [], visits: [] }) {
  return {
    state,
    get_catalog: () => ({ beans: CATALOG, visit_slots: VISIT_SLOTS, demo_data: true }),
    add_to_basket: ({ bean_id, qty = 1 }, { confirmed } = {}) => {
      if (!confirmed) return { status: 'needs_confirmation', action: 'add_to_basket', args: { bean_id, qty } };
      const bean = CATALOG.find(b => b.id === bean_id);
      if (!bean) return { status: 'error', error: `unknown bean: ${bean_id}` };
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) return { status: 'error', error: 'qty must be 1..20' };
      state.basket.push({ bean_id, qty, subtotal_idr: bean.price_idr_250g * qty });
      return { status: 'ok', basket: state.basket, total_idr: state.basket.reduce((s, i) => s + i.subtotal_idr, 0), note: 'Demo basket in page memory. No payment is collected.' };
    },
    plan_visit: ({ slot_id, party_size = 2 }, { confirmed } = {}) => {
      if (!confirmed) return { status: 'needs_confirmation', action: 'plan_visit', args: { slot_id, party_size } };
      const slot = VISIT_SLOTS.find(s => s.id === slot_id);
      if (!slot) return { status: 'error', error: `unknown slot: ${slot_id}` };
      if (party_size < 1 || party_size > slot.capacity) return { status: 'error', error: `party_size must be 1..${slot.capacity}` };
      const booking = { slot_id, party_size, label: slot.label, demo: true };
      state.visits.push(booking);
      return { status: 'ok', booking, note: 'Demo reservation in page memory only.' };
    },
  };
}

const ROUTES = [
  { agent: 'brew_coach', test: /\b(brew|v60|tubruk|french|moka|seduh|ratio)\b/i },
  { agent: 'visit_planner', test: /\b(visit|tour|farm|kunjung|wisata|slot)\b/i },
  { agent: 'bean_advisor', test: /\b(bean|coffee|kopi|robusta|arabica|liberica|price|harga|buy|beli)\b/i },
];

export function runNetwork(net, request, site = createSite(), opts = {}) {
  const errors = validateNetwork(net);
  if (errors.length) return { status: 'error', errors };
  const maxSteps = Math.min(opts.maxSteps ?? 6, 12);
  const trace = [{ step: 1, agent: net.metadata.front_man, event: 'received', request }];
  const route = ROUTES.find(r => r.test.test(request));
  const specialist = route?.agent ?? 'bean_advisor';
  if (trace.length >= maxSteps) return { status: 'error', errors: ['execution limit reached'], trace };
  trace.push({ step: 2, agent: specialist, event: 'delegated' });
  const catalog = site.get_catalog();
  let answer;
  if (specialist === 'brew_coach') {
    const method = (request.match(/v60|tubruk|french-press|french|moka/i)?.[0] || 'tubruk').toLowerCase().replace('french', 'french-press');
    const cups = Math.min(12, Math.max(1, parseInt(request.match(/(\d+)\s*(cup|cangkir)/i)?.[1] || '1', 10)));
    const r = BREW_RATIOS[method]; const water = cups * 200; const grams = Math.round(water / r.ratio);
    answer = `${method}: ${grams} g coffee for ${water} ml water (1:${r.ratio}), ${r.grind} grind, ~${r.temp_c}°C.`;
  } else if (specialist === 'visit_planner') {
    answer = 'Demo visit slots: ' + catalog.visit_slots.map(s => `${s.label} (up to ${s.capacity}, includes ${s.includes.join(', ')})`).join('; ') + '. Tell me a slot and party size and I will ask you to confirm before reserving.';
  } else {
    const budget = parseInt((request.match(/(\d{2,3})[.,]?(\d{3})/)?.[0] || '').replace(/[.,]/g, ''), 10);
    const pool = budget ? catalog.beans.filter(b => b.price_idr_250g <= budget) : catalog.beans;
    answer = (pool.length ? pool : catalog.beans).map(b => `${b.name} — ${b.roast}, ${b.notes.join('/')}, acidity ${b.acidity}/5, body ${b.body}/5, Rp${b.price_idr_250g.toLocaleString('id-ID')}/250g (demo price, stock ${b.stock_kg} kg)`).join('\n');
  }
  trace.push({ step: 3, agent: specialist, event: 'answered_from_site_data' });
  return { status: 'ok', front_man: net.metadata.front_man, specialist, answer, trace, mode: 'zero-key-demo' };
}

// Peer loading: consent first, exact-name match, key never leaves this origin.
export async function loadPeerNetwork(peerUrl, { consent, fetchFn = fetch } = {}) {
  const u = new URL(peerUrl);
  const name = u.pathname.split('/').filter(Boolean).pop();
  const base = peerUrl.slice(0, peerUrl.length - name.length);
  if (!consent) return { status: 'needs_consent', origin: u.origin, purpose: `Fetch agent-manifest.json and network "${name}" from ${u.origin}; it will run in your browser on your chosen router.` };
  const manifest = await (await fetchFn(new URL('agent-manifest.json', base))).json();
  const entry = (manifest.networks || []).find(n => n.name === name);
  if (!entry) return { status: 'error', error: `peer manifest has no network named "${name}" (exact match required)` };
  const net = await (await fetchFn(new URL(entry.hocon, base))).json();
  const errors = validateNetwork(net);
  return errors.length ? { status: 'error', errors } : { status: 'ok', network: net, front_man: entry.front_man };
}
