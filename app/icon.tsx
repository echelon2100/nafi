import { ImageResponse } from 'next/og';

export const size = { width: 512, height: 512 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 112, background: '#102a26', color: '#c8f15b', fontSize: 292, fontWeight: 900, letterSpacing: -28 }}>N</div>,
    size,
  );
}
