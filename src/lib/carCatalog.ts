export interface CarBrand {
  name: string
  /** Short letters shown inside the brand mark, e.g. "VW". Falls back to initials when omitted. */
  logo?: string
  /** Brand accent color used for the logo badge. */
  color: string
  models: string[]
}

/**
 * Car brands popular on the Egyptian market (new + common imports), with
 * their most common models there. Used by the vehicle form for guided
 * brand/model selection; free-text fallback remains available.
 */
export const CAR_BRANDS: CarBrand[] = [
  {
    name: 'Toyota',
    logo: 'T',
    color: '#EB0A1C',
    models: [
      'Corolla', 'Corolla Altis', 'Corolla Cross', 'Camry', 'Yaris', 'Yaris Liva',
      'Vitz', 'Hilux', 'Hilux Revo', 'Fortuner', 'RAV4', 'Land Cruiser', 'Prado',
      'Land Cruiser 200', 'Harrier', 'Supra', 'Avalon', 'Sequoia',
    ],
  },
  {
    name: 'Honda',
    logo: 'H',
    color: '#CC0000',
    models: [
      'Civic', 'City', 'Fit', 'Jazz', 'CR-V', 'Accord', 'HR-V', 'Vezel',
      'Odyssey', 'Pilot', 'Ridgeline', 'BR-V', 'Stream',
    ],
  },
  {
    name: 'Nissan',
    logo: 'N',
    color: '#C3002F',
    models: [
      'Sunny', 'Sentra', 'Almera', 'Kicks', 'Qashqai', 'Juke', 'X-Trail',
      'Versa', 'Teana', 'Patrol', 'Murano', 'Zera', 'Gloria', '370Z',
    ],
  },
  {
    name: 'Hyundai',
    logo: 'H',
    color: '#0C234B',
    models: [
      'Elantra', 'Sonata', 'i10', 'i20', 'i30', 'Accent', 'Creta', 'Tucson',
      'Santa Fe', 'Kona', 'Porter', 'Staria', 'Palisade', 'Avante',
    ],
  },
  {
    name: 'Kia',
    logo: 'K',
    color: '#125BA4',
    models: [
      'Rio', 'Picanto', 'Morning', 'Cadenza', 'Cerato', 'Optima', 'K5',
      'Sportage', 'Carens', 'Sorento', 'Stonic', 'Soul', 'KX3',
    ],
  },
  {
    name: 'Volkswagen',
    logo: 'VW',
    color: '#111827',
    models: ['Polo', 'Golf', 'Jetta', 'Passat', 'Tiguan', 'Touareg', 'Nilo', 'Teramont', 'Taos', 'up!'],
  },
  {
    name: 'Mitsubishi',
    logo: 'M',
    color: '#E60012',
    models: [
      'Lancer', 'Pajero', 'Pajero Sport', 'Outlander', 'ASX', 'Eclipse Cross',
      'L200', 'Delica', 'Galant', 'Triton',
    ],
  },
  {
    name: 'Peugeot',
    logo: 'P',
    color: '#1E3A5F',
    models: [
      '405', '301', '206', '307', '308', '308+', '408', '508', '208', '2008',
      '3008', '5008', '504', '505', '406', '806', 'Partner', 'Boxer', 'Expert',
    ],
  },
  {
    name: 'Renault',
    logo: 'R',
    color: '#FFCC00',
    models: [
      'Clio', 'Sandero', 'Logan', 'Duster', 'Captur', 'Fluence', 'Kangoo',
      'Twingo', 'Thalia', 'Megane', 'Scenic', 'Latitude', 'Symbol',
    ],
  },
  {
    name: 'Fiat',
    logo: 'F',
    color: '#C8102E',
    models: ['500', 'Panda', 'Doblo', 'Tipo', 'Linea', '600'],
  },
  {
    name: 'Suzuki',
    logo: 'S',
    color: '#EE2737',
    models: ['Swift', 'Grand Vitara', 'Jimny', 'SX4', 'Ertiga', 'Dzire', 'Baleno', 'Alto', 'Escudo'],
  },
  {
    name: 'Ford',
    logo: 'F',
    color: '#11567F',
    models: ['Fiesta', 'Focus', 'Fusion', 'Kuga', 'Edge', 'Ranger', 'Mustang', 'Taurus', 'EcoSport'],
  },
  {
    name: 'Mazda',
    logo: 'M',
    color: '#8E1727',
    models: ['Mazda 2', 'Mazda 3', 'Mazda 6', 'Demio', 'CX-3', 'CX-5', 'CX-9', 'BT-50', 'Tribute'],
  },
  {
    name: 'Chevrolet',
    logo: 'CV',
    color: '#D6151A',
    models: ['Spark', 'Aveo', 'Onix', 'Cruze', 'Orlando', 'Captiva', 'Trax', 'Blazer', 'Trailblazer', 'Camaro'],
  },
  {
    name: 'Isuzu',
    logo: 'I',
    color: '#14325F',
    models: ['D-Max', 'mu-X', 'M-4', 'F-Series', 'Elf', 'NHR'],
  },
  {
    name: 'Chery',
    logo: 'C',
    color: '#C8102E',
    models: ['Tiggo 4', 'Tiggo 5', 'Tiggo 7', 'Tiggo 8', 'Arrizo 5', 'Arrizo 6', 'Omoda 5', 'EX20', 'E5'],
  },
  {
    name: 'Changan',
    logo: 'C',
    color: '#C7000B',
    models: ['CS35', 'CS35 Plus', 'CS55', 'CS55 Plus', 'CS75', 'CS85', 'UNI-T', 'UNI-K', 'Alsvin', 'Eado', 'Raeton', 'Oull'],
  },
  {
    name: 'MG',
    logo: 'MG',
    color: '#B0003C',
    models: ['MG 3', 'MG 5', 'MG ZS', 'MG GT', 'MG HS', 'RX8', 'S5', 'One', '4'],
  },
  {
    name: 'BYD',
    logo: 'BYD',
    color: '#1E395B',
    models: ['Atto 3', 'Dolphin', 'Seal', 'Seagull', 'Yuan Plus', 'Tang', 'Han', 'Song Plus'],
  },
  {
    name: 'GWM Haval',
    logo: 'GW',
    color: '#E1251B',
    models: ['Jolion', 'H6', 'M6', 'H5', 'H8', 'Poer', 'Cannon', 'Volex'],
  },
  {
    name: 'Geely',
    logo: 'G',
    color: '#1D4ED8',
    models: ['Emgrand', 'Atlas', 'Coolray', 'Monjaro', 'Okavango'],
  },
  {
    name: 'JAC',
    logo: 'JAC',
    color: '#B91C1C',
    models: ['J3', 'J5', 'J7', 'S2', 'S3', 'S5', 'T5', 'T6'],
  },
  {
    name: 'Zhonghua',
    logo: 'Z',
    color: '#1E40AF',
    models: ['H2', 'H3', 'H5', 'H6', 'J3', 'SRV'],
  },
  {
    name: 'Daewoo',
    logo: 'D',
    color: '#1B3A6B',
    models: ['Lacetti', 'Lanos', 'Magna', 'Magnus', 'Winto', 'Cielo', 'Nexia', 'Rezzo'],
  },
  {
    name: 'Lexus',
    logo: 'L',
    color: '#0A2A48',
    models: ['ES', 'IS', 'NX', 'RX', 'LX', 'LX 570', 'GX', 'LS', 'CT', 'RX 450h'],
  },
  {
    name: 'Mercedes-Benz',
    logo: 'MB',
    color: '#4B5563',
    models: ['A-Class', 'B-Class', 'C-Class', 'E-Class', 'S-Class', 'CLA', 'GLA', 'GLC', 'GLE', 'G-Class', 'Vito', 'Sprinter'],
  },
  {
    name: 'BMW',
    logo: 'BMW',
    color: '#0066B1',
    models: ['1 Series', '3 Series', '5 Series', '7 Series', 'X1', 'X3', 'X5', 'X6', 'Z4', 'i3', 'M3'],
  },
  {
    name: 'Audi',
    logo: 'A',
    color: '#111827',
    models: ['A1', 'A3', 'A4', 'A5', 'A6', 'A8', 'Q2', 'Q3', 'Q5', 'Q7', 'TT'],
  },
  {
    name: 'Skoda',
    logo: 'S',
    color: '#0C5A9E',
    models: ['Rapid', 'Fabia', 'Octavia', 'Superb', 'Kodiaq', 'Karoq', 'Kamiq', 'Yeti', 'Scala', 'Roomi'],
  },
  {
    name: 'Seat',
    logo: 'SE',
    color: '#E2001A',
    models: ['Ibiza', 'Leon', 'Atera', 'Alhambra', 'Tarraco'],
  },
  {
    name: 'Volvo',
    logo: 'V',
    color: '#003057',
    models: ['S60', 'S80', 'V40', 'V70', 'V90', 'XC40', 'XC60', 'XC90', 'C30'],
  },
  {
    name: 'Tesla',
    logo: 'T',
    color: '#3F3F44',
    models: ['Model 3', 'Model S', 'Model X', 'Model Y'],
  },
  {
    name: 'Land Rover',
    logo: 'LR',
    color: '#4F5D2F',
    models: ['Discovery', 'Discovery Sport', 'Defender', 'Range Rover', 'Range Rover Sport', 'Evoque'],
  },
  {
    name: 'Subaru',
    logo: 'S',
    color: '#BA0C2F',
    models: ['Impreza', 'Forester', 'XV', 'Outback', 'WRX', 'Legacy', 'Ascent'],
  },
  {
    name: 'Infiniti',
    logo: 'IN',
    color: '#24344D',
    models: ['Q50', 'Q60', 'QX50', 'QX60', 'G25', 'G37'],
  },
  {
    name: 'Jaguar',
    logo: 'J',
    color: '#9B1C1C',
    models: ['XE', 'XF', 'XJ', 'F-Pace', 'E-Pace', 'S-Type', 'XK'],
  },
  {
    name: 'Dacia',
    logo: 'D',
    color: '#0F4C81',
    models: ['Logan', 'Sandero', 'Duster', 'Dokker', 'Duster Stepway'],
  },
]

export const BRAND_NAMES: string[] = CAR_BRANDS.map((b) => b.name)
export const OTHER_BRAND = 'other'

export function findBrand(name: string): CarBrand | undefined {
  const q = name.trim().toLowerCase()
  if (!q) return undefined
  return CAR_BRANDS.find((b) => b.name.toLowerCase() === q)
}

export function modelsForBrand(name: string): string[] {
  return findBrand(name)?.models ?? []
}

export function isKnownBrand(name: string): boolean {
  return Boolean(findBrand(name))
}
