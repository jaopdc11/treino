import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { toPng } from 'html-to-image'

/** Export width of a story image; the card is 9:16, so the PNG is 1080 × 1920. */
export const EXPORT_WIDTH = 1080

/** Rasterizes a card node to a 1080 × 1920 PNG and opens the system share sheet (download on the web). */
export async function shareCard(node: HTMLElement, fileName: string): Promise<void> {
  // Lay the clone out at exactly 360 × 640 CSS px (the card scales with its width through cqw units)
  // and render at 3×, so the PNG is exactly 1080 × 1920 whatever the on-screen size.
  const w = EXPORT_WIDTH / 3
  const h = (w * 16) / 9
  const dataUrl = await toPng(node, {
    width: w,
    height: h,
    pixelRatio: 3,
    style: { width: `${w}px`, height: `${h}px` },
    cacheBust: true,
  })
  const name = `${fileName}.png`
  if (!Capacitor.isNativePlatform()) {
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = name
    a.click()
    return
  }
  const { uri } = await Filesystem.writeFile({
    path: name,
    data: dataUrl.slice(dataUrl.indexOf(',') + 1),
    directory: Directory.Cache,
  })
  await Share.share({ files: [uri], dialogTitle: 'Compartilhar retrospectiva' })
}
