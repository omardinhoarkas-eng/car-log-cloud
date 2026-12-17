import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Car, Plus, Trash2, Edit2, ChevronLeft, ChevronRight } from 'lucide-react'
import { useData } from '../context/data'
import { useToast } from '../components/ui'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '../components/ui'
import { formatCurrency, todayISO } from '../lib/format'
import type { Vehicle } from '../lib/types'
import { BRAND_NAMES, OTHER_BRAND, findBrand, isKnownBrand, modelsForBrand } from '../lib/carCatalog'
import { useI18n } from '../context/i18n'

const DEFAULT_BRAND_LOGO_SIZE = 28
const INITIALS_LEN = 2
const INITIALS_FONT_RATIO = 0.42

/** Empty / invalid input → null so the depreciation metrics stay "unavailable" rather than zeroed. */
function parseOptionalNumber(input: string): number | null {
  const n = parseFloat(input)
  return isNaN(n) ? null : n
}

/** Colored badge with brand initials, doubling as the brand "logo". */
export function BrandLogo({ make, size = DEFAULT_BRAND_LOGO_SIZE }: { make: string; size?: number }) {
  const brand = findBrand(make)
  const cleaned = make.trim()
  // Collapses whitespace runs to one space: matches "bmw  x3", rejects "bmw" — https://regex101.com/r/kKx000
  const collapsed = cleaned ? cleaned.replace(/\s+/g, ' ') : ''
  const initials = brand?.logo ?? (collapsed ? collapsed.slice(0, INITIALS_LEN).toUpperCase() : '?')
  const color = brand?.color ?? '#71717a'
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-md font-bold text-white shadow-sm ring-1 ring-black/10 dark:ring-white/10"
      style={{ width: size, height: size, backgroundColor: color, fontSize: size * INITIALS_FONT_RATIO }}
    >
      {initials}
    </span>
  )
}

