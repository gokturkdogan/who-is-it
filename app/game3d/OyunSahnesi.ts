import {
  ACESFilmicToneMapping, Box3, BoxGeometry, CanvasTexture, Color, DirectionalLight, Group, HemisphereLight,
  InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, Scene, SRGBColorSpace, Texture, Vector3, WebGLRenderer
} from 'three'
import type { Material, Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export interface SahneKart { id: string, tabla: string, yakin: string }
/** Canvas'a göre CSS piksel cinsinden kart dikdörtgeni. HTML düğmeleri bununla hizalanır. */
/** eksik: model yüklenemedi; kart yalnız adla oynanabilir kalır (sahte portre gösterilmez). */
export interface YuvaKutusu { id: string, x: number, y: number, w: number, h: number, eksik: boolean }
export type Yerlesim = 'dikey' | 'yatay' | 'serit'

const KART = { w: 0.9, h: 1.12, d: 0.035 }
const HUCRE = { w: 1, h: 1.36 }
const EGIM = MathUtils.degToRad(9) // kamera hafifçe yukarıdan bakar
const SURE_MS = 200
const DONUS_SINIRI = MathUtils.degToRad(35)

interface Yuva {
  id: string
  mentese: Group
  bust: Object3D
  bustOlcek: number
  hedef: number
  ilerleme: number
  eksik: boolean
}

function sembolDokusu(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#122C30'
  g.fillRect(0, 0, 256, 256)
  g.fillStyle = '#F16C50'
  g.beginPath()
  g.arc(128, 118, 78, 0, Math.PI * 2)
  g.fill()
  // Kapalı göz: alt yay ve kirpikler.
  g.strokeStyle = '#FFF5E1'
  g.lineWidth = 12
  g.lineCap = 'round'
  g.beginPath()
  g.arc(128, 96, 52, Math.PI * 0.18, Math.PI * 0.82)
  g.stroke()
  for (const a of [0.32, 0.5, 0.68]) {
    const x = 128 + Math.cos(Math.PI * a) * 52
    const y = 96 + Math.sin(Math.PI * a) * 52
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(Math.PI * a) * 20, y + Math.sin(Math.PI * a) * 20)
    g.stroke()
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

function golgeDokusu(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64)
  grad.addColorStop(0, 'rgba(0,0,0,0.55)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  return new CanvasTexture(c)
}

function birak(kok: Object3D, birakilan: Set<unknown>) {
  kok.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh) return
    if (!birakilan.has(m.geometry)) { birakilan.add(m.geometry); m.geometry.dispose() }
    for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as Material[]) {
      for (const d of Object.values(mat)) if (d instanceof Texture && !birakilan.has(d)) { birakilan.add(d); d.dispose() }
      if (!birakilan.has(mat)) { birakilan.add(mat); mat.dispose() }
    }
  })
}

/** Oyun tablası: tek WebGL2 renderer, 20 sabit yuva, isteğe bağlı çizim. */
export class OyunSahnesi {
  onKutular: (k: YuvaKutusu[], yerlesim: Yerlesim) => void = () => {}
  azaltilmisHareket = false

  private readonly renderer: WebGLRenderer
  private readonly sahne = new Scene()
  private readonly kamera = new PerspectiveCamera(24, 1, 0.1, 100)
  private readonly odakSahne = new Scene()
  private readonly odakKamera = new PerspectiveCamera(22, 1, 0.05, 20)
  private readonly odakKok = new Group()
  private readonly izgara = new Group()
  private readonly yukleyici = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  private readonly onbellek = new Map<string, Promise<GLTF>>()
  private readonly kartGeo = new BoxGeometry(KART.w, KART.h, KART.d)
  private readonly kartMat = new MeshStandardMaterial({ color: new Color('#FFF5E1'), roughness: 0.85 })
  private readonly sembol = sembolDokusu()
  private readonly golge = golgeDokusu()
  private readonly sembolMesh: InstancedMesh
  private readonly golgeMesh: InstancedMesh
  private readonly arkaPlan: Mesh
  private ortam: Texture | null = null
  private yuvalar: Yuva[] = []
  private anahtar = ''
  private yerlesim: Yerlesim = 'dikey'
  private sutun = 4
  private kirli = true
  private calisiyor = true
  private kare = 0
  private onceki = performance.now()
  private odakAcik = false
  private odakDonus = 0
  private odakHedef = 0
  private odakIstegi = 0

