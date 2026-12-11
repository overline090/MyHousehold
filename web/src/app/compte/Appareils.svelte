<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { api, monAppareil } from '../../lib/session.svelte';

  /** Où mon compte est connecté, et déconnecter un appareil perdu ou prêté. */
  interface Appareil {
    id: string;
    name: string | null;
    appVersion: string | null;
    lastSeenAt: string;
  }

  interface QrDeConnexion {
    address: string;
    localAddress: string | null;
    expiresAt: string;
    qrSvg: string;
  }

  const ici = monAppareil();
  let qr = $state<QrDeConnexion | null>(null);
  let reste = $state(0);
  let connecte = $state<string | null>(null);
  let demande = $state(false);
  let appareils = $state<Appareil[] | null>(null);
  let erreur = $state<string | null>(null);

  async function charger() {
    try {
      appareils = await api<Appareil[]>('/users/me/devices');
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    }
  }

  $effect(() => {
    void charger();
  });

  /**
   * Le QR code de connexion : le téléphone qui le scanne règle l'adresse
   * du serveur et ouvre ce compte, sans mot de passe. Cinq minutes, une
   * seule fois. Tant qu'il est affiché, la liste se relit : un téléphone
   * qui arrive le fait disparaître.
   */
  async function afficherQr() {
    demande = true;
    connecte = null;
    erreur = null;
    try {
      qr = await api<QrDeConnexion>('/auth/qr', { method: 'POST' });
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    } finally {
      demande = false;
    }
  }

  $effect(() => {
    if (!qr) return;
    const fin = new Date(qr.expiresAt).getTime();
    const avant = new Map((appareils ?? []).map((a) => [a.id, a.lastSeenAt]));
    const minuteur = setInterval(async () => {
      reste = Math.max(0, Math.round((fin - Date.now()) / 1000));
      if (reste === 0) {
        qr = null;
        return;
      }
      await charger();
      const nouveau = (appareils ?? []).find((a) => a.id !== ici && avant.get(a.id) !== a.lastSeenAt && telephone(a));
      if (nouveau) {
        connecte = nouveau.name ?? 'Le téléphone';
        qr = null;
      }
    }, 3000);
    reste = Math.max(0, Math.round((fin - Date.now()) / 1000));
    return () => clearInterval(minuteur);
  });

  async function deconnecter(id: string) {
    await api(`/users/me/devices/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    await charger();
  }

  async function deconnecterLesAutres() {
    await api('/users/me/devices/disconnect-others', { method: 'POST', body: JSON.stringify({ deviceId: ici }) }).catch(() => {});
    await charger();
  }

  function ilYA(iso: string): string {
    const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
    if (minutes < 2) return 'Maintenant';
    if (minutes < 60) return `Il y a ${minutes} minutes`;
    const heures = Math.round(minutes / 60);
    if (heures < 24) return `Il y a ${heures} heure${heures > 1 ? 's' : ''}`;
    const jours = Math.round(heures / 24);
    if (jours === 1) return 'Hier';
    if (jours < 14) return `Il y a ${jours} jours`;
    return `Il y a ${Math.round(jours / 7)} semaines`;
  }

  function telephone(a: Appareil): boolean {
    return !!a.appVersion || /android|pixel|samsung|téléphone|phone/i.test(a.name ?? '');
  }
</script>

{#if erreur}<div class="encadre alerte">{erreur}</div>{/if}

<section class="carte telephone">
  <div class="texte">
    <h3>Connecter mon téléphone</h3>
    {#if qr}
      <p>Dans l’app MyHousehold, scannez ce QR code (au premier lancement, « Scanner le QR code du serveur » ; sinon menu ☰ › Serveur). L’adresse du serveur est réglée et votre compte s’ouvre, sans mot de passe.</p>
      <p class="muet detail">Adresse : {qr.address}{#if qr.localAddress} · à la maison, en secours : {qr.localAddress}{/if}</p>
      <p class="muet detail">Valable encore {Math.floor(reste / 60)} min {String(reste % 60).padStart(2, '0')} s, une seule fois. Ne le montrez à personne : il ouvre votre compte.</p>
      <button onclick={() => (qr = null)}>Masquer</button>
    {:else}
      {#if connecte}<p class="ok">{connecte} est connecté à votre compte.</p>{/if}
      <p class="muet">Un QR code à scanner avec l’app : il règle l’adresse du serveur (son nom de domaine s’il en a un) et ouvre votre compte sur le téléphone, sans retaper le mot de passe.</p>
      <button class="primaire" onclick={afficherQr} disabled={demande}>{demande ? 'Préparation…' : 'Afficher le QR code'}</button>
    {/if}
  </div>
  {#if qr}<div class="qr" aria-label="QR code de connexion">{@html qr.qrSvg}</div>{/if}
</section>

<div class="tableau" role="table" aria-label="Mes appareils">
  <div class="rang titres" role="row"><span class="c-nom">Appareil</span><span class="c-vu">Dernière activité</span><span class="c-act"></span></div>
  {#each appareils ?? [] as a (a.id)}
    <div class="rang" role="row">
      <span class="c-nom">
        <span class="icone" aria-hidden="true">{telephone(a) ? '▯' : '▭'}</span>
        <span>
          <b>{a.id === ici ? 'Ce navigateur' : (a.name ?? (a.id === 'inconnu' ? 'Sessions sans nom d’appareil' : 'Appareil'))}</b>
          <span class="muet">{a.id === ici ? (a.name ?? '') : a.appVersion ? `App ${a.appVersion}` : ''}</span>
        </span>
      </span>
      <span class="c-vu muet">{a.id === ici ? 'Maintenant' : ilYA(a.lastSeenAt)}</span>
      <span class="c-act">
        {#if a.id === ici}<span class="muet">Cet appareil</span>{:else}<button class="lien" onclick={() => deconnecter(a.id)}>Déconnecter</button>{/if}
      </span>
    </div>
  {:else}
    <p class="muet vide">{appareils ? 'Aucun appareil connecté.' : 'Chargement…'}</p>
  {/each}
</div>

<div class="bas">
  <p class="muet">Un appareil perdu ou prêté se déconnecte d’ici : il devra se reconnecter avec votre identifiant et votre mot de passe.</p>
  <button onclick={deconnecterLesAutres} disabled={!appareils || appareils.every((a) => a.id === ici)}>Déconnecter tous les autres</button>
</div>

<style>
  .telephone {
    display: flex;
    gap: 20px;
    align-items: flex-start;
    margin-bottom: 16px;
  }

  .telephone .texte {
    flex: 1;
  }

  .telephone h3 {
    margin-top: 0;
  }

  .ok {
    color: var(--accent);
    font-weight: 600;
  }

  .detail {
    font-size: 13px;
  }

  .qr {
    width: 200px;
    flex: none;
    background: #fff;
    border-radius: 8px;
    padding: 6px;
  }

  .qr :global(svg) {
    width: 100%;
    height: auto;
    display: block;
  }

  @media (max-width: 640px) {
    .telephone {
      flex-direction: column-reverse;
      align-items: stretch;
    }

    .qr {
      align-self: center;
    }
  }

  .tableau {
    background: var(--surface);
    border: 1px solid var(--trait);
    border-radius: 8px;
    overflow: hidden;
  }

  .rang {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 18px;
    border-top: 1px solid var(--trait);
  }

  .rang.titres {
    border-top: none;
    background: var(--surface-douce);
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--gris);
  }

  .c-nom {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .c-nom > span:last-child {
    display: flex;
    flex-direction: column;
  }

  .c-vu {
    flex: 0 0 200px;
  }

  .c-act {
    flex: 0 0 130px;
    text-align: right;
  }

  .icone {
    width: 36px;
    height: 36px;
    border-radius: 8px;
    background: var(--surface-douce);
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--gris);
  }

  .vide {
    padding: 16px 18px;
  }

  .bas {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-top: 16px;
  }

  .bas p {
    flex: 1;
    margin: 0;
  }

  button.lien {
    min-height: 0;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--rouge);
    font-weight: 600;
  }
</style>
