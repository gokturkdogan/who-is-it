import {
  ACESFilmicToneMapping, BatchedMesh, Box3, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color,
  DirectionalLight, Group, HemisphereLight, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, SRGBColorSpace, Vector3,
  WebGLRenderer
} from 'three'
import type { Material, Object3D, Texture } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { GLTF, GLTFParser } from 'three/addons/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export interface SahneKart { id: string, tabla: string, yakin: string }
/** Canvas'a göre CSS piksel cinsinden kart dikdörtgeni. HTML düğmeleri bununla hizalanır. */
/** eksik: model yüklenemedi; kart yalnız adla oynanabilir kalır (sahte portre gösterilmez). */
export interface YuvaKutusu { id: string, x: number, y: number, w: number, h: number, eksik: boolean }
export type Yerlesim = 'dikey' | 'yatay' | 'serit'
export type BaglamDurumu = 'hazir' | 'kayip'

const KART = { w: 0.9, h: 1.12, d: 0.035 }
const HUCRE = { w: 1, h: 1.36 }
const EGIM = MathUtils.degToRad(9) // kamera hafifçe yukarıdan bakar
const SURE_MS = 200
const DONUS_SINIRI = MathUtils.degToRad(35)
/** Başarısız model: ilk deneme + 2 yeniden deneme. Sonra kart "eksik" olur ve "Tekrar yükle" sunulur. */
const DENEME_BEKLEME_MS = [400, 1200]
/** Bellekte tutulan en çok yakın (inceleme) modeli; kendi gizli yüzün ayrıca sabitlenir. */
const YAKIN_SINIRI = 3
const DPR_SINIRI = 2
/** Aynı anda en çok bu kadar tabla modeli iner (tabla sırasıyla). Yavaş ağda ilk yüzler erken görünür. İnceleme istekleri beklemez. */
const ES_ZAMANLI = 6

interface Model {
  gltf: GLTF
  dokular: string[]
  malzemeler: string[]
}

interface Parca { batch: BatchedMesh, kimlik: number, mesh: Mesh }

interface Yuva {
  id: string
  mentese: Group
  bust: Object3D
  bustOlcek: number
  hedef: number
  ilerleme: number
  eksik: boolean
  parcalar: Parca[]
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

const bekle = (ms: number) => new Promise(r => setTimeout(r, ms))
const meshler = (kok: Object3D) => {
  const l: Mesh[] = []
  kok.traverse((o) => { if ((o as Mesh).isMesh) l.push(o as Mesh) })
  return l
}
const malzemeListesi = (m: Mesh) => (Array.isArray(m.material) ? m.material : [m.material]) as Material[]

/** Aynı görünüşü veren malzemeler için anahtar. Dokular havuzdan geldiği için uuid ile karşılaştırılır. */
function malzemeImzasi(m: Material): string {
  const s = m as MeshStandardMaterial
  const t = (x: Texture | null | undefined) => x?.uuid ?? '-'
  return [s.type, t(s.map), t(s.normalMap), t(s.roughnessMap), t(s.metalnessMap), t(s.emissiveMap), t(s.alphaMap), t(s.aoMap),
    s.color?.getHexString(), s.emissive?.getHexString(), s.roughness, s.metalness, s.alphaTest, s.transparent, s.opacity,
    s.side, s.vertexColors, s.normalScale?.x, s.normalScale?.y, s.depthWrite, s.flatShading].join('|')
}

/** BatchedMesh için niceleme çözülmüş, Float32 ve indeksli kopya. */
function duzGeometri(kaynak: BufferGeometry): BufferGeometry {
  const g = new BufferGeometry()
  for (const ad of ['position', 'normal', 'uv'] as const) {
    const a = kaynak.getAttribute(ad)
    if (!a) continue
    const out = new Float32Array(a.count * a.itemSize)
    for (let i = 0; i < a.count; i++) {
      out[i * a.itemSize] = a.getX(i)
      if (a.itemSize > 1) out[i * a.itemSize + 1] = a.getY(i)
      if (a.itemSize > 2) out[i * a.itemSize + 2] = a.getZ(i)
    }
    g.setAttribute(ad, new BufferAttribute(out, a.itemSize))
  }
  const idx = kaynak.getIndex()
  const n = kaynak.getAttribute('position').count
  g.setIndex(idx ? Array.from(idx.array as ArrayLike<number>) : Array.from({ length: n }, (_, i) => i))
  return g
}
const nitelikImzasi = (g: BufferGeometry) => ['position', 'normal', 'uv'].filter(a => g.hasAttribute(a)).join(',')

/** Oyun tablası: tek WebGL2 renderer, 20 sabit yuva, isteğe bağlı çizim. */
export class OyunSahnesi {
  onKutular: (k: YuvaKutusu[], yerlesim: Yerlesim) => void = () => {}
  onBaglam: (d: BaglamDurumu) => void = () => {}
  azaltilmisHareket = false

