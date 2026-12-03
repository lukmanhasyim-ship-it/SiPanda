import { callGAS } from './gas'

export async function fetchAllMapel(kelas = '') {
  const res = await callGAS({ action: 'getAllMapel', kelas })
  return res.data
}

export async function fetchAllMapelEntries() {
  const res = await callGAS({ action: 'getAllMapelEntries' })
  return res.data || []
}

export async function addMapel(mapel, kelas = '') {
  const res = await callGAS({ action: 'addMapel', mapel, kelas })
  return res.data
}

export async function deleteMapel(mapel, kelas) {
  const payload = { action: 'deleteMapel', mapel }
  if (kelas !== undefined && kelas !== null) payload.kelas = kelas
  const res = await callGAS(payload)
  return res.data
}

export async function importMapel(rows) {
  const res = await callGAS({ action: 'importMapel', rows })
  return res.data
}
