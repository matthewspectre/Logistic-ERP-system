import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  createWarehouse,
  deactivateWarehouse,
  fetchWarehouses,
  updateWarehouse,
} from './warehouse-service'
import type { Warehouse, WarehouseInput } from './warehouse-service'

const emptyForm: WarehouseInput = { code: '', name: '', location: '', is_active: 1 }

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value || '-'
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba lagi.'
}

function WarehousesPage() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null)
  const [form, setForm] = useState<WarehouseInput>(emptyForm)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    fetchWarehouses()
      .then((result) => { if (active) setWarehouses(result) })
      .catch((error: unknown) => { if (active) setErrorMessage(getErrorMessage(error)) })
      .finally(() => { if (active) setIsLoading(false) })

    return () => { active = false }
  }, [])

  async function loadWarehouses() {
    setIsLoading(true)
    setErrorMessage('')
    try {
      setWarehouses(await fetchWarehouses())
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }

  const normalizedSearch = search.trim().toLocaleLowerCase()
  const filteredWarehouses = warehouses.filter((warehouse) =>
    [warehouse.code, warehouse.name, warehouse.location]
      .some((value) => value.toLocaleLowerCase().includes(normalizedSearch)),
  )
  const locationsCount = new Set(warehouses.map((warehouse) => warehouse.location)).size

  function openCreateForm() {
    setEditingWarehouse(null)
    setForm(emptyForm)
    setErrorMessage('')
    setIsModalOpen(true)
  }

  function openEditForm(warehouse: Warehouse) {
    setEditingWarehouse(warehouse)
    setForm({
      code: warehouse.code,
      name: warehouse.name,
      location: warehouse.location,
      is_active: warehouse.is_active,
    })
    setErrorMessage('')
    setIsModalOpen(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSaving(true)
    setErrorMessage('')

    try {
      if (editingWarehouse) {
        await updateWarehouse(editingWarehouse.id, {
          code: form.code,
          name: form.name,
          location: form.location,
        })
        setNotice('Data gudang berhasil diperbarui.')
      } else {
        await createWarehouse(form)
        setNotice('Gudang berhasil ditambahkan.')
      }
      setIsModalOpen(false)
      await loadWarehouses()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDeactivate(warehouse: Warehouse) {
    if (!window.confirm(`Nonaktifkan gudang ${warehouse.name}?`)) return

    setNotice('')
    setErrorMessage('')
    try {
      await deactivateWarehouse(warehouse.id)
      setNotice(`Gudang ${warehouse.name} berhasil dinonaktifkan.`)
      await loadWarehouses()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    }
  }

  return (
    <section className="warehouses-page" aria-labelledby="warehouses-title">
      <div className="suppliers-toolbar">
        <div>
          <p className="suppliers-eyebrow">DATA MASTER</p>
          <h2 id="warehouses-title">Gudang</h2>
          <p className="suppliers-description">Kelola lokasi penyimpanan dan informasi gudang.</p>
        </div>
        <button className="supplier-primary-button" onClick={openCreateForm} type="button">
          <span aria-hidden="true">+</span> Tambah gudang
        </button>
      </div>

      {notice && <p className="supplier-notice" role="status">{notice}</p>}
      {errorMessage && !isModalOpen && <p className="supplier-error-banner" role="alert">{errorMessage}</p>}

      <div className="supplier-summary warehouse-summary" aria-label="Ringkasan gudang">
        <div><span>Gudang aktif</span><strong>{warehouses.length}</strong></div>
        <div><span>Lokasi terdaftar</span><strong>{locationsCount}</strong></div>
        <div><span>Ditampilkan</span><strong>{filteredWarehouses.length}</strong></div>
      </div>

      <div className="supplier-directory">
        <div className="supplier-directory-header">
          <div>
            <h3>Daftar gudang</h3>
            <span>{filteredWarehouses.length} dari {warehouses.length} data aktif</span>
          </div>
          <label className="supplier-search">
            <span aria-hidden="true">⌕</span>
            <span className="visually-hidden">Cari gudang</span>
            <input
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari kode, nama, atau lokasi"
              type="search"
              value={search}
            />
          </label>
        </div>

        <div className="supplier-table-wrap">
          <table className="supplier-table warehouse-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama gudang</th>
                <th>Lokasi</th>
                <th>Status</th>
                <th>Terdaftar</th>
                <th><span className="visually-hidden">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td className="supplier-table-message" colSpan={6}>Memuat data gudang...</td></tr>
              ) : filteredWarehouses.length ? filteredWarehouses.map((warehouse) => (
                <tr key={warehouse.id}>
                  <td><strong className="warehouse-code">{warehouse.code}</strong></td>
                  <td><strong className="supplier-company">{warehouse.name}</strong></td>
                  <td>{warehouse.location}</td>
                  <td><span className="supplier-status"><i /> Aktif</span></td>
                  <td>{formatDate(warehouse.created_at)}</td>
                  <td>
                    <div className="supplier-row-actions">
                      <button onClick={() => openEditForm(warehouse)} type="button">Edit</button>
                      <button onClick={() => void handleDeactivate(warehouse)} type="button">Nonaktifkan</button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td className="supplier-table-message" colSpan={6}>
                    {search ? 'Tidak ada gudang yang cocok dengan pencarian.' : 'Belum ada gudang aktif.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="supplier-modal-backdrop" role="presentation">
          <section aria-labelledby="warehouse-form-title" aria-modal="true" className="supplier-modal" role="dialog">
            <header className="supplier-modal-header">
              <div>
                <p className="suppliers-eyebrow">DATA MASTER / GUDANG</p>
                <h3 id="warehouse-form-title">{editingWarehouse ? 'Edit gudang' : 'Tambah gudang'}</h3>
              </div>
              <button aria-label="Tutup form" className="supplier-modal-close" onClick={() => setIsModalOpen(false)} type="button">×</button>
            </header>

            <form className="supplier-form" onSubmit={handleSubmit}>
              <label>
                Kode gudang <span>*</span>
                <input
                  autoFocus
                  onChange={(event) => setForm({ ...form, code: event.target.value })}
                  required
                  value={form.code}
                />
              </label>
              <label>
                Nama gudang <span>*</span>
                <input
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  required
                  value={form.name}
                />
              </label>
              <label className="supplier-form-wide">
                Lokasi <span>*</span>
                <input
                  onChange={(event) => setForm({ ...form, location: event.target.value })}
                  required
                  value={form.location}
                  placeholder="Contoh: Jakarta Selatan"
                />
              </label>

              {errorMessage && <p className="form-error supplier-form-wide" role="alert">{errorMessage}</p>}

              <footer className="supplier-form-actions supplier-form-wide">
                <button className="supplier-secondary-button" onClick={() => setIsModalOpen(false)} type="button">Batal</button>
                <button className="supplier-primary-button" disabled={isSaving} type="submit">
                  {isSaving ? 'Menyimpan...' : editingWarehouse ? 'Simpan perubahan' : 'Simpan gudang'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}

export default WarehousesPage
