import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'CekLahan: Peta Kondisi Lahan, Risiko Bencana, dan Pajak Daerah Indonesia';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '68px',
          backgroundColor: '#121518',
          color: '#F4F5F6',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div
            style={{
              width: '68px',
              height: '68px',
              borderRadius: '14px',
              backgroundColor: '#17594A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid rgba(227,240,236,0.35)',
            }}
          >
            <div
              style={{
                width: '18px',
                height: '18px',
                borderRadius: '999px',
                backgroundColor: '#D97724',
              }}
            />
          </div>
          <div style={{ fontSize: '42px', fontWeight: 700, letterSpacing: '-0.02em' }}>
            CekLahan
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '920px' }}>
          <div style={{ fontSize: '58px', fontWeight: 700, lineHeight: 1.12, letterSpacing: '-0.03em' }}>
            Cek Kondisi Lahan, Risiko Bencana &amp; Pajak Daerah Indonesia
          </div>
          <div style={{ fontSize: '26px', color: '#A1AAB2', lineHeight: 1.4 }}>
            WebGIS open-source publik: InaRISK BNPB, Geologi ESDM, elevasi, AQI, stasiun transit, dan estimasi BPHTB dalam satu peta.
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: '24px', color: '#8EE3CC', fontWeight: 600 }}>
            ceklahan.web.id
          </div>
          <div style={{ fontSize: '22px', color: '#A1AAB2' }}>
            Open-Source • Tanpa Login untuk Cek Lahan
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
