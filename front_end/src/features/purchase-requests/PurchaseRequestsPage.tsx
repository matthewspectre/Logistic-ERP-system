import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { AuthSession } from '../auth/types'
import {
  approvePurchaseRequest,
  createPurchaseRequest,
  fetchProducts,
  fetchPurchaseRequests,
  fetchWarehouses,
  rejectPurchaseRequest,
  submitPurchaseRequest,
  updatePurchaseRequest,
} from './purchase-request-service'
import type {
  ProductOption,
  PurchaseRequest,
  PurchaseRequestItemInput,
  WarehouseOption,
} from './purchase-request-service'

interface PurchaseRequestsPageProps {
  user: AuthSession['user']
}

interface RequestDraft {
  warehouse_id: number
  items: PurchaseRequestItemInput[]
}

const statusOptions = ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED']
const statusLabel: Record<string, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Menunggu persetujuan',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
}
const statusClass: Record<string, string> = {
  DRAFT: 'status-neutral',
  SUBMITTED: 'status-review',
  APPROVED: 'status-active',
  REJECTED: 'status-danger',
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value || '-'
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba lagi.'
}

function createRequestNumber() {
  const now = new Date()
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
  return `PR-${datePart}-${Date.now().toString().slice(-6)}`
}

function PurchaseRequestsPage({ user }: PurchaseRequestsPageProps) {
  const [requests, setRequests] = useState<PurchaseRequest[]>([])
  const [products, setProducts] = useState<ProductOption[]>([])
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isOptionsLoading, setIsOptionsLoading] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingRequest, setEditingRequest] = useState<PurchaseRequest | null>(null)
  const [draft, setDraft] = useState<RequestDraft>({ warehouse_id: 0, items: [{ product_id: 0, quantity: 1 }] })
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [expandedRequestID, setExpandedRequestID] = useState<number | null>(null)
  const [busyRequestID, setBusyRequestID] = useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    fetchPurchaseRequests()
      .then((result) => { if (active) setRequests(result) })
      .catch((error: unknown) => { if (active) setErrorMessage(getErrorMessage(error)) })
      .finally(() => { if (active) setIsLoading(false) })

    return () => { active = false }
  }, [])

  const filteredRequests = requests.filter((request) => {
    const matchesStatus = !statusFilter || request.status === statusFilter
    const query = search.trim().toLocaleLowerCase()
    const matchesSearch = [request.request_number, request.requester_name, request.warehouse_name]
      .some((value) => value.toLocaleLowerCase().includes(query))
    return matchesStatus && matchesSearch
  })
  const draftCount = requests.filter((request) => request.status === 'DRAFT').length
  const submittedCount = requests.filter((request) => request.status === 'SUBMITTED').length
  const approvedCount = requests.filter((request) => request.status === 'APPROVED').length

  async function openCreateForm() {
    setEditingRequest(null)
    setDraft({ warehouse_id: 0, items: [{ product_id: 0, quantity: 1 }] })
    setErrorMessage('')
    setNotice('')
    setIsModalOpen(true)
    setIsOptionsLoading(true)
    try {
      const [productOptions, warehouseOptions] = await Promise.all([fetchProducts(), fetchWarehouses()])
      setProducts(productOptions)
      setWarehouses(warehouseOptions)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsOptionsLoading(false)
    }
  }

  async function openEditForm(request: PurchaseRequest) {
    setEditingRequest(request)
    setDraft({
      warehouse_id: request.warehouse_id,
      items: request.items.map((item) => ({ product_id: item.product_id, quantity: item.quantity })),
    })
    setErrorMessage('')
    setNotice('')
    setIsModalOpen(true)
    setIsOptionsLoading(true)
    try {
      const [productOptions, warehouseOptions] = await Promise.all([fetchProducts(), fetchWarehouses()])
      setProducts(productOptions)
      setWarehouses(warehouseOptions)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsOptionsLoading(false)
    }
  }

  function updateDraftItem(index: number, patch: Partial<PurchaseRequestItemInput>) {
    setDraft((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item),
    }))
  }

  function addDraftItem() {
    setDraft((current) => ({ ...current, items: [...current.items, { product_id: 0, quantity: 1 }] }))
  }

  function removeDraftItem(index: number) {
    setDraft((current) => ({ ...current, items: current.items.filter((_, itemIndex) => itemIndex !== index) }))
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSaving(true)
    setErrorMessage('')
    try {
      if (editingRequest) {
        const updated = await updatePurchaseRequest(editingRequest.id, draft)
        setRequests((current) => current.map((request) => request.id === updated.id ? updated : request))
        setNotice(`${updated.request_number} berhasil diperbarui.`)
      } else {
        const created = await createPurchaseRequest({ request_number: createRequestNumber(), ...draft })
        setRequests((current) => [created, ...current])
        setNotice(`${created.request_number} berhasil disimpan sebagai draft.`)
      }
      setIsModalOpen(false)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  async function runRequestAction(request: PurchaseRequest, action: 'submit' | 'approve' | 'reject') {
    setBusyRequestID(request.id)
    setErrorMessage('')
    setNotice('')
    try {
      const updated = action === 'submit'
        ? await submitPurchaseRequest(request.id)
        : action === 'approve'
          ? await approvePurchaseRequest(request.id)
          : await rejectPurchaseRequest(request.id)
      setRequests((current) => current.map((item) => item.id === updated.id ? updated : item))
      const message = action === 'submit' ? 'dikirim untuk persetujuan' : action === 'approve' ? 'disetujui' : 'ditolak'
      setNotice(`${updated.request_number} berhasil ${message}.`)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setBusyRequestID(null)
    }
  }

  function confirmRequestAction(request: PurchaseRequest, action: 'submit' | 'approve' | 'reject') {
    const actionText = action === 'submit' ? 'mengirim' : action === 'approve' ? 'menyetujui' : 'menolak'
    if (!window.confirm(`Apakah Anda yakin ingin ${actionText} ${request.request_number}?`)) return
    void runRequestAction(request, action)
  }

  const isUser = user.role === 'USER'
  const isApprover = user.role === 'APPROVER'

  return (
    <section className="purchase-requests-page" aria-labelledby="purchase-requests-title">
      <div className="suppliers-toolbar">
        <div>
          <p className="suppliers-eyebrow">PENGADAAN</p>
          <h2 id="purchase-requests-title">Purchase requests</h2>
          <p className="suppliers-description">Buat permintaan barang dan pantau proses persetujuannya.</p>
        </div>
        {isUser && (
          <button className="supplier-primary-button" onClick={() => void openCreateForm()} type="button">
            <span aria-hidden="true">+</span> Buat request
          </button>
        )}
      </div>

      {notice && <p className="supplier-notice" role="status">{notice}</p>}
      {errorMessage && !isModalOpen && <p className="supplier-error-banner" role="alert">{errorMessage}</p>}

      <div className="supplier-summary pr-summary" aria-label="Ringkasan purchase request">
        <div><span>Total request</span><strong>{requests.length}</strong></div>
        <div><span>Draft</span><strong>{draftCount}</strong></div>
        <div><span>Menunggu persetujuan</span><strong>{submittedCount}</strong></div>
        <div><span>Disetujui</span><strong>{approvedCount}</strong></div>
      </div>

      <div className="supplier-directory">
        <div className="supplier-directory-header pr-directory-header">
          <div>
            <h3>Daftar permintaan</h3>
            <span>{filteredRequests.length} dari {requests.length} request</span>
          </div>
          <div className="pr-filters">
            <label className="supplier-search">
              <span aria-hidden="true">⌕</span>
              <span className="visually-hidden">Cari purchase request</span>
              <input
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari nomor, requester, gudang"
                type="search"
                value={search}
              />
            </label>
            <label className="pr-status-filter">
              <span className="visually-hidden">Filter status</span>
              <select onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
                <option value="">Semua status</option>
                {statusOptions.map((status) => <option key={status} value={status}>{statusLabel[status]}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="supplier-table-wrap">
          <table className="supplier-table purchase-request-table">
            <thead>
              <tr>
                <th>Nomor request</th>
                <th>Requester</th>
                <th>Gudang</th>
                <th>Item</th>
                <th>Status</th>
                <th>Dibuat</th>
                <th><span className="visually-hidden">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td className="supplier-table-message" colSpan={7}>Memuat purchase request...</td></tr>
              ) : filteredRequests.length ? filteredRequests.map((request) => (
                <tr key={request.id}>
                  <td><strong className="supplier-company">{request.request_number}</strong></td>
                  <td>{request.requester_name || '-'}</td>
                  <td>{request.warehouse_name || '-'}</td>
                  <td>{request.items.length} produk</td>
                  <td><span className={`status-badge ${statusClass[request.status] ?? 'status-neutral'}`}>{statusLabel[request.status] ?? request.status}</span></td>
                  <td>{formatDate(request.created_at)}</td>
                  <td>
                    <div className="pr-actions">
                      <button
                        aria-expanded={expandedRequestID === request.id}
                        onClick={() => setExpandedRequestID((current) => current === request.id ? null : request.id)}
                        type="button"
                      >
                        {expandedRequestID === request.id ? 'Tutup' : 'Detail'}
                      </button>
                      {isUser && request.status === 'DRAFT' && (
                        <>
                          <button onClick={() => void openEditForm(request)} type="button">Edit</button>
                          <button disabled={busyRequestID === request.id} onClick={() => confirmRequestAction(request, 'submit')} type="button">Kirim</button>
                        </>
                      )}
                      {isApprover && request.status === 'SUBMITTED' && (
                        <>
                          <button disabled={busyRequestID === request.id} onClick={() => confirmRequestAction(request, 'approve')} type="button">Setujui</button>
                          <button className="pr-reject-action" disabled={busyRequestID === request.id} onClick={() => confirmRequestAction(request, 'reject')} type="button">Tolak</button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td className="supplier-table-message" colSpan={7}>
                    {search || statusFilter ? 'Tidak ada request yang cocok dengan filter.' : 'Belum ada purchase request.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {expandedRequestID !== null && (() => {
          const request = requests.find((item) => item.id === expandedRequestID)
          if (!request) return null
          return (
            <div className="pr-detail-panel">
              <div className="pr-detail-heading">
                <strong>{request.request_number}</strong>
                <span>{request.warehouse_name} · {formatDate(request.created_at)}</span>
              </div>
              {request.items.map((item) => (
                <div className="pr-item-row" key={item.id}>
                  <strong>{item.product_name}</strong>
                  <span>{item.quantity} {item.unit}</span>
                </div>
              ))}
            </div>
          )
        })()}
      </div>

      {isModalOpen && (
        <div className="supplier-modal-backdrop" role="presentation">
          <section aria-labelledby="pr-form-title" aria-modal="true" className="supplier-modal pr-modal" role="dialog">
            <header className="supplier-modal-header">
              <div>
                <p className="suppliers-eyebrow">PENGADAAN / PURCHASE REQUEST</p>
                <h3 id="pr-form-title">{editingRequest ? 'Edit draft request' : 'Buat purchase request'}</h3>
              </div>
              <button aria-label="Tutup form" className="supplier-modal-close" onClick={() => setIsModalOpen(false)} type="button">×</button>
            </header>

            <form className="supplier-form" onSubmit={handleSave}>
              {isOptionsLoading ? (
                <p className="supplier-form-wide">Memuat produk dan gudang...</p>
              ) : (
                <>
                  <label className="supplier-form-wide">
                    Gudang tujuan <span>*</span>
                    <select
                      onChange={(event) => setDraft({ ...draft, warehouse_id: Number(event.target.value) })}
                      required
                      value={draft.warehouse_id || ''}
                    >
                      <option value="" disabled>Pilih gudang</option>
                      {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
                    </select>
                  </label>

                  <div className="pr-items-editor supplier-form-wide">
                    <div className="pr-items-editor-heading">
                      <strong>Barang yang diminta</strong>
                      <button className="pr-add-item" onClick={addDraftItem} type="button">+ Tambah barang</button>
                    </div>
                    {draft.items.map((item, index) => {
                      const selectedElsewhere = new Set(draft.items.filter((_, itemIndex) => itemIndex !== index).map((draftItem) => draftItem.product_id))
                      return (
                        <div className="pr-edit-item-row" key={index}>
                          <label>
                            Produk <span>*</span>
                            <select
                              onChange={(event) => updateDraftItem(index, { product_id: Number(event.target.value) })}
                              required
                              value={item.product_id || ''}
                            >
                              <option value="" disabled>Pilih produk</option>
                              {products.filter((product) => !selectedElsewhere.has(product.id)).map((product) => (
                                <option key={product.id} value={product.id}>{product.name} · {product.unit}</option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Kuantitas <span>*</span>
                            <input
                              min={1}
                              onChange={(event) => updateDraftItem(index, { quantity: Number(event.target.value) })}
                              required
                              type="number"
                              value={item.quantity}
                            />
                          </label>
                          <button
                            aria-label="Hapus barang dari request"
                            className="pr-remove-item"
                            disabled={draft.items.length === 1}
                            onClick={() => removeDraftItem(index)}
                            type="button"
                          >
                            ×
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </>
              )}

              {errorMessage && <p className="form-error supplier-form-wide" role="alert">{errorMessage}</p>}

              <footer className="supplier-form-actions supplier-form-wide">
                <button className="supplier-secondary-button" onClick={() => setIsModalOpen(false)} type="button">Batal</button>
                <button className="supplier-primary-button" disabled={isSaving || isOptionsLoading} type="submit">
                  {isSaving ? 'Menyimpan...' : editingRequest ? 'Simpan perubahan' : 'Simpan sebagai draft'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}

export default PurchaseRequestsPage
