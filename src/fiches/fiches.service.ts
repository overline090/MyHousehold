import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { readFile } from 'node:fs/promises';
import QRCode from 'qrcode';
import { ClockService } from '../common/clock/clock.service';
import { AppException } from '../common/errors/app.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../common/prisma/prisma.service';
import { NetworkService } from '../network/network.service';
import { PluginsService } from '../plugins/plugins.service';
import { StockImagesService } from '../stock/images.service';
import { todayIn } from '../tasks/recurrence';
import { cleDeFiche, cleValide, nouveauSlug } from './cle';
import {
  articlesCites,
  contenuDeDepart,
  contenuSchema,
  estMedicale,
  imagesCitees,
  lireContenu,
  texteWifi,
  tousLesBlocs,
  type Contenu,
} from './contenu';
import { FichesImagesService } from './fiches-images.service';

const FICHE = {
  id: true,
  slug: true,
  name: true,
  icon: true,
  color: true,
  draft: true,
  published: true,
  publishedAt: true,
  keyGeneration: true,
  scanCount: true,
  lastScanAt: true,
  position: true,
  updatedAt: true,
} satisfies Prisma.FicheSelect;

type FicheRow = Prisma.FicheGetPayload<{ select: typeof FICHE }>;

/** Un article du stock tel que le voit un visiteur : de quoi savoir s'il y en a, et ce qu'en dit le foyer. */
export interface ArticleVisible {
  id: string;
  nom: string;
  icone: string | null;
  couleur: string | null;
  image: string | null;
  quantite: number;
  minimum: number | null;
  perime: string | null;
  etat: 'ok' | 'bientot' | 'perime' | 'vide';
  detail: string | null;
  lien: string | null;
}

/** Ce qu'il faut, en plus du contenu, pour dessiner une fiche : le stock dont elle parle, ses QR codes Wi-Fi. */
export interface Rendu {
  articles: Record<string, ArticleVisible>;
  wifi: Record<string, string>;
  medicale: boolean;
}

const JOURS_AVANT_PEREMPTION = 15;

/** Le même code, écrit en UPC-A (12 chiffres) ou en EAN-13 (un zéro devant). */
export function variantesDuCode(code: string): string[] {
  const c = code.trim();
  if (/^\d{12}$/.test(c)) return [c, `0${c}`];
  if (/^0\d{12}$/.test(c)) return [c, c.slice(1)];
  return [c];
}

/**
 * Le plugin Fiches : des petites pages ouvertes en scannant un QR code.
 * Elles se composent ici (brouillon, aperçu, publication) et se lisent
 * sans compte, avec la clé que porte le QR code.
 */