  constructor(private readonly tuval: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas: tuval, antialias: true, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    const pmrem = new PMREMGenerator(this.renderer)
    this.ortam = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()

    for (const s of [this.sahne, this.odakSahne]) {
      s.background = new Color('#103D40')
      s.environment = this.ortam
      s.environmentIntensity = 0.35
      s.add(new HemisphereLight(0xfff5e1, 0x103d40, 0.75))
      const ana = new DirectionalLight(0xfff1dc, 2.0)
      ana.position.set(-0.6, 0.9, 1.2)
      const dolgu = new DirectionalLight(0xdbe8ff, 0.65)
      dolgu.position.set(0.9, 0.3, 1.0)
      s.add(ana, dolgu)
    }

    this.arkaPlan = new Mesh(new PlaneGeometry(1, 1), new MeshStandardMaterial({ color: new Color('#0d3336'), roughness: 1 }))
    this.arkaPlan.position.z = -0.06
    this.sembolMesh = new InstancedMesh(new PlaneGeometry(KART.w * 0.92, KART.h * 0.92), new MeshBasicMaterial({ map: this.sembol }), 20)
    this.golgeMesh = new InstancedMesh(new PlaneGeometry(KART.w * 1.25, KART.h * 1.2),
      new MeshBasicMaterial({ map: this.golge, transparent: true, depthWrite: false }), 20)
    this.sembolMesh.count = 0
    this.golgeMesh.count = 0
    this.sahne.add(this.arkaPlan, this.izgara, this.sembolMesh, this.golgeMesh)
    this.odakSahne.add(this.odakKok)
    this.boyutla()
    this.dongu()
  }

  static webgl2Var(): boolean {
    try {
      return Boolean(document.createElement('canvas').getContext('webgl2'))
    }
    catch {
      return false
    }
  }

  private yukle(url: string): Promise<GLTF> {
    let v = this.onbellek.get(url)
    if (!v) {
      v = this.yukleyici.loadAsync(url).then((gltf) => {
        gltf.scene.traverse((o) => {
          const m = (o as Mesh).material as MeshStandardMaterial | undefined
          if (m && m.alphaTest > 0) m.alphaToCoverage = true
        })
        return gltf
      })
      this.onbellek.set(url, v)
    }
    return v
  }

  /** Yeni el için yuvaları kurar. Aynı kart listesi için tekrar kurmaz. */
  async tablaKur(kartlar: SahneKart[]): Promise<void> {
    const anahtar = kartlar.map(k => k.id).join(',')
    if (anahtar === this.anahtar) return
    this.anahtar = anahtar
    // Yüklenemeyen model oyunu durdurmaz: kart boş kalır, adla oynanır.
    const modeller = await Promise.all(kartlar.map(k => this.yukle(k.tabla).catch(() => {
      this.onbellek.delete(k.tabla)
      return null
    })))
    if (anahtar !== this.anahtar) return
    for (const y of this.yuvalar) this.izgara.remove(y.mentese)
    // Önceki elin kullanılmayan modellerini bırak.
    const gerekli = new Set(kartlar.flatMap(k => [k.tabla, k.yakin]))
    const birakilan = new Set<unknown>()
    for (const [url, vaat] of this.onbellek) {
      if (gerekli.has(url)) continue
      this.onbellek.delete(url)
      void vaat.then(g => birak(g.scene, birakilan))
    }

    this.yuvalar = kartlar.map((k, i) => {
      const mentese = new Group()
      const kart = new Mesh(this.kartGeo, this.kartMat)
      kart.position.set(0, KART.h / 2, 0)
      const model = modeller[i]
      const bust: Object3D = model ? model.scene.clone() : new Group()
      let olcek = 1
      if (model) {
        const boyut = new Box3().setFromObject(bust).getSize(new Vector3())
        olcek = Math.min((KART.w * 0.96) / boyut.x, (KART.h * 0.94) / boyut.y)
        bust.scale.setScalar(olcek)
      }
      bust.position.set(0, 0.01, KART.d / 2 + 0.005)
      mentese.add(kart, bust)
      this.izgara.add(mentese)
      return { id: k.id, mentese, bust, bustOlcek: olcek, hedef: 0, ilerleme: 0, eksik: !model }
    })
    this.sembolMesh.count = this.golgeMesh.count = this.yuvalar.length
    this.yerlestir()
  }

  /** Kapalı kümeyi uygular. Animasyon hedefi hemen değişir; oyuncu beklemez. */
  kapaliAyarla(kapali: ReadonlySet<string>, animasyon = true) {
    for (const y of this.yuvalar) {
      y.hedef = kapali.has(y.id) ? 1 : 0
      if (!animasyon || this.azaltilmisHareket) y.ilerleme = y.hedef
    }
    this.cizimIste()
  }

