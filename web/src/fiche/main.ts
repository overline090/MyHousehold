import { mount } from 'svelte';
import PageFiche from './PageFiche.svelte';
import '../styles.css';

/**
 * La page qu'ouvre le QR code d'une fiche, à part de l'interface du
 * foyer : un visiteur n'a pas de compte, et cette page ne charge rien
 * d'autre que ce qu'il lui faut.
 */
const cible = document.getElementById('fiche');
if (!cible) throw new Error("L'élément #fiche est introuvable.");

export default mount(PageFiche, { target: cible });
