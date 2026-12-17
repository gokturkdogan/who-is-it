/** Sağlık yanıtı. Ortam, sürüm, sır veya veritabanı bilgisi içermez. */
export interface SaglikYaniti {
  durum: 'ok'
}

export function saglikYaniti(): SaglikYaniti {
  return { durum: 'ok' }
}