  async odakGoster(kart: SahneKart | null) {
    const istek = ++this.odakIstegi
    for (const c of [...this.odakKok.children]) this.odakKok.remove(c)
    if (!kart) {
      this.odakAcik = false
      this.cizimIste()
      return
    }
    this.odakAcik = true
    this.odakDonus = this.odakHedef = 0
    const gltf = await this.yukle(kart.yakin).catch(() => {
      this.onbellek.delete(kart.yakin)
      return null
    })
    if (istek !== this.odakIstegi || !gltf) return
    const bust = gltf.scene.clone()
    this.odakKok.add(bust)
    this.odakKok.rotation.y = 0
    this.odakKameraKur()
    this.cizimIste()
  }

  odakDondur(dxOrani: number) {
    this.odakHedef = MathUtils.clamp(this.odakHedef + dxOrani * Math.PI, -DONUS_SINIRI, DONUS_SINIRI)
    this.cizimIste()
  }

  odakDereceAyarla(derece: number) {
    this.odakHedef = MathUtils.clamp(MathUtils.degToRad(derece), -DONUS_SINIRI, DONUS_SINIRI)
    this.cizimIste()
  }

  boyutla() {
    const { clientWidth: w, clientHeight: h } = this.tuval
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.yerlestir()
    this.odakKameraKur()
    this.cizimIste()
  }

  private yerlestir() {
    const { clientWidth: w, clientHeight: h } = this.tuval
    if (!w || !h) return
    const oran = w / h
    // Dikeyde 4×5. Yatayda 5×4 ile 10×2'den kartı daha büyük gösteren seçilir.
    const hucre = (sutun: number) => Math.min(w / sutun, h / (Math.ceil(20 / sutun) * HUCRE.h))
    this.yerlesim = oran < 0.95 ? 'dikey' : hucre(10) > hucre(5) ? 'serit' : 'yatay'
    this.sutun = this.yerlesim === 'dikey' ? 4 : this.yerlesim === 'serit' ? 10 : 5
    const satir = Math.ceil(Math.max(this.yuvalar.length, 20) / this.sutun)
    const genis = this.sutun * HUCRE.w
    const yuksek = satir * HUCRE.h
    const m = new Matrix4()
    const sembolM = new Matrix4()

    this.yuvalar.forEach((y, i) => {
      const x = (i % this.sutun - (this.sutun - 1) / 2) * HUCRE.w
      const tabanY = (satir / 2 - Math.floor(i / this.sutun) - 1) * HUCRE.h + (HUCRE.h - KART.h) * 0.62
      y.mentese.position.set(x, tabanY, 0)
      sembolM.makeTranslation(x, tabanY + KART.h / 2, -0.045)
      this.sembolMesh.setMatrixAt(i, sembolM)
      m.makeTranslation(x + 0.04, tabanY + KART.h / 2 - 0.05, -0.05)
      this.golgeMesh.setMatrixAt(i, m)
    })
    this.sembolMesh.instanceMatrix.needsUpdate = true
    this.arkaPlan.scale.set(genis + 2, yuksek + 2, 1)

    // Kamera: ızgara her yönde sığacak kadar uzak, hafif yukarıdan.
    this.kamera.aspect = oran
    this.kamera.updateProjectionMatrix()
    const yon = new Vector3(0, Math.sin(EGIM), Math.cos(EGIM))
    const koseler = [[-genis / 2, -yuksek / 2], [genis / 2, -yuksek / 2], [-genis / 2, yuksek / 2], [genis / 2, yuksek / 2]]
      .flatMap(([cx, cy]) => [new Vector3(cx, cy, 0), new Vector3(cx, cy, KART.h * 0.4)])
    let alt = 1
    let ust = 200
    for (let i = 0; i < 30; i++) {
      const D = (alt + ust) / 2
      this.kamera.position.copy(yon).multiplyScalar(D)
      this.kamera.lookAt(0, 0, 0)
      this.kamera.updateMatrixWorld()
      const sigiyor = koseler.every((k) => {
        const p = k.clone().project(this.kamera)
        return Math.abs(p.x) <= 0.97 && Math.abs(p.y) <= 0.97
      })
      if (sigiyor) ust = D
      else alt = D
    }
    this.kamera.position.copy(yon).multiplyScalar(ust)
    this.kamera.lookAt(0, 0, 0)
    this.kamera.updateMatrixWorld()
    this.animasyonuUygula()
    this.kutulariBildir()
  }

