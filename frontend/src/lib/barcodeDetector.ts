// Lecteur de codes-barres / QR codes pour le scan caméra.
// - Si le navigateur possède l'API native "BarcodeDetector" avec les formats voulus, on l'utilise (plus rapide).
// - Sinon (Windows, iPhone, certains Android…), on utilise le polyfill "barcode-detector" (moteur ZXing en WebAssembly).
// Ce module est chargé à la demande (import dynamique) : il ne pèse rien tant qu'on n'ouvre pas la caméra.
import { BarcodeDetector as BarcodeDetectorPolyfill, prepareZXingModule, type BarcodeFormat } from 'barcode-detector/ponyfill'
// Le fichier .wasm est servi par notre propre site (dossier /assets), pas par un CDN externe.
import zxingWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

export const SCAN_FORMATS: BarcodeFormat[] = ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8']

export interface CodeDetector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>
}

type NativeDetectorClass = {
  new (options?: { formats: string[] }): CodeDetector
  getSupportedFormats?: () => Promise<string[]>
}

const zxingOverrides = {
  locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? zxingWasmUrl : prefix + path),
}

export async function createCodeDetector(): Promise<CodeDetector> {
  const Native = (window as unknown as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector
  if (Native?.getSupportedFormats) {
    const supported = await Native.getSupportedFormats().catch(() => [] as string[])
    if (supported.includes('qr_code') && supported.includes('code_128')) {
      return new Native({ formats: SCAN_FORMATS.filter((f) => supported.includes(f)) })
    }
  }

  // Charge le moteur WebAssembly maintenant (une seule fois), pour signaler tout de suite une erreur de chargement.
  await prepareZXingModule({ overrides: zxingOverrides, fireImmediately: true })
  return new BarcodeDetectorPolyfill({ formats: SCAN_FORMATS })
}