  private readonly renderer: WebGLRenderer
  private readonly sahne = new Scene()
  private readonly kamera = new PerspectiveCamera(24, 1, 0.1, 100)
  private readonly odakSahne = new Scene()
  private readonly odakKamera = new PerspectiveCamera(22, 1, 0.05, 20)
  private readonly odakKok = new Group()
  private readonly izgara = new Group()
  private readonly yukleyici: GLTFLoader
  /** URL → model vaadi (tabla ve yakın). */
  private readonly modeller = new Map<string, Promise<Model>>()
  /** Paylaşılan dokular: aynı içerik özetli dosya bir kez indirilir, çözülür ve GPU'ya yüklenir. */
  private readonly dokular = new Map<string, { vaat: Promise<Texture>, ref: number }>()
  private readonly parserDokulari = new WeakMap<GLTFParser, Set<string>>()
  /** Paylaşılan malzemeler: aynı imza tek malzeme ve tek gölgelendirici durumu. */
  private readonly malzemeler = new Map<string, { m: Material, ref: number }>()
  private ucustaki = 0
  private esZamanli = 0
  private bekleyenler: (() => void)[] = []
  private yakinSirasi: string[] = []
  private kendiYakin = ''
  private odakUrl = ''
  private readonly kartGeo = new BoxGeometry(KART.w, KART.h, KART.d)
  private readonly kartMat = new MeshStandardMaterial({ color: new Color('#FFF5E1'), roughness: 0.85 })
  private readonly sembol = sembolDokusu()
  private readonly golge = golgeDokusu()
  private readonly kartMesh: InstancedMesh
  private readonly sembolMesh: InstancedMesh
  private readonly golgeMesh: InstancedMesh
  private readonly arkaPlan: Mesh
  private batchler: BatchedMesh[] = []
  private ortam: Texture | null = null
  private yuvalar: Yuva[] = []
  private sonKartlar: SahneKart[] = []
  private anahtar = ''
  private yerlesim: Yerlesim = 'dikey'
  private sutun = 4
  private kirli = true
  private calisiyor = true
  private gizli = false
  private baglam: BaglamDurumu = 'hazir'
  private kayipSayisi = 0
  private kareSayisi = 0
  private cozucuMs = 0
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, DPR_SINIRI))
    this.ortamKur()

    // Meshopt çözücü maliyeti ölçülür (yalnız süre toplanır, davranış aynı).
    const cozucu = {
      supported: MeshoptDecoder.supported,
      ready: MeshoptDecoder.ready,
      decodeGltfBuffer: (...a: Parameters<typeof MeshoptDecoder.decodeGltfBuffer>) => {
        const t = performance.now()
        MeshoptDecoder.decodeGltfBuffer(...a)
        this.cozucuMs += performance.now() - t
      }
    }
    this.yukleyici = new GLTFLoader().setMeshoptDecoder(cozucu as unknown as typeof MeshoptDecoder)
    // EXT_texture_webp yerine geçer: dokular URL ile paylaşılır.
    this.yukleyici.register(parser => ({
      name: 'EXT_texture_webp',
      loadTexture: (i: number) => this.paylasimliDoku(parser, i)
    }) as never)

    for (const s of [this.sahne, this.odakSahne]) {
      s.background = new Color('#103D40')
      s.environmentIntensity = 0.35
      s.add(new HemisphereLight(0xfff5e1, 0x103d40, 0.75))
      const ana = new DirectionalLight(0xfff1dc, 2.0)
      ana.position.set(-0.6, 0.9, 1.2)
      const dolgu = new DirectionalLight(0xdbe8ff, 0.65)
      dolgu.position.set(0.9, 0.3, 1.0)
      s.add(ana, dolgu)
    }
    this.ortamUygula()

    this.arkaPlan = new Mesh(new PlaneGeometry(1, 1), new MeshStandardMaterial({ color: new Color('#0d3336'), roughness: 1 }))
    this.arkaPlan.position.z = -0.06
    this.kartMesh = new InstancedMesh(this.kartGeo, this.kartMat, 20)
    this.sembolMesh = new InstancedMesh(new PlaneGeometry(KART.w * 0.92, KART.h * 0.92), new MeshBasicMaterial({ map: this.sembol }), 20)
    this.golgeMesh = new InstancedMesh(new PlaneGeometry(KART.w * 1.25, KART.h * 1.2),
      new MeshBasicMaterial({ map: this.golge, transparent: true, depthWrite: false }), 20)
    for (const m of [this.kartMesh, this.sembolMesh, this.golgeMesh]) {
      m.count = 0
      m.frustumCulled = false
    }
    this.sahne.add(this.arkaPlan, this.izgara, this.kartMesh, this.sembolMesh, this.golgeMesh)
    this.odakSahne.add(this.odakKok)

    tuval.addEventListener('webglcontextlost', this.baglamKayboldu)
    tuval.addEventListener('webglcontextrestored', this.baglamGeldi)
    document.addEventListener('visibilitychange', this.gorunurluk)
    this.gizli = document.visibilityState === 'hidden'
    this.boyutla()
    if (!this.gizli) this.dongu()
  }

  static webgl2Var(): boolean {
    try {
      return Boolean(document.createElement('canvas').getContext('webgl2'))
    }
    catch {
      return false
    }
  }

  // --- Ortam ışığı (bağlam kaybında yeniden kurulur) -----------------------
  private ortamKur() {
    const pmrem = new PMREMGenerator(this.renderer)
    this.ortam = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
  }

  private ortamUygula() {
    for (const s of [this.sahne, this.odakSahne]) s.environment = this.ortam
  }

  // --- Paylaşılan doku ve malzeme havuzu ---------------------------------
  private paylasimliDoku(parser: GLTFParser, i: number): Promise<Texture> | null {
    const tanim = parser.json.textures[i]
    const ek = tanim?.extensions?.EXT_texture_webp
    if (!ek) return null
    const kaynak = parser.json.images[ek.source]
    if (!kaynak?.uri) return parser.loadTextureImage(i, ek.source, parser.textureLoader)
    const url = new URL(kaynak.uri, new URL(parser.options.path, location.href)).href
    let kume = this.parserDokulari.get(parser)
    if (!kume) this.parserDokulari.set(parser, kume = new Set())
    let d = this.dokular.get(url)
    if (!d) {
      d = { vaat: parser.loadTextureImage(i, ek.source, parser.textureLoader), ref: 0 }
      this.dokular.set(url, d)
      d.vaat.catch(() => {})
    }
    kume.add(url)
    return d.vaat
  }

  /** Referans yalnız başarılı model yüklemesinde artar. Uçuşta yükleme varken silme ertelenir (süpürme). */
  private dokuBirak(url: string) {
    const d = this.dokular.get(url)
    if (d) d.ref--
    if (!this.ucustaki) this.supur()
  }

  private supur() {
    for (const [url, d] of this.dokular) {
      if (d.ref > 0) continue
      this.dokular.delete(url)
      void d.vaat.then(t => t.dispose(), () => {})
    }
  }

  private malzemeBirak(imza: string) {
    const e = this.malzemeler.get(imza)
    if (!e || --e.ref > 0) return
    this.malzemeler.delete(imza)
    e.m.dispose()
  }

  private async tekYukle(url: string): Promise<Model> {
    this.ucustaki++
    try {
      const gltf = await this.yukleyici.loadAsync(url)
      const kume = [...(this.parserDokulari.get(gltf.parser) ?? [])]
      for (const u of kume) this.dokular.get(u)!.ref++
      const imzalar: string[] = []
      for (const mesh of meshler(gltf.scene)) {
        const yeni = malzemeListesi(mesh).map((m) => {
          const s = m as MeshStandardMaterial
          if (s.alphaTest > 0) s.alphaToCoverage = true
          const imza = malzemeImzasi(m)
          let e = this.malzemeler.get(imza)
          if (!e) this.malzemeler.set(imza, e = { m, ref: 0 })
          else if (e.m !== m) m.dispose() // kopya malzeme; dokuları havuzda kalır
          if (!imzalar.includes(imza)) {
            imzalar.push(imza)
            e.ref++
          }
          return e.m
        })
        mesh.material = Array.isArray(mesh.material) ? yeni : yeni[0]!
      }
      return { gltf, dokular: kume, malzemeler: imzalar }
    }
    finally {
      // Başarısız yüklemenin referanssız dokuları uçuş bitince süpürülür.
      if (--this.ucustaki === 0) this.supur()
    }
  }

  private async yerAl(): Promise<void> {
    if (this.esZamanli >= ES_ZAMANLI) await new Promise<void>(r => this.bekleyenler.push(r))
    this.esZamanli++
  }

  private yerBirak() {
    this.esZamanli--
    this.bekleyenler.shift()?.()
  }

  /** Sınırlı yeniden deneme. Başarısızlık kartı "eksik" yapar; başka yüz konmaz. */
  private yukle(url: string, oncelikli = false): Promise<Model> {
    let v = this.modeller.get(url)
    if (!v) {
      v = (async () => {
        if (!oncelikli) await this.yerAl()
        try {
          return await this.denemeli(url)
        }
        finally {
          if (!oncelikli) this.yerBirak()
        }
      })()
      this.modeller.set(url, v)
      const kayit = v
      v.catch(() => { if (this.modeller.get(url) === kayit) this.modeller.delete(url) })
    }
    return v
  }

  private async denemeli(url: string): Promise<Model> {
    let son: unknown
    for (let deneme = 0; deneme <= DENEME_BEKLEME_MS.length; deneme++) {
      if (deneme) await bekle(DENEME_BEKLEME_MS[deneme - 1]!)
      try {
        return await this.tekYukle(url)
      }
      catch (e) {
        son = e
      }
    }
    throw son
  }

  private modelBirak(url: string) {
    const v = this.modeller.get(url)
    if (!v) return
    this.modeller.delete(url)
    void v.then((m) => {
      for (const mesh of meshler(m.gltf.scene)) mesh.geometry.dispose()
      for (const u of m.dokular) this.dokuBirak(u)
      for (const i of m.malzemeler) this.malzemeBirak(i)
    }, () => {})
  }

  /** Yakın modeller: en son kullanılan YAKIN_SINIRI kadarı tutulur; açık olan ve kendi gizli yüzün atılmaz. */
  private yakinKullan(url: string) {
    this.yakinSirasi = [...this.yakinSirasi.filter(u => u !== url), url]
    while (this.yakinSirasi.length > YAKIN_SINIRI + (this.kendiYakin ? 1 : 0)) {
      const atilacak = this.yakinSirasi.find(u => u !== this.odakUrl && u !== this.kendiYakin && u !== url)
      if (!atilacak) break
      this.yakinSirasi = this.yakinSirasi.filter(u => u !== atilacak)
      this.modelBirak(atilacak)
    }
  }

  /** Tabla hazır olduktan sonra düşük öncelikle kendi gizli yüzünün yakın modelini hazırlar. */
  onYukle(url: string | null) {
    if (this.kendiYakin && this.kendiYakin !== url) {
      const eski = this.kendiYakin
      this.kendiYakin = ''
      if (eski !== this.odakUrl) {
        this.yakinSirasi = this.yakinSirasi.filter(u => u !== eski)
        this.modelBirak(eski)
      }
    }
    if (!url) return
    this.kendiYakin = url
    this.yakinKullan(url)
    void this.yukle(url).catch(() => {})
  }

  // --- Tabla -------------------------------------------------------------
  /** Yeni el için yuvaları kurar. Aynı kart listesi için tekrar kurmaz. */
  async tablaKur(kartlar: SahneKart[], zorla = false): Promise<void> {
    const anahtar = kartlar.map(k => k.id).join(',')
    if (anahtar === this.anahtar && !zorla) return
    this.anahtar = anahtar
    this.sonKartlar = kartlar
    // Kurulum boyunca ortak dokular süpürülmez (önceki elden kalanlar yeni elde yeniden kullanılır).
    this.ucustaki++
    // Tüm tabla istekleri tabla sırasıyla, aynı öncelikle kuyruğa girer.
    const vaatler = kartlar.map(k => this.yukle(k.tabla).catch(() => null))
    this.tablayiTemizle()
    // Önceki elin tabla modelleri bırakılır; yeni el uçuştayken ortak dokular süpürülmez.
    const gerekli = new Set(kartlar.map(k => k.tabla))
    for (const u of this.yuvalarinUrlleri()) if (!gerekli.has(u)) this.modelBirak(u)
    this.yuvalar = kartlar.map((k) => {
      const mentese = new Group()
      const bust = new Group()
      bust.position.set(0, 0.01, KART.d / 2 + 0.005)
      mentese.add(bust)
      this.izgara.add(mentese)
      return { id: k.id, mentese, bust, bustOlcek: 1, hedef: 0, ilerleme: 0, eksik: false, parcalar: [] }
    })
    const yuvalar = this.yuvalar
    // Yavaş ağda büstler geldikçe görünür (geliş sırası ağdan; hiçbir kart öncelikli değil).
    vaatler.forEach((v, i) => void v.then((model) => {
      if (!model || this.yuvalar !== yuvalar) return
      this.bustYerlestir(yuvalar[i]!, model)
      this.cizimIste()
    }))
    this.kartMesh.count = this.sembolMesh.count = this.golgeMesh.count = this.yuvalar.length
    this.yerlestir()
    this.cizimIste()
    const modeller = await Promise.all(vaatler)
    if (--this.ucustaki === 0) this.supur()
    if (this.yuvalar !== yuvalar || !this.calisiyor) return
    yuvalar.forEach((y, i) => { y.eksik = !modeller[i] })
    // Hepsi gelince aynı malzemeli parçalar toplanır.
    this.yigilmisKur()
    this.kutulariBildir()
    this.cizimIste()
  }

  private bustYerlestir(y: Yuva, model: Model) {
    if (y.bust.children.length) return
    const govde = model.gltf.scene.clone()
    const boyut = new Box3().setFromObject(govde).getSize(new Vector3())
    y.bustOlcek = Math.min((KART.w * 0.96) / boyut.x, (KART.h * 0.94) / boyut.y)
    y.bust.add(govde)
    y.bust.scale.setScalar(y.bustOlcek)
  }

  /** Yüklenemeyen kartları yeniden dener. */
  async tekrarYukle(): Promise<void> {
    if (!this.yuvalar.some(y => y.eksik)) return
    await this.tablaKur(this.sonKartlar, true)
  }

  private yuvalarinUrlleri(): string[] {
    return [...this.modeller.keys()].filter(u => /-tabla\.glb/.test(u))
  }

  private tablayiTemizle() {
    for (const y of this.yuvalar) this.izgara.remove(y.mentese)
    for (const b of this.batchler) {
      this.sahne.remove(b)
      b.dispose()
    }
    this.batchler = []
    this.yuvalar = []
  }

  /** Aynı malzemeyi kullanan parçaları tek BatchedMesh'te toplar: 20 büst ≈ tekil malzeme sayısı kadar çizim çağrısı. */
  private yigilmisKur() {
    const gruplar = new Map<string, { malzeme: Material, ogeler: { yuva: Yuva, mesh: Mesh, geo: BufferGeometry }[] }>()
    for (const yuva of this.yuvalar) {
      for (const mesh of meshler(yuva.bust)) {
        mesh.visible = false // dönüşüm hiyerarşisi kalır, çizim BatchedMesh ile
        if (Array.isArray(mesh.material)) continue
        const geo = duzGeometri(mesh.geometry)
        const anahtar = mesh.material.uuid + '/' + nitelikImzasi(geo)
        let g = gruplar.get(anahtar)
        if (!g) gruplar.set(anahtar, g = { malzeme: mesh.material, ogeler: [] })
        g.ogeler.push({ yuva, mesh, geo })
      }
    }
    for (const g of gruplar.values()) {
      const kose = g.ogeler.reduce((t, o) => t + o.geo.getAttribute('position').count, 0)
      const indis = g.ogeler.reduce((t, o) => t + o.geo.getIndex()!.count, 0)
      const batch = new BatchedMesh(g.ogeler.length, kose, indis, g.malzeme)
      batch.frustumCulled = false
      batch.perObjectFrustumCulled = false
      for (const o of g.ogeler) {
        const kimlik = batch.addInstance(batch.addGeometry(o.geo))
        o.geo.dispose()
        o.mesh.geometry.dispose() // kademeli gösterimde GPU'ya çıkan kopya bırakılır; veri bellekte kalır
        o.yuva.parcalar.push({ batch, kimlik, mesh: o.mesh })
      }
      this.batchler.push(batch)
      this.sahne.add(batch)
    }
  }

  /** Görünmez hiyerarşideki dünya matrislerini örneklere aktarır. */
  private matrisleriEsle() {
    this.sahne.updateMatrixWorld()
    const m = new Matrix4()
    const kayma = new Matrix4().makeTranslation(0, KART.h / 2, 0)
    this.yuvalar.forEach((y, i) => {
      this.kartMesh.setMatrixAt(i, m.multiplyMatrices(y.mentese.matrixWorld, kayma))
      for (const p of y.parcalar) p.batch.setMatrixAt(p.kimlik, p.mesh.matrixWorld)
    })
    this.kartMesh.instanceMatrix.needsUpdate = true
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
      this.odakUrl = ''
      this.cizimIste()
      return
    }
    this.odakAcik = true
    this.odakUrl = kart.yakin
    this.odakDonus = this.odakHedef = 0
    this.yakinKullan(kart.yakin)
    const model = await this.yukle(kart.yakin, true).catch(() => null)
    if (istek !== this.odakIstegi || !model) return
    this.odakKok.add(model.gltf.scene.clone())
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

  // --- Döngü, görünürlük ve bağlam kaybı -----------------------------------
  private dongu = () => {
    if (!this.calisiyor || this.gizli || this.baglam !== 'hazir') return
    this.kare = requestAnimationFrame(this.dongu)
    if (this.odakAcik) {
      if (Math.abs(this.odakHedef - this.odakDonus) > 1e-4) {
        this.odakDonus += (this.odakHedef - this.odakDonus) * (this.azaltilmisHareket ? 1 : 0.35)
        this.odakKok.rotation.y = this.odakDonus
        this.kirli = true
      }
      if (!this.kirli) return
      this.kirli = false
      this.kareSayisi++
      this.renderer.render(this.odakSahne, this.odakKamera)
      return
    }
    if (this.animasyonuUygula()) this.kirli = true
    if (!this.kirli) {
      this.onceki = performance.now()
      return // boşta çizim yok
    }
    this.kirli = false
    this.matrisleriEsle()
    this.kareSayisi++
    this.renderer.render(this.sahne, this.kamera)
  }

  private baslat() {
    cancelAnimationFrame(this.kare)
    this.onceki = performance.now()
    this.kirli = true
    this.dongu()
  }

  /** Gizli sekmede kare döngüsü tamamen durur; dönüşte bir kez çizilir. */
  private gorunurluk = () => {
    this.gizli = document.visibilityState === 'hidden'
    if (this.gizli) cancelAnimationFrame(this.kare)
    else if (this.calisiyor) this.baslat()
  }

  private baglamKayboldu = (e: Event) => {
    e.preventDefault() // geri gelmesine izin ver
    this.baglam = 'kayip'
    this.kayipSayisi++
    cancelAnimationFrame(this.kare)
    this.onBaglam('kayip')
  }

  /** three.js geometri ve dokuları yeniden yükler; yalnız GPU'da üretilen ortam haritası yeniden kurulur. */
  private baglamGeldi = () => {
    this.ortam?.dispose()
    this.ortamKur()
    this.ortamUygula()
    this.baglam = 'hazir'
    this.onBaglam('hazir')
    this.boyutla()
    if (this.calisiyor && !this.gizli) this.baslat()
  }

  /** Test ve ölçüm: bağlam kaybı ve geri gelişini tetikler (WEBGL_lose_context). */
  baglamKaybiDene(ms = 400) {
    const ek = this.renderer.getContext().getExtension('WEBGL_lose_context')
    if (!ek) return false
    ek.loseContext()
    setTimeout(() => ek.restoreContext(), ms)
    return true
  }

  /** Test ve ölçüm: bekleyen animasyon var mı? */
  get hareketli(): boolean {
    return this.yuvalar.some(y => y.ilerleme !== y.hedef)
  }

  get bilgi() {
    const i = this.renderer.info
    const ek = (ad: string) => this.renderer.extensions.has(ad)
    return {
      cagri: i.render.calls, ucgen: i.render.triangles, yerlesim: this.yerlesim,
      geometri: i.memory.geometries, doku: i.memory.textures, program: i.programs?.length ?? 0,
      kareSayisi: this.kareSayisi, baglam: this.baglam, kayipSayisi: this.kayipSayisi,
      dokuHavuzu: this.dokular.size, malzemeHavuzu: this.malzemeler.size, model: this.modeller.size, yakin: this.yakinSirasi.length,
      batch: this.batchler.length, cozucuMs: +this.cozucuMs.toFixed(1), dpr: this.renderer.getPixelRatio(),
      sikistirilmisDoku: { astc: ek('WEBGL_compressed_texture_astc'), etc: ek('WEBGL_compressed_texture_etc'), s3tc: ek('WEBGL_compressed_texture_s3tc'), bptc: ek('EXT_texture_compression_bptc') },
      eksik: this.yuvalar.filter(y => y.eksik).map(y => y.id),
      gorunenBust: this.yuvalar.filter(y => y.bust.children.length).length
    }
  }

  dispose() {
    this.calisiyor = false
    cancelAnimationFrame(this.kare)
    document.removeEventListener('visibilitychange', this.gorunurluk)
    this.tuval.removeEventListener('webglcontextlost', this.baglamKayboldu)
    this.tuval.removeEventListener('webglcontextrestored', this.baglamGeldi)
    this.tablayiTemizle()
    for (const u of [...this.modeller.keys()]) this.modelBirak(u)
    for (const o of [this.kartGeo, this.kartMat, this.sembol, this.golge, this.sembolMesh.geometry, this.golgeMesh.geometry,
      this.sembolMesh.material as Material, this.golgeMesh.material as Material, this.arkaPlan.geometry, this.arkaPlan.material as Material]) o.dispose()
    this.ortam?.dispose()
    this.renderer.dispose()
  }
}