  private kutulariBildir() {
    const { clientWidth: w, clientHeight: h } = this.tuval
    const kutular = this.yuvalar.map((y) => {
      const p = y.mentese.position
      const noktalar = [[-KART.w / 2, 0], [KART.w / 2, 0], [-KART.w / 2, KART.h], [KART.w / 2, KART.h]]
        .map(([dx, dy]) => new Vector3(p.x + dx!, p.y + dy!, 0).project(this.kamera))
      const xs = noktalar.map(n => (n.x + 1) / 2 * w)
      const ys = noktalar.map(n => (1 - n.y) / 2 * h)
      const x = Math.min(...xs)
      const yy = Math.min(...ys)
      return { id: y.id, x, y: yy, w: Math.max(...xs) - x, h: Math.max(...ys) - yy, eksik: y.eksik }
    })
    this.onKutular(kutular, this.yerlesim)
  }

  private odakKameraKur() {
    const { clientWidth: w, clientHeight: h } = this.tuval
    if (!w || !h) return
    this.odakKamera.aspect = w / h
    // Baş ve omuz: göz hattı 0,30 m. Dar ekranda genişliğe göre sığdır.
    const yukseklik = 0.62
    const genislik = 0.5
    const fov = MathUtils.degToRad(this.odakKamera.fov)
    const D = Math.max(yukseklik / 2 / Math.tan(fov / 2), genislik / 2 / Math.tan(fov / 2) / this.odakKamera.aspect)
    this.odakKamera.position.set(0, 0.29, D)
    this.odakKamera.lookAt(0, 0.27, 0)
    this.odakKamera.updateProjectionMatrix()
  }

  private animasyonuUygula(): boolean {
    const simdi = performance.now()
    const dt = Math.min(simdi - this.onceki, 100)
    this.onceki = simdi
    let surer = false
    const m = new Matrix4()
    this.yuvalar.forEach((y, i) => {
      if (y.ilerleme !== y.hedef) {
        const adim = dt / SURE_MS
        y.ilerleme = y.hedef > y.ilerleme ? Math.min(y.hedef, y.ilerleme + adim) : Math.max(y.hedef, y.ilerleme - adim)
        surer = true
      }
      const t = y.ilerleme
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2 // yumuşak giriş-çıkış
      y.mentese.rotation.x = e * (Math.PI / 2) // üst kenar öne, kart yüzüstü yatar
      // Büst kartın içine bastırılır: tablanın içinden geçmez.
      y.bust.scale.set(y.bustOlcek, y.bustOlcek, y.bustOlcek * (1 - 0.97 * e))
      // Yumuşak gölge kart yattıkça küçülür ve kart tabanına iner.
      const p = y.mentese.position
      m.makeScale(1 - 0.2 * e, Math.max(0.001, 1 - 0.85 * e), 1).setPosition(p.x + 0.05, p.y + (KART.h / 2 - 0.06) * (1 - e), -0.05)
      this.golgeMesh.setMatrixAt(i, m)
    })
    this.golgeMesh.instanceMatrix.needsUpdate = true
    return surer
  }

  cizimIste() {
    this.kirli = true
  }

  private dongu = () => {
    if (!this.calisiyor) return
    this.kare = requestAnimationFrame(this.dongu)
    if (this.odakAcik) {
      if (Math.abs(this.odakHedef - this.odakDonus) > 1e-4) {
        this.odakDonus += (this.odakHedef - this.odakDonus) * (this.azaltilmisHareket ? 1 : 0.35)
        this.odakKok.rotation.y = this.odakDonus
        this.kirli = true
      }
      if (!this.kirli) return
      this.kirli = false
      this.renderer.render(this.odakSahne, this.odakKamera)
      return
    }
    if (this.animasyonuUygula()) this.kirli = true
    if (!this.kirli) {
      this.onceki = performance.now()
      return // boşta çizim yok
    }
    this.kirli = false
    this.renderer.render(this.sahne, this.kamera)
  }

  /** Test ve ölçüm: bekleyen animasyon var mı? */
  get hareketli(): boolean {
    return this.yuvalar.some(y => y.ilerleme !== y.hedef)
  }

  get bilgi() {
    return { cagri: this.renderer.info.render.calls, ucgen: this.renderer.info.render.triangles, yerlesim: this.yerlesim }
  }

  dispose() {
    this.calisiyor = false
    cancelAnimationFrame(this.kare)
    const birakilan = new Set<unknown>()
    for (const v of this.onbellek.values()) void v.then(g => birak(g.scene, birakilan))
    this.onbellek.clear()
    for (const o of [this.kartGeo, this.kartMat, this.sembol, this.golge, this.sembolMesh.geometry, this.golgeMesh.geometry,
      this.sembolMesh.material as Material, this.golgeMesh.material as Material, this.arkaPlan.geometry, this.arkaPlan.material as Material]) o.dispose()
    this.ortam?.dispose()
    this.renderer.dispose()
  }
}
