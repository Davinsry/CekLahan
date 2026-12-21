import type {
  CompatibilityScoreResult,
  InspectResponse,
  RiskLevel,
  ScoreWeights,
  SubScoreResult,
} from './types';

export const DEFAULT_SCORE_WEIGHTS: ScoreWeights = {
  bencana: 4,
  lingkungan: 4,
  aksesibilitas: 3,
  fisik: 3,
};

function clampWeight(value: number): number {
  if (!Number.isFinite(value)) return 3;
  return Math.max(1, Math.min(5, Math.round(value)));
}

function riskLevelToScore(level: RiskLevel): number | null {
  switch (level) {
    case 'rendah':
      return 92;
    case 'sedang':
      return 58;
    case 'tinggi':
      return 20;
    case 'tidak_tersedia':
      return null;
  }
}

function computeDisasterSubScore(data: InspectResponse): SubScoreResult {
  const allHazards = [...data.disasters, ...data.geology];
  const scored = allHazards
    .map((h) => riskLevelToScore(h.level))
    .filter((v): v is number => v !== null);

  if (scored.length === 0) {
    return {
      key: 'bencana',
      label: 'Keamanan Bencana & Geologi',
      score: null,
      available: false,
      reason: 'Data bahaya bencana dan geologi sedang tidak tersedia.',
    };
  }

  const avg = scored.reduce((sum, n) => sum + n, 0) / scored.length;
  const worst = Math.min(...scored);
  // Beri bobot sedikit pada risiko terparah agar lokasi rawan tinggi tidak tertutupi rata-rata
  const combined = Math.round(avg * 0.65 + worst * 0.35);

  const highCount = allHazards.filter((h) => h.level === 'tinggi').length;
  const reason =
    highCount > 0
      ? `${highCount} indikator bahaya berada pada tingkat tinggi.`
      : `Berdasarkan ${scored.length} indikator bahaya bencana dan geologi yang aktif.`;

  return {
    key: 'bencana',
    label: 'Keamanan Bencana & Geologi',
    score: combined,
    available: true,
    reason,
  };
}

function computeEnvironmentSubScore(data: InspectResponse): SubScoreResult {
  if (data.osm.status !== 'ok') {
    return {
      key: 'lingkungan',
      label: 'Lingkungan & Red Flags',
      score: null,
      available: false,
      reason: 'Data OpenStreetMap sekitar belum berhasil dimuat.',
    };
  }

  let score = 100;
  let bahayaCount = 0;
  let waspadaCount = 0;

  for (const flag of data.osm.redFlags) {
    if (flag.severity === 'bahaya') {
      score -= 28;
      bahayaCount += 1;
    } else if (flag.severity === 'waspada') {
      score -= 14;
      waspadaCount += 1;
    } else {
      score -= 4;
    }
  }

  const clamped = Math.max(10, Math.min(100, score));
  const reason =
    bahayaCount > 0
      ? `Terdeteksi ${bahayaCount} objek berjarak rawan dekat titik lokasi.`
      : waspadaCount > 0
        ? `Terdeteksi ${waspadaCount} objek yang perlu perhatian di sekitar lokasi.`
        : 'Tidak ditemukan objek red flag utama pada jarak rawan.';

  return {
    key: 'lingkungan',
    label: 'Lingkungan & Red Flags',
    score: clamped,
    available: true,
    reason,
  };
}

function computeAccessibilitySubScore(data: InspectResponse): SubScoreResult {
  if (data.osm.status !== 'ok') {
    return {
      key: 'aksesibilitas',
      label: 'Aksesibilitas Fasilitas',
      score: null,
      available: false,
      reason: 'Data fasilitas umum sekitar belum berhasil dimuat.',
    };
  }

  const normalizedCategories = new Set(
    data.osm.facilities.map((f) => (f.category === 'kereta' ? 'transportasi' : f.category))
  );
  const closeCount = data.osm.facilities.filter((f) => f.distanceMeters <= 1000).length;
  const hasNearRail = data.osm.facilities.some(
    (f) => f.category === 'kereta' && f.distanceMeters <= 1000
  );
  const railBonus = hasNearRail ? 8 : 0;

  // 5 kategori utama: kesehatan, pendidikan, belanja, transportasi (bus/kereta), ibadah
  const categoryScore = (normalizedCategories.size / 5) * 70;
  const proximityBonus = Math.min(30, closeCount * 6);
  const total = Math.round(Math.max(15, Math.min(100, categoryScore + proximityBonus + railBonus)));

  return {
    key: 'aksesibilitas',
    label: 'Aksesibilitas Fasilitas & Transit',
    score: total,
    available: true,
    reason: hasNearRail
      ? `${normalizedCategories.size} dari 5 kategori fasilitas terdeteksi, termasuk stasiun kereta dalam 1 km.`
      : `${normalizedCategories.size} dari 5 kategori fasilitas publik terdeteksi dalam radius survei.`,
  };
}

