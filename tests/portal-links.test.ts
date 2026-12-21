import { describe, expect, it } from 'vitest';
import { buildPortalLocationUrl } from '../src/lib/portal-links';

describe('buildPortalLocationUrl', () => {
  const lat = -7.81316;
  const lng = 110.34512;

  it('mengarahkan BHUMI ATR/BPN langsung ke koordinat dengan zoom 17 dan recenter=1', () => {
    const link = buildPortalLocationUrl(
      {
        key: 'bidang_tanah',
        label: 'Bidang Tanah Terdaftar (BHUMI)',
        source: 'Kementerian ATR/BPN (BHUMI)',
        sourceUrl: 'https://bhumi.atrbpn.go.id/peta',
        serviceUrl: 'https://bhumi.atrbpn.go.id/mprx/service',
      },
      lat,
      lng
    );

    expect(link.supportsCoordinateDeepLink).toBe(true);
    expect(link.href).toBe(
      'https://bhumi.atrbpn.go.id/peta?lat=-7.81316&lon=110.34512&zoom=17&recenter=1'
    );
  });

  it('mengarahkan layer InaRISK BNPB ke ArcGIS Map Viewer dengan ImageServer, center, level, dan marker', () => {
    const link = buildPortalLocationUrl(
      {
        key: 'banjir',
        label: 'Bahaya Banjir (InaRISK)',
        source: 'InaRISK BNPB',
        sourceUrl: 'https://inarisk.bnpb.go.id/',
        serviceUrl:
          'https://gis.bnpb.go.id/server/rest/services/inarisk/layer_bahaya_banjir/ImageServer',
      },
      lat,
      lng
    );

    expect(link.supportsCoordinateDeepLink).toBe(true);
    expect(link.href).toContain('https://www.arcgis.com/apps/mapviewer/index.html?');
    expect(link.href).toContain(
      'url=https%3A%2F%2Fgis.bnpb.go.id%2Fserver%2Frest%2Fservices%2Finarisk%2Flayer_bahaya_banjir%2FImageServer'
    );
    expect(link.href).toContain('center=110.34512,-7.81316');
    expect(link.href).toContain('level=15');
    expect(link.href).toContain('marker=110.34512,-7.81316,4326,');
  });

  it('tetap membentuk deep-link InaRISK walau serviceUrl kosong melalui fallback key', () => {
    const link = buildPortalLocationUrl(
      {
        key: 'gempa',
        label: 'Bahaya Gempa Bumi (InaRISK)',
        source: 'InaRISK BNPB',
        sourceUrl: 'https://inarisk.bnpb.go.id/',
        serviceUrl: null,
      },
      lat,
      lng
    );

    expect(link.supportsCoordinateDeepLink).toBe(true);
    expect(link.href).toContain('layer_bahaya_gempabumi%2FImageServer');
    expect(link.href).toContain('center=110.34512,-7.81316');
  });

  it('mengarahkan Geoportal Jogjaprov ke Map Viewer resmi DIY dengan koordinat dan layer DISPERTARU', () => {
    const link = buildPortalLocationUrl(
      {
        key: 'pola_ruang',
        label: 'Pola Ruang RTRW (DISPERTARU DIY)',
        source: 'DISPERTARU DIY (Geoportal Jogjaprov)',
        sourceUrl: 'https://geoportal.jogjaprov.go.id/',
        serviceUrl:
          'https://geoportal.jogjaprov.go.id/server/rest/services/DISPERTARU/34_DISPERTARU_POLARUANGRTRW_AR/MapServer',
      },
      lat,
      lng
    );

    expect(link.supportsCoordinateDeepLink).toBe(true);
    expect(link.href).toContain(
      'https://geoportal.jogjaprov.go.id/portal/apps/mapviewer/index.html?'
    );
    expect(link.href).toContain('center=110.34512,-7.81316');
    expect(link.href).toContain('level=16');
  });

  it('mengarahkan Jakarta Satu ke Map Viewer resmi DKI Jakarta dengan layer RDTR 2022', () => {
    const link = buildPortalLocationUrl(
      {
        key: 'pola_ruang',
        label: 'Pola Ruang RDTR 2022 (DKI Jakarta)',
        source: 'DCKTRP DKI Jakarta (RDTR 2022)',
        sourceUrl: 'https://jakartasatu.jakarta.go.id/',
        serviceUrl:
          'https://tataruang.jakarta.go.id/server/rest/services/RDTR_2022/Rencana_Pola_Ruang_RDTR_2022/MapServer',
      },
      -6.17539,
      106.82715
    );

    expect(link.supportsCoordinateDeepLink).toBe(true);
    expect(link.href).toContain(
      'https://jakartasatu.jakarta.go.id/portal/apps/mapviewer/index.html?'
    );
    expect(link.href).toContain('center=106.82715,-6.17539');
  });

  it('mengarahkan Geoportal ESDM ke ArcGIS Map Viewer dengan zoom 14', () => {
    const link = buildPortalLocationUrl(
      {
        key: 'gerakan_tanah',
        label: 'Kerentanan Gerakan Tanah (ESDM)',
        source: 'Badan Geologi ESDM',
        sourceUrl: 'https://geoportal.esdm.go.id/',
        serviceUrl:
          'https://geoportal.esdm.go.id/gis4/rest/services/BGV_GT/Zona_Kerentanan_Gerakan_Tanah/MapServer',
      },
      lat,
      lng
    );

    expect(link.supportsCoordinateDeepLink).toBe(true);
    expect(link.href).toContain('Zona_Kerentanan_Gerakan_Tanah%2FMapServer');
    expect(link.href).toContain('level=14');
  });

  it('mempertahankan URL resmi GISTARU tanpa menipu dan menandai supportsCoordinateDeepLink = false', () => {
    const link = buildPortalLocationUrl(
      {
        key: 'pola_ruang',
        label: 'Indikasi Penggunaan Lahan (OSM / GISTARU)',
        source: 'OpenStreetMap (Indikasi) + Portal GISTARU',
        sourceUrl: 'https://gistaru.atrbpn.go.id/rdtrinteraktif/',
        serviceUrl: null,
      },
      lat,
      lng
    );

    expect(link.supportsCoordinateDeepLink).toBe(false);
    expect(link.href).toBe('https://gistaru.atrbpn.go.id/rdtrinteraktif/');
  });
});