export function VehiclesPage({ onGoToDashboard }: { onGoToDashboard: () => void }) {
  const { t } = useI18n()
  const {
    vehicles,
    activeVehicle,
    setActiveVehicleId,
    addVehicle,
    updateVehicle,
    deleteVehicle,
    loading,
  } = useData()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [modalOpen, setModalOpen] = useState(false)
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Form state
  const [name, setName] = useState('')
  const [plate, setPlate] = useState('')
  const [make, setMake] = useState('')
  const [customMake, setCustomMake] = useState('')
  const [model, setModel] = useState('')
  const [customModel, setCustomModel] = useState('')
  const [year, setYear] = useState('')
  const [color, setColor] = useState('')
  const [purchasePrice, setPurchasePrice] = useState('')
  const [purchaseDate, setPurchaseDate] = useState('')
  const [currentOdometer, setCurrentOdometer] = useState('')
  const [resaleValue, setResaleValue] = useState('')
  const [lifetimeKm, setLifetimeKm] = useState('')
  const [notes, setNotes] = useState('')

  const sortedVehicles = useMemo(() => {
    return [...vehicles].sort((a, b) => {
      const createdA = a.created_at ?? '';
      const createdB = b.created_at ?? '';
      return createdB.localeCompare(createdA);
    })
  }, [vehicles])

  const openAdd = () => {
    setEditingVehicle(null)
    setName('')
    setPlate('')
    setMake('')
    setCustomMake('')
    setModel('')
    setCustomModel('')
    setYear('')
    setColor('')
    setPurchasePrice('')
    setPurchaseDate('')
    setCurrentOdometer('0')
    setResaleValue('')
    setLifetimeKm('')
    setNotes('')
    setModalOpen(true)
  }

  // "?add=1" (linked from "Add vehicle" on the dashboard and other pages)
  // opens the Add Vehicle modal right on arrival.
  useEffect(() => {
    if (searchParams.get('add') === '1') {
      openAdd()
      setSearchParams({}, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  const openEdit = (v: Vehicle) => {
    setEditingVehicle(v)
    setName(v.name)
    setPlate(v.plate)
    // Preselect the known brand if it exists, otherwise fall back to custom text
    setMake(isKnownBrand(v.make) ? v.make : OTHER_BRAND)
    setCustomMake(isKnownBrand(v.make) ? '' : v.make)
    const brandModels = modelsForBrand(v.make)
    setModel(brandModels.includes(v.model) ? v.model : OTHER_BRAND)
    setCustomModel(brandModels.includes(v.model) ? '' : v.model)
    setYear(v.year ? String(v.year) : '')
    setColor(v.color)
    setPurchasePrice(String(v.purchase_price))
    setPurchaseDate(v.purchase_date || '')
    setCurrentOdometer(String(v.current_odometer))
    setResaleValue(v.expected_resale_value != null ? String(v.expected_resale_value) : '')
    setLifetimeKm(v.expected_lifetime_km != null ? String(v.expected_lifetime_km) : '')
    setNotes(v.notes)
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)

    const finalMake = make === OTHER_BRAND ? customMake.trim() : make
    const finalModel = model === OTHER_BRAND ? customModel.trim() : model

    const payload = {
      name: name.trim(),
      plate: plate.trim().toUpperCase(),
      make: finalMake,
      model: finalModel,
      year: year ? parseInt(year, 10) : null,
      color: color.trim(),
      purchase_price: parseFloat(purchasePrice) || 0,
      purchase_date: purchaseDate || null,
      current_odometer: parseFloat(currentOdometer) || 0,
      initial_odometer: parseFloat(currentOdometer) || 0,
      expected_resale_value: parseOptionalNumber(resaleValue),
      expected_lifetime_km: parseOptionalNumber(lifetimeKm),
      updated_at: new Date().toISOString(),
      notes: notes.trim(),
    }

    let res
    if (editingVehicle) {
      res = await updateVehicle(editingVehicle.id, payload)
    } else {
      res = await addVehicle(payload)
    }

    setBusy(false)
    if (res.ok) {
      toast(editingVehicle ? t('Vehicle updated') : t('Vehicle added'))
      setModalOpen(false)
      // If this is the first vehicle, select it
      if (!activeVehicle && !editingVehicle) {
        const all = vehicles
        if (all.length > 0) {
          setActiveVehicleId(all[all.length - 1].id)
        }
      }
    } else {
      toast(res.error, 'error')
    }
  }

  const handleDelete = async () => {
    if (!deletingId) return
    setBusy(true)
    const res = await deleteVehicle(deletingId)
    setBusy(false)
    if (res.ok) {
      toast(t('Vehicle deleted'))
      setDeletingId(null)
    } else {
      toast(res.error, 'error')
    }
  }

  const handleSetActive = async (id: string) => {
    await setActiveVehicleId(id)
    onGoToDashboard()
  }

  return (
    <>
      <PageHeader
        title={t('Vehicles')}
        subtitle={t('Manage your fleet')}
        actions={
          <Button onClick={openAdd}>
            <Plus className="size-4" /> {t('Add Vehicle')}
          </Button>
        }
      />

      {loading ? (
        <Card className="mt-4">
          <div className="py-6 text-center text-sm text-faint">{t('Loading vehicles…')}</div>
        </Card>
      ) : (
        <>
          {vehicles.length === 0 ? (
        <EmptyState
          className="mt-4"
          icon={Car}
          title={t('No vehicles yet')}
          description={t('Add your first vehicle to start tracking fuel, maintenance, expenses and income.')}
          action={
            <Button onClick={openAdd}>
              <Plus className="size-4" /> {t('Add your first vehicle')}
            </Button>
          }
        />
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sortedVehicles.map((v) => (
            <Card
              key={v.id}
              className={`relative flex flex-col ${
                activeVehicle?.id === v.id ? 'ring-2 ring-accent' : ''
              }`}
            >
              {activeVehicle?.id === v.id && (
                <Badge
                  tone="accent"
                  className="absolute -top-2 -right-2 z-10 text-xs"
                >
                  {t('Active')}
                </Badge>
              )}
              <CardHeader
                title={
                  <span className="flex items-center gap-2.5">
                    <BrandLogo make={v.make} size={34} />
                    <span className="flex flex-col leading-tight">
                      <span>{v.name}</span>
                    </span>
                  </span>
                }
                subtitle={v.plate}
                right={
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleSetActive(v.id)}
                      disabled={activeVehicle?.id === v.id}
                      title={activeVehicle?.id === v.id ? t('Already active') : t('Set as active vehicle')}
                    >
                      <Car className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEdit(v)}
                      title={t('Edit vehicle')}
                    >
                      <Edit2 className="size-3.5 text-faint" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletingId(v.id)}
                      title={t('Delete vehicle')}
                    >
                      <Trash2 className="size-3.5 text-neg" />
                    </Button>
                  </div>
                }
              />
              <div className="flex-1 space-y-2 text-sm px-4 pb-4">
                <div className="flex items-center gap-2 text-muted">
                  <span className="font-medium text-ink w-24">{t('Make')}</span>
                  <span>{v.make}</span>
                </div>
                <div className="flex items-center gap-2 text-muted">
                  <span className="font-medium text-ink w-24">{t('Model')}</span>
                  <span>{v.model}</span>
                </div>
                {v.year && (
                  <div className="flex items-center gap-2 text-muted">
                    <span className="font-medium text-ink w-24">{t('Year')}</span>
                    <span>{v.year}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-muted">
                  <span className="font-medium text-ink w-24">{t('Color')}</span>
                  <span>{v.color}</span>
                </div>
                <div className="flex items-center gap-2 text-muted">
                  <span className="font-medium text-ink w-24">{t('Odometer')}</span>
                  <span className="font-medium tabular-nums">{v.current_odometer.toLocaleString()} km</span>
                </div>
                {v.purchase_price > 0 && (
                  <div className="flex items-center gap-2 text-muted">
                    <span className="font-medium text-ink w-24">{t('Purchase')}</span>
                    <span>{formatCurrency(v.purchase_price, 'EGP')}</span>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
        </>
      )}

      {/* Modal Add/Edit */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingVehicle ? t('Edit Vehicle') : t('Add Vehicle')}
        wide
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Name *')}>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('e.g. Daily Driver')}
              />
            </Field>
            <Field label={t('Plate *')}>
              <Input
                required
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                placeholder={t('ABC-1234')}
                style={{ textTransform: 'uppercase' }}
              />
            </Field>
          </div>

          <div className="flex items-center gap-3">
            <BrandLogo make={make === OTHER_BRAND ? customMake : make} size={40} />
            <div className="flex-1 space-y-1">
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('Make *')}>
                  <Select
                    required
                    value={make}
                    onChange={(e) => {
                      setMake(e.target.value)
                      setModel('')
                      setCustomModel('')
                      if (e.target.value === OTHER_BRAND) setCustomMake('')
                    }}
                  >
                    <option value="" disabled>
                      {t('Select brand')}
                    </option>
                    {BRAND_NAMES.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                    <option value={OTHER_BRAND}>{t('Other / not listed')}</option>
                  </Select>
                </Field>
                {make !== OTHER_BRAND ? (
                  <Field label={t('Model *')}>
                    <Select
                      required
                      disabled={make === ''}
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                    >
                      <option value="" disabled>
                        {t('Select model')}
                      </option>
                      {modelsForBrand(make).map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                      <option value={OTHER_BRAND}>{t('Other / not listed')}</option>
                    </Select>
                  </Field>
                ) : (
                  <div className="grid grid-cols-1 gap-3">
                    <Field label={t('Make (free text) *')}>
                      <Input
                        required
                        value={customMake}
                        onChange={(e) => setCustomMake(e.target.value)}
                        placeholder={t('Brand name, e.g. BMW')}
                      />
                    </Field>
                  </div>
                )}
              </div>
              {make === OTHER_BRAND ? (
                <div className="grid grid-cols-1 gap-3">
                  <Field label="Model (free text) *">
                    <Input
                      required
                      value={customModel}
                      onChange={(e) => setCustomModel(e.target.value)}
                      placeholder={t('Model name, e.g. 3 Series')}
                    />
                  </Field>
                </div>
              ) : (
                model === OTHER_BRAND && (
                  <div className="grid grid-cols-1 gap-3">
                    <Field label={t('Model (free text) *')}>
                      <Input
                        required
                        value={customModel}
                        onChange={(e) => setCustomModel(e.target.value)}
                        placeholder={t('Model name, e.g. Corolla GR')}
                      />
                    </Field>
                  </div>
                )
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Field label={t('Year')}>
              <Input
                type="number"
                min={1900}
                max={new Date().getFullYear() + 1}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="2020"
              />
            </Field>
            <Field label={t('Color')}>
              <Input
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder={t('White')}
              />
            </Field>
            <Field label={t('Purchase Price (EGP)')}>
              <Input
                type="number"
                min={0}
                step="any"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                placeholder="250000"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Expected Resale Value (EGP)')}>
              <Input
                type="number"
                min={0}
                step="any"
                value={resaleValue}
                onChange={(e) => setResaleValue(e.target.value)}
                placeholder={t('e.g. 100000')}
              />
            </Field>
            <Field label={t('Expected Lifetime (km)')}>
              <Input
                type="number"
                min={0}
                step="any"
                value={lifetimeKm}
                onChange={(e) => setLifetimeKm(e.target.value)}
                placeholder={t('e.g. 300000')}
              />
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Field label={t('Purchase Date')}>
              <Input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </Field>
            <Field label={t('Current Odometer (km) *')}>
              <Input
                type="number"
                required
                min={0}
                step="any"
                value={currentOdometer}
                onChange={(e) => setCurrentOdometer(e.target.value)}
                placeholder="145000"
              />
            </Field>
            <Field label={t('Notes (Optional)')}>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('Any extra details...')}
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={busy}
            >
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={busy}>
              {editingVehicle ? t('Save Changes') : t('Add Vehicle')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingId)}
        onClose={() => setDeletingId(null)}
        onConfirm={handleDelete}
        loading={busy}
        title={t('Delete Vehicle')}
        body={
          <>
            <p className="mb-2">{t('Are you sure you want to delete this vehicle?')}</p>
            <p className="text-sm text-warn">
              <strong>{t('Warning:')}</strong> {t('All fuel records, maintenance records, expenses, and income records for this vehicle will also be deleted. This action cannot be undone.')}
            </p>
          </>
        }
      />
    </>
  )
}