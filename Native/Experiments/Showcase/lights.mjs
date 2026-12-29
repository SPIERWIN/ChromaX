// SPDX-License-Identifier: GPL-3.0-or-later
// What each light at the top of the Ornata shows. Caps Lock is left to macOS, and Num Lock always speaks of the keypad.
// The words shown to the user: never « LED » alone, too close to the coloured light under the keys.
export const WORDS = { title: "Voyants d'état", saved: "Voyants d'état enregistrés.", gaming: 'Ta touche Hypershift + F10 active ou coupe aussi le mode Gaming.',
  fly: "Fn + F9 enregistre une macro à la volée. M est allumé pendant l'enregistrement, puis clignote en attendant la touche qui la jouera." };
export const LIGHTS = { 1: 'Ver. Num', S: 'S', M: 'M', G: 'G (mire)' };
// As on the keyboard, from left to right.
export const ORDER = ['A', '1', 'S', 'M', 'G'], CAPS = { light: 'A', label: 'Verr. Maj', role: 'Majuscules verrouillées' };
export const FIXED = { 1: 'digits' };
export const ROLES = {
  digits: 'Pavé numérique en chiffres', arrows: 'Pavé numérique en flèches', scroll: 'Touche Arrêt défil : allume et éteint', gaming: 'Mode Gaming activé',
  recording: 'Enregistrement de touches ou de macro', profile: 'Autre profil que le premier', on: 'Toujours allumé', off: 'Toujours éteint',
};
export const SCROLL_KEY = { light: 'Allumer ou éteindre son voyant', gaming: 'Activer ou couper le mode Gaming', none: 'Ne rien changer' };
export const USUAL = { roles: { 1: 'digits', S: 'scroll', M: 'recording', G: 'gaming' }, key: 'light' };
const own = (list, name, usual) => typeof name === 'string' && Object.hasOwn(list, name) ? name : usual;
export const cleanLights = x => ({ roles: Object.fromEntries(Object.keys(LIGHTS).map(l => [l, FIXED[l] ?? own(ROLES, x?.roles?.[l], USUAL.roles[l])])), key: own(SCROLL_KEY, x?.key, USUAL.key) });
// Names of the lights to turn on. now: { role: true or false }.
export const lit = ({ roles }, now) => Object.keys(LIGHTS).filter(l => roles[l] === 'on' || !!now[roles[l]]);