@Injectable()
export class FichesService {
  private readonly secret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: ClockService,
    private readonly images: FichesImagesService,
    private readonly stockImages: StockImagesService,
    private readonly network: NetworkService,
    private readonly plugins: PluginsService,
    config: ConfigService,
  ) {
    this.secret = config.getOrThrow<string>('MH_ENCRYPTION_KEY');
  }

  private async foyer() {
    return this.prisma.household.findFirstOrThrow({
      where: { deletedAt: null },
      select: { id: true, name: true, timezone: true, plugins: true },
    });
  }

  private resume(f: FicheRow) {
    const brouillon = lireContenu(f.draft);
    const types = [...new Set(tousLesBlocs(brouillon).map((b) => b.type))];
    return {
      id: f.id,
      nom: f.name,
      icone: f.icon,
      couleur: f.color,
      publiee: f.published !== null,
      modifiee: f.published === null || JSON.stringify(f.published) !== JSON.stringify(f.draft),
      publieeLe: f.publishedAt,
      pages: brouillon.pages.length,
      blocs: types,
      scans: f.scanCount,
      dernierScan: f.lastScanAt,
      position: f.position,
    };
  }

  // ── Côté foyer ────────────────────────────────────────────────────────

  async list() {
    const foyer = await this.foyer();
    const rows = await this.prisma.fiche.findMany({
      where: { householdId: foyer.id, deletedAt: null },
      select: FICHE,
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map((f) => this.resume(f));
  }

  async get(id: string) {
    const f = await this.require(id);
    return { ...this.resume(f), brouillon: lireContenu(f.draft), publie: f.published ? lireContenu(f.published) : null };
  }

  async require(id: string): Promise<FicheRow> {
    const foyer = await this.foyer();
    const f = await this.prisma.fiche.findFirst({ where: { id, householdId: foyer.id, deletedAt: null }, select: FICHE });
    if (!f) throw AppException.notFound("Cette fiche n'existe pas.");
    return f;
  }

  async create(dto: { nom: string; icone?: string | null; couleur?: string | null; modele?: 'vide' | 'pharmacie' }) {
    const foyer = await this.foyer();
    let tableau: string | null = null;
    if (dto.modele === 'pharmacie' && (foyer.plugins as Record<string, boolean>)?.stock) {
      // Le tableau de la pharmacie s'il y en a un, sinon le premier.
      const tous = await this.prisma.stockBoard.findMany({
        where: { householdId: foyer.id, deletedAt: null },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, name: true, icon: true },
      });
      const pharmacie = tous.find((t) => /pharma|médic|medic|santé|sante/i.test(t.name) || ['medicament', 'pilule'].includes(t.icon ?? ''));
      tableau = (pharmacie ?? tous[0])?.id ?? null;
    }
    const contenu = contenuDeDepart(dto.modele ?? 'vide', tableau);
    const dernier = await this.prisma.fiche.aggregate({ where: { householdId: foyer.id, deletedAt: null }, _max: { position: true } });
    const f = await this.prisma.fiche.create({
      data: {
        householdId: foyer.id,
        slug: await this.slugLibre(),
        name: dto.nom.trim(),
        icon: dto.icone ?? null,
        color: dto.couleur ?? null,
        draft: contenu,
        position: (dernier._max.position ?? -1) + 1,
      },
      select: FICHE,
    });
    return this.get(f.id);
  }

  private async slugLibre(): Promise<string> {
    for (;;) {
      const slug = nouveauSlug();
      if (!(await this.prisma.fiche.findUnique({ where: { slug }, select: { id: true } }))) return slug;
    }
  }

  async update(id: string, dto: { nom?: string; icone?: string | null; couleur?: string | null; brouillon?: unknown; position?: number }) {
    await this.require(id);
    let brouillon: Contenu | undefined;
    if (dto.brouillon !== undefined) brouillon = this.valider(dto.brouillon);
    await this.prisma.fiche.update({
      where: { id },
      data: {
        name: dto.nom?.trim(),
        icon: dto.icone,
        color: dto.couleur,
        position: dto.position,
        draft: brouillon,
      },
    });
    return this.get(id);
  }

  valider(brut: unknown): Contenu {
    const r = contenuSchema.safeParse(brut);
    if (!r.success) {
      throw AppException.badRequest(ErrorCode.VALIDATION_FAILED, 'Le contenu de la fiche n’est pas valide.', { problemes: r.error.issues.slice(0, 5) });
    }
    return r.data;
  }

  async publish(id: string) {
    const f = await this.require(id);
    const contenu = lireContenu(f.draft);
    await this.prisma.fiche.update({
      where: { id },
      data: { published: contenu, publishedAt: this.clock.now() },
    });
    await this.images.garderSeulement(id, imagesCitees(contenu));
    return this.get(id);
  }

  async remove(id: string) {
    await this.require(id);
    await this.prisma.fiche.update({ where: { id }, data: { deletedAt: this.clock.now() } });
    await this.images.removeAll(id);
  }

  async nouvelleCle(id: string) {
    await this.require(id);
    await this.prisma.fiche.update({ where: { id }, data: { keyGeneration: { increment: 1 } } });
    return this.qr(id);
  }

  /** Le lien du QR code et son dessin. `local` : il ne marche que sur le réseau de la maison. */
  async qr(id: string) {
    const f = await this.require(id);
    const base = this.network.baseDesFiches();
    const lien = `${base.url}/f/${f.slug}#${cleDeFiche(this.secret, f.id, f.keyGeneration)}`;
    const svg = await QRCode.toString(lien, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
    return { lien, svg, local: base.local, base: base.url };
  }

  async ajouterImage(id: string, donnees: Buffer) {
    await this.require(id);
    return { image: await this.images.store(id, donnees) };
  }

  async image(id: string, nom: string): Promise<Buffer> {
    await this.require(id);
    const donnees = await this.images.read(id, nom);
    if (!donnees) throw AppException.notFound("Cette image n'existe pas.");
    return donnees;
  }

  /** L'aperçu de l'éditeur : le même rendu que les visiteurs, sur le brouillon envoyé. */
  async apercu(brut: unknown): Promise<Rendu> {
    return this.rendu(this.valider(brut));
  }

  async scanApercu(tableau: string, code: string) {
    const foyer = await this.foyer();
    return { article: await this.chercher(foyer, tableau, code) };
  }

  // ── Côté visiteur ─────────────────────────────────────────────────────

  /**
   * La fiche publiée, pour qui a la clé. Toutes les raisons de ne pas
   * l'ouvrir — fiche inconnue, effacée, pas publiée, mauvaise clé,
   * plugin coupé — répondent pareil : rien ne dit qu'une fiche existe.
   */
  private async publiee(slug: string, cle: unknown) {
    const introuvable = () => AppException.notFound('Scannez le QR code.');
    if (!/^[a-z0-9]{6,20}$/.test(slug)) throw introuvable();
    const foyer = await this.foyer();
    if ((foyer.plugins as Record<string, boolean>)?.fiches !== true) throw introuvable();
    const f = await this.prisma.fiche.findFirst({ where: { slug, householdId: foyer.id, deletedAt: null }, select: FICHE });
    if (!f || f.published === null || !cleValide(this.secret, f.id, f.keyGeneration, cle)) throw introuvable();
    return { foyer, f, contenu: lireContenu(f.published) };
  }

  async lire(slug: string, cle: unknown) {
    const { foyer, f, contenu } = await this.publiee(slug, cle);
    await this.prisma.fiche.update({ where: { id: f.id }, data: { scanCount: { increment: 1 }, lastScanAt: this.clock.now() } });
    return {
      foyer: foyer.name,
      nom: f.name,
      icone: f.icon,
      couleur: f.color,
      contenu,
      images: await this.images.dataUrls(f.id, imagesCitees(contenu)),
      ...(await this.rendu(contenu)),
    };
  }

  async scanPublic(slug: string, cle: unknown, blocId: string, code: string) {
    const { foyer, contenu } = await this.publiee(slug, cle);
    const bloc = tousLesBlocs(contenu).find((b) => b.id === blocId);
    if (!bloc || bloc.type !== 'scanner' || !bloc.tableau) return { article: null };
    return { article: await this.chercher(foyer, bloc.tableau, code) };
  }

  // ── Le stock, vu d'une fiche ──────────────────────────────────────────

  private stockActif(foyer: { plugins: Prisma.JsonValue }): boolean {
    return (foyer.plugins as Record<string, boolean>)?.stock === true;
  }

  private async rendu(contenu: Contenu): Promise<Rendu> {
    const foyer = await this.foyer();
    const wifi: Record<string, string> = {};
    for (const b of tousLesBlocs(contenu)) {
      if (b.type === 'wifi' && b.reseau) {
        wifi[b.id] = await QRCode.toString(texteWifi(b.reseau, b.motDePasse, b.securite), { type: 'svg', margin: 0 });
      }
    }
    const articles: Record<string, ArticleVisible> = {};
    const ids = articlesCites(contenu);
    if (ids.length > 0 && this.stockActif(foyer)) {
      const rows = await this.prisma.stockItem.findMany({
        where: { id: { in: ids }, deletedAt: null, board: { householdId: foyer.id, deletedAt: null } },
      });
      const aujourdHui = todayIn(foyer.timezone, this.clock.now());
      for (const r of rows) articles[r.id] = await this.visible(r, aujourdHui);
    }
    return { articles, wifi, medicale: estMedicale(contenu) };
  }

  private async chercher(foyer: { id: string; timezone: string; plugins: Prisma.JsonValue }, tableau: string, code: string) {
    const propre = code.trim().slice(0, 100);
    if (!propre || !this.stockActif(foyer)) return null;
    const r = await this.prisma.stockItem.findFirst({
      where: { boardId: tableau, barcode: { in: variantesDuCode(propre) }, deletedAt: null, board: { householdId: foyer.id, deletedAt: null } },
    });
    return r ? this.visible(r, todayIn(foyer.timezone, this.clock.now())) : null;
  }

  private async visible(
    r: { id: string; name: string; icon: string | null; color: string | null; imagePath: string | null; quantity: number; minimum: number | null; expiresOn: Date | null; detail: string | null; link: string | null },
    aujourdHui: string,
  ): Promise<ArticleVisible> {
    const perime = r.expiresOn ? r.expiresOn.toISOString().slice(0, 10) : null;
    const limite = new Date(`${aujourdHui}T00:00:00Z`);
    limite.setUTCDate(limite.getUTCDate() + JOURS_AVANT_PEREMPTION);
    let image: string | null = null;
    if (r.imagePath) {
      const donnees = await readFile(this.stockImages.absolu(r.imagePath)).catch(() => null);
      if (donnees) image = `data:image/webp;base64,${donnees.toString('base64')}`;
    }
    const etat: ArticleVisible['etat'] =
      r.quantity <= 0 ? 'vide' : perime && perime < aujourdHui ? 'perime' : perime && perime <= limite.toISOString().slice(0, 10) ? 'bientot' : 'ok';
    return {
      id: r.id,
      nom: r.name,
      icone: r.icon,
      couleur: r.color,
      image,
      quantite: r.quantity,
      minimum: r.minimum,
      perime,
      etat,
      detail: r.detail,
      lien: r.link,
    };
  }

  /** Le plugin, pour les routes du foyer. */
  actif() {
    return this.plugins.assertEnabled('fiches');
  }
}
