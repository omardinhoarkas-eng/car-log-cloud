import { useState, type FormEvent } from 'react'
import {
  Modal,
  Button,
  Field,
  Input,
  Select,
} from './ui'
import { BrandLogo } from '../pages/Vehicles' // Will need to export this from Vehicles
import { useI18n } from '../context/i18n'
import { useData } from '../context/data'
import { useToast } from './ui'
import { BRAND_NAMES, OTHER_BRAND, modelsForBrand } from '../lib/carCatalog'

export function AddVehicleModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean
  onClose: () => void
  onSuccess: () => void
}) {
  const { t } = useI18n()
  const { toast } = useToast()
  const { addVehicle } = useData()
  const [busy, setBusy] = useState(false)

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
  const [maintenanceIntervalKm, setMaintenanceIntervalKm] = useState('')
  const [notes, setNotes] = useState('')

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
      maintenance_interval_km: maintenanceIntervalKm ? parseFloat(maintenanceIntervalKm) : null,
      maintenance_schedules: [],
      updated_at: new Date().toISOString(),
      notes: notes.trim(),
    }

    const res = await addVehicle(payload)
    setBusy(false)

    if (res.ok) {
      toast(t('Vehicle added'))
      onSuccess()
      onClose()
    } else {
      toast(res.error, 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('Add Vehicle')}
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
                <Field label={t('Model (free text) *')}>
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
          <Field label={t('Maintenance Interval (km)')}>
            <Input
              type="number"
              min={0}
              step="any"
              value={maintenanceIntervalKm}
              onChange={(e) => setMaintenanceIntervalKm(e.target.value)}
              placeholder="10000"
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3">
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
            onClick={onClose}
            disabled={busy}
          >
            {t('Cancel')}
          </Button>
          <Button type="submit" loading={busy}>
            {t('Add Vehicle')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
