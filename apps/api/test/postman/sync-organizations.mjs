import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { campaigns } from './campaigns.mjs';

const collectionId = 'e701c736-277c-4857-b664-f4e6f13a6ebe';
const endpoint = 'https://api.getpostman.com/collections/' + collectionId;
const campaignSync = process.argv.includes('--campaigns');
const owner =
  'Managed from apps/api/test/postman/' +
  (campaignSync ? 'campaigns.mjs.' : 'organizations.postman_collection.json.');
const key = process.env.POSTMAN_API_KEY;
if (!key)
  throw new Error('Set POSTMAN_API_KEY to synchronize Midas Auth - Tests.');
const source = campaignSync
  ? campaigns
  : JSON.parse(
      await readFile(
        new URL('./organizations.postman_collection.json', import.meta.url),
        'utf8',
      ),
    );
async function api(method, path, data, retries = 2) {
  const response = await fetch(endpoint + path, {
    method,
    headers: { 'X-Api-Key': key, 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  if (response.status === 429 && retries > 0) {
    const seconds = Number(response.headers.get('retry-after') || 60);
    await delay(1000 * (Number.isFinite(seconds) ? Math.max(1, seconds) : 60));
    return api(method, path, data, retries - 1);
  }
  if (!response.ok)
    throw new Error(
      `Postman ${method} ${path} returned HTTP ${response.status}.`,
    );
  if (response.status !== 204) return response.json();
}

async function readFolder(folder) {
  const { collection } = await api('GET', '');
  if (collection.info.name !== 'Midas Auth - Tests')
    throw new Error('Unexpected target collection.');
  const matches = collection.item.filter((item) => item.name === folder.name);
  if (
    matches.length > 1 ||
    (matches.length && !matches[0].description?.startsWith(owner))
  ) {
    throw new Error(
      'The managed folder name conflicts with another Postman item.',
    );
  }
  return matches[0];
}

// The item endpoints use different field names from a v2.1 collection export.
function payload({ name, request, event = [] }) {
  const auth = { type: request.auth?.type };
  if (auth.type === 'bearer') {
    auth.bearer = request.auth.bearer.map(({ key, value, type }) => ({
      key,
      value,
      type,
    }));
  }
  return {
    name,
    description: owner,
    method: request.method,
    url: request.url.raw,
    headerData: (request.header ?? []).map(({ key, value }) => ({
      key,
      value,
    })),
    dataMode: request.body?.mode ?? null,
    rawModeData: request.body?.raw ?? null,
    auth,
    events: event
      .filter(({ script }) => script.exec?.length)
      .map(({ listen, script }) => ({
        listen,
        script: { type: script.type, exec: script.exec },
      })),
  };
}

for (const folder of source.item) {
  const description = owner + '\n\n' + folder.description;
  const current = await readFolder(folder);
  const folderId =
    current?.id ??
    (await api('POST', '/folders', { name: folder.name, description }))
      .model_id;
  const existing = current?.item ?? [];
  if (existing.some((item) => item.request?.description !== owner)) {
    throw new Error(
      'The managed Postman folder contains a manually added item.',
    );
  }
  const byName = new Map(existing.map((item) => [item.name, item]));
  const wanted = new Set(folder.item.map((item) => item.name));
  if (byName.size !== existing.length || wanted.size !== folder.item.length)
    throw new Error('Duplicate request name.');
  const order = [];
  for (const item of folder.item) {
    const previous = byName.get(item.name);
    const desired = payload(item);
    if (previous) {
      order.push(previous.id);
      if (!isDeepStrictEqual(payload(previous), desired)) {
        // Postman merges event types on PUT. Clear a removed script explicitly.
        for (const { listen } of previous.event ?? []) {
          if (!desired.events.some((event) => event.listen === listen)) {
            desired.events.push({
              listen,
              script: { type: 'text/javascript', exec: [] },
            });
          }
        }
        await api('PUT', '/requests/' + previous.id, desired);
      }
    } else {
      const created = await api(
        'POST',
        '/requests?folder=' + folderId,
        desired,
      );
      order.push(created.model_id);
    }
  }
  for (const item of existing) {
    if (!wanted.has(item.name)) await api('DELETE', '/requests/' + item.id);
  }
  if (
    current?.description !== description ||
    !isDeepStrictEqual(
      existing.map((item) => item.id),
      order,
    )
  ) {
    await api('PUT', '/folders/' + folderId, { description, order });
  }
  const saved = await readFolder(folder);
  if (!isDeepStrictEqual(saved.item.map(payload), folder.item.map(payload))) {
    throw new Error(
      'The saved Postman requests, scripts or run order differ from the repository.',
    );
  }
  console.log(
    'Verified ' + saved.item.length + ' requests in ' + folder.name + '.',
  );
}
