import { describe, expect, it } from 'vitest'
import { saglikYaniti } from '../../shared/saglik'

describe('saglikYaniti', () => {
  it('yalnız durum alanını döndürür', () => {
    expect(saglikYaniti()).toStrictEqual({ durum: 'ok' })
  })

  it('ortam, sürüm veya veritabanı bilgisi sızdırmaz', () => {
    const metin = JSON.stringify(saglikYaniti()).toLowerCase()
    for (const yasak of ['env', 'node', 'version', 'surum', 'db', 'database', 'postgres', 'neon', 'url']) {
      expect(metin).not.toContain(yasak)
    }
  })
})