function computePhysicalSubScore(data: InspectResponse): SubScoreResult {
  const parts: number[] = [];

  if (data.environment.airQualityStatus === 'ok' && data.environment.aqi !== null) {
    const aqi = data.environment.aqi;
    const aqiScore =
      aqi <= 50 ? 95 : aqi <= 100 ? 75 : aqi <= 150 ? 50 : aqi <= 200 ? 30 : 15;
    parts.push(aqiScore);
  }

  if (data.environment.elevationStatus === 'ok' && data.environment.slopePercent !== null) {
    const slope = data.environment.slopePercent;
    const slopeScore =
      slope < 8 ? 92 : slope < 15 ? 78 : slope < 25 ? 55 : slope < 40 ? 35 : 18;
    parts.push(slopeScore);
  }

  if (parts.length === 0) {
    return {
      key: 'fisik',
      label: 'Fisik Lahan & Kualitas Udara',
      score: null,
      available: false,
      reason: 'Data elevasi dan kualitas udara belum tersedia.',
    };
  }

  const avg = Math.round(parts.reduce((s, v) => s + v, 0) / parts.length);
  return {
    key: 'fisik',
    label: 'Fisik Lahan & Kualitas Udara',
    score: avg,
    available: true,
    reason: `Gabungan profil kemiringan lereng dan indeks kualitas udara terkini.`,
  };
}

// Kecualikan variabel yang tidak tersedia dari pembagi bobot agar skor tetap proporsional.
export function calculateCompatibilityScore(
  data: InspectResponse,
  rawWeights: Partial<ScoreWeights> = DEFAULT_SCORE_WEIGHTS
): CompatibilityScoreResult {
  const weights: ScoreWeights = {
    bencana: clampWeight(rawWeights.bencana ?? DEFAULT_SCORE_WEIGHTS.bencana),
    lingkungan: clampWeight(rawWeights.lingkungan ?? DEFAULT_SCORE_WEIGHTS.lingkungan),
    aksesibilitas: clampWeight(rawWeights.aksesibilitas ?? DEFAULT_SCORE_WEIGHTS.aksesibilitas),
    fisik: clampWeight(rawWeights.fisik ?? DEFAULT_SCORE_WEIGHTS.fisik),
  };

  const subScores: SubScoreResult[] = [
    computeDisasterSubScore(data),
    computeEnvironmentSubScore(data),
    computeAccessibilitySubScore(data),
    computePhysicalSubScore(data),
  ];

  let weightedSum = 0;
  let weightTotal = 0;
  let availableCount = 0;

  for (const sub of subScores) {
    if (sub.available && sub.score !== null) {
      const w = weights[sub.key];
      weightedSum += sub.score * w;
      weightTotal += w;
      availableCount += 1;
    }
  }

  if (weightTotal === 0) {
    return {
      total: null,
      verdict: 'Data Belum Memadai',
      tier: 'tidak_tersedia',
      subScores,
      availableCount: 0,
    };
  }

  const total = Math.round(weightedSum / weightTotal);
  let verdict = 'Perlu Pertimbangan';
  let tier: CompatibilityScoreResult['tier'] = 'rendah';

  if (total >= 80) {
    verdict = 'Sangat Cocok';
    tier = 'tinggi';
  } else if (total >= 60) {
    verdict = 'Cukup Baik';
    tier = 'sedang';
  }

  return {
    total,
    verdict,
    tier,
    subScores,
    availableCount,
  };
}
