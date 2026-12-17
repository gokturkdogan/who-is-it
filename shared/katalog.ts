/** İstemciye giden tek karakter tanımı: yalnız çizim için gerekenler. Özellik etiketi, hak ve üretim verisi yok. */
export interface CizimTanimi {
  id: string
  ad: string
  model: { tabla: string, yakin: string }
  surum: string
}

/** Türkçe büyük/küçük harf ve Unicode biçiminden bağımsız ad anahtarı. "IŞIL", "ışıl" ve "Işıl" aynıdır. */
export function adAnahtari(ad: string): string {
  return ad.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR')
}
