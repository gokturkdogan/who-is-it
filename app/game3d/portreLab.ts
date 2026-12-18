import {
  ACESFilmicToneMapping, Color, DirectionalLight, Group, HemisphereLight, InstancedMesh, MathUtils, Matrix4,
  MeshStandardMaterial, OrthographicCamera, PlaneGeometry, PMREMGenerator, Scene,
  SRGBColorSpace, Texture, Vector2, WebGLRenderer
} from 'three'
import type { Material, Mesh, Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export type LabKipi = 'tek' | 'yuva'
export type Lod = 'tabla' | 'yakin'

export interface LabOlcum {
  kip: LabKipi
  kare: number
  kareOrtMs: number
  kareP95Ms: number
  cizimOrtMs: number
  cizimCagrisi: number
  ucgen: number
  geometri: number
  doku: number
  program: number
  modelBayt: number
  modelDosya: number
  renderer: string
  piksel: [number, number]
  pikselOrani: number
}

const DONUS_SINIRI = MathUtils.degToRad(35)
const KART = { genislik: 0.5, yukseklik: 0.625 }
const SUTUN = 4
const SATIR = 5
const MODEL_YOLU = '/lab-modeller/'

/** Faz 01 portre deneyi. Tek WebGL2 renderer, ortografik kamera, isteğe bağlı çizim. */
export class PortreLab {
  private readonly renderer: WebGLRenderer
  private readonly sahne = new Scene()
  private readonly kamera = new OrthographicCamera()
  private readonly kok = new Group()
  private readonly yukleyici = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  private readonly onbellek = new Map<string, Promise<GLTF>>()
  private readonly kartGeometri = new PlaneGeometry(KART.genislik * 0.94, KART.yukseklik * 0.94)
  private readonly kartMalzeme = new MeshStandardMaterial({ color: new Color('#FFF5E1'), roughness: 0.95 })
  private ortam: Texture | null = null
  private kip: LabKipi = 'tek'
  private kirli = true
  private calisiyor = true
  private donus = 0
  private hedefDonus = 0
  private surukle: { x: number, donus: number } | null = null
  private kareIstegi = 0

  constructor(private readonly tuval: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas: tuval, antialias: true, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.0
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.sahne.background = new Color('#103D40')

    const pmrem = new PMREMGenerator(this.renderer)
    this.ortam = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    this.sahne.environment = this.ortam
    this.sahne.environmentIntensity = 0.35

    // Yumuşak ana ve dolgu ışığı, sıcak atölye tonu.
    this.sahne.add(new HemisphereLight(0xfff5e1, 0x103d40, 0.7))
    const ana = new DirectionalLight(0xfff1dc, 2.1)
    ana.position.set(-0.6, 0.9, 1.2)
    const dolgu = new DirectionalLight(0xdbe8ff, 0.7)
    dolgu.position.set(0.9, 0.3, 1.0)
    const arka = new DirectionalLight(0xffffff, 0.9)
    arka.position.set(0.2, 1.0, -1.0)
    this.sahne.add(ana, dolgu, arka, this.kok)

    tuval.addEventListener('pointerdown', this.basildi)
    tuval.addEventListener('pointermove', this.surukleniyor)
    tuval.addEventListener('pointerup', this.birakildi)
    tuval.addEventListener('pointercancel', this.birakildi)
    this.boyutla()
    this.dongu()
  }

  get bilgi() {
    const gl = this.renderer.getContext()
    const uzanti = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      webgl2: this.renderer.capabilities.isWebGL2,
      renderer: uzanti ? String(gl.getParameter(uzanti.UNMASKED_RENDERER_WEBGL)) : 'bilinmiyor'
    }
  }

  boyutla() {
    const { clientWidth: w, clientHeight: h } = this.tuval
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.kamerayiKur()
    this.cizimIste()
  }

  private kamerayiKur() {
    const { clientWidth: w, clientHeight: h } = this.tuval
    const oran = w / Math.max(h, 1)
    let gen: number, yuk: number, merkezY: number
    if (this.kip === 'tek') {
      yuk = 0.62
      gen = Math.max(yuk * oran, 0.42)
      yuk = gen / oran
      merkezY = 0.24
    } else {
      gen = SUTUN * KART.genislik
      yuk = SATIR * KART.yukseklik
      if (gen / yuk > oran) yuk = gen / oran
      else gen = yuk * oran
      merkezY = 0
    }
    Object.assign(this.kamera, { left: -gen / 2, right: gen / 2, top: merkezY + yuk / 2, bottom: merkezY - yuk / 2, near: -5, far: 5 })
    this.kamera.position.set(0, 0, 2)
    this.kamera.updateProjectionMatrix()
  }

  private modelYukle(id: string, lod: Lod): Promise<GLTF> {
    // Katalog kimlikleri (kNNNN) üretim yolundan, deneme büstleri lab yolundan.
    const url = /^k\d{4}$/.test(id) ? `/modeller/v1/${id}-${lod}.glb` : `${MODEL_YOLU}${id}-${lod}.glb`
    let vaat = this.onbellek.get(url)
    if (!vaat) {
      vaat = this.yukleyici.loadAsync(url).then((gltf) => {
        gltf.scene.traverse((o) => {
          const m = (o as Mesh).material as MeshStandardMaterial | undefined
          if (m && m.alphaTest > 0) m.alphaToCoverage = true // saç kenarları MSAA ile yumuşar
        })
        return gltf
      })
      this.onbellek.set(url, vaat)
    }
    return vaat
  }

  private kokuTemizle() {
    for (const c of [...this.kok.children]) this.kok.remove(c)
  }

  async tekGoster(id: string) {
    const gltf = await this.modelYukle(id, 'yakin')
    this.kip = 'tek'
    this.kokuTemizle()
    this.kok.add(gltf.scene.clone())
    this.donus = this.hedefDonus = 0
    this.kok.rotation.y = 0
    this.kamerayiKur()
    this.cizimIste()
  }

  /** Yük denemesi: aynı modelleri 20 yuvada tekrar kullanır. Nihai 20'li seçim değildir. */
  async yuvaGoster(idler: string[], lod: Lod = 'tabla', aciDerece = 0) {
    const sahneler = await Promise.all(idler.map(id => this.modelYukle(id, lod)))
    this.kip = 'yuva'
    this.kokuTemizle()
    this.kok.rotation.y = 0
    const kartlar = new InstancedMesh(this.kartGeometri, this.kartMalzeme, SUTUN * SATIR)
    const m = new Matrix4()
    for (let i = 0; i < SUTUN * SATIR; i++) {
      const x = (i % SUTUN - (SUTUN - 1) / 2) * KART.genislik
      const y = ((SATIR - 1) / 2 - Math.floor(i / SUTUN)) * KART.yukseklik
      m.makeTranslation(x, y, -0.3)
      kartlar.setMatrixAt(i, m)
      const kaynak = sahneler[i % sahneler.length]
      if (!kaynak) continue
      const bust = kaynak.scene.clone() // geometri ve malzeme paylaşılır
      bust.scale.setScalar(0.9)
      bust.position.set(x, y - KART.yukseklik / 2 + 0.03, 0)
      bust.rotation.y = MathUtils.degToRad(aciDerece)
      this.kok.add(bust)
    }
    this.kok.add(kartlar)
    this.kamerayiKur()
    this.cizimIste()
  }

  cizimIste() {
    this.kirli = true
  }

  private dongu = () => {
    if (!this.calisiyor) return
    this.kareIstegi = requestAnimationFrame(this.dongu)
    if (Math.abs(this.hedefDonus - this.donus) > 1e-4) {
      this.donus += (this.hedefDonus - this.donus) * 0.35
      this.kok.rotation.y = this.donus
      this.kirli = true
    }
    if (!this.kirli) return // boşta çizim yok
    this.kirli = false
    this.renderer.render(this.sahne, this.kamera)
  }

  private basildi = (e: PointerEvent) => {
    if (this.kip !== 'tek') return
    this.tuval.setPointerCapture(e.pointerId)
    this.surukle = { x: e.clientX, donus: this.hedefDonus }
  }

  private surukleniyor = (e: PointerEvent) => {
    if (!this.surukle) return
    const dx = (e.clientX - this.surukle.x) / Math.max(this.tuval.clientWidth, 1)
    this.hedefDonus = MathUtils.clamp(this.surukle.donus + dx * Math.PI, -DONUS_SINIRI, DONUS_SINIRI)
  }

  private birakildi = () => {
    this.surukle = null
  }

  /** Klavye ve test için: derece cinsinden döndür, ±35° ile sınırlı. */
  dondur(derece: number) {
    this.hedefDonus = this.donus = MathUtils.clamp(MathUtils.degToRad(derece), -DONUS_SINIRI, DONUS_SINIRI)
    this.kok.rotation.y = this.donus
    this.cizimIste()
  }

  /** n kare boyunca sürekli çizer, kare aralığını ve çizim süresini ölçer. */
  async olc(n = 120): Promise<LabOlcum> {
    const gl = this.renderer.getContext()
    const araliklar: number[] = []
    const cizimler: number[] = []
    await new Promise<void>((bitti) => {
      let onceki = performance.now()
      let sayac = 0
      const adim = () => {
        const t0 = performance.now()
        this.renderer.render(this.sahne, this.kamera)
        gl.finish()
        cizimler.push(performance.now() - t0)
        const simdi = performance.now()
        if (sayac > 0) araliklar.push(simdi - onceki)
        onceki = simdi
        if (++sayac > n) bitti()
        else requestAnimationFrame(adim)
      }
      requestAnimationFrame(adim)
    })
    const sirali = [...araliklar].sort((a, b) => a - b)
    const ort = (d: number[]) => d.reduce((t, x) => t + x, 0) / Math.max(d.length, 1)
    const kaynaklar = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
    const modeller = kaynaklar.filter(k => (k.name.includes(MODEL_YOLU) || k.name.includes('/modeller/v1/')) && /\.(glb|webp|png|jpg)$/.test(k.name))
    const info = this.renderer.info
    const boyut = this.renderer.getDrawingBufferSize(new Vector2())
    return {
      kip: this.kip,
      kare: araliklar.length,
      kareOrtMs: +ort(araliklar).toFixed(2),
      kareP95Ms: +(sirali[Math.floor(sirali.length * 0.95)] ?? 0).toFixed(2),
      cizimOrtMs: +ort(cizimler).toFixed(2),
      cizimCagrisi: info.render.calls,
      ucgen: info.render.triangles,
      geometri: info.memory.geometries,
      doku: info.memory.textures,
      program: info.programs?.length ?? 0,
      modelBayt: modeller.reduce((t, k) => t + (k.encodedBodySize || k.transferSize), 0),
      modelDosya: modeller.length,
      renderer: this.bilgi.renderer,
      piksel: [boyut.x, boyut.y],
      pikselOrani: this.renderer.getPixelRatio()
    }
  }

  dispose() {
    this.calisiyor = false
    cancelAnimationFrame(this.kareIstegi)
    this.tuval.removeEventListener('pointerdown', this.basildi)
    this.tuval.removeEventListener('pointermove', this.surukleniyor)
    this.tuval.removeEventListener('pointerup', this.birakildi)
    this.tuval.removeEventListener('pointercancel', this.birakildi)
    this.kokuTemizle()
    const birakilan = new Set<Material | Texture | { dispose(): void }>()
    for (const vaat of this.onbellek.values()) {
      void vaat.then(gltf => gltf.scene.traverse((o: Object3D) => {
        const mesh = o as Mesh
        if (!mesh.isMesh) return
        mesh.geometry.dispose()
        const malzemeler = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        for (const m of malzemeler) {
          for (const deger of Object.values(m)) if (deger instanceof Texture && !birakilan.has(deger)) { birakilan.add(deger); deger.dispose() }
          if (!birakilan.has(m)) { birakilan.add(m); m.dispose() }
        }
      }))
    }
    this.onbellek.clear()
    this.kartGeometri.dispose()
    this.kartMalzeme.dispose()
    this.ortam?.dispose()
    this.renderer.dispose()
  }
}
