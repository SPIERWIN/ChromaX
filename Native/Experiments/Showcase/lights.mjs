// SPDX-License-Identifier: GPL-3.0-or-later
// What each light at the top of the Ornata shows. Caps Lock is left to macOS.
export const LIGHTS = { 1: 'Ver. Num', S: 'S', M: 'M', G: 'G (mire)' };
export const ROLES = {
  digits: 'Pavé numérique en chiffres', arrows: 'Pavé numérique en flèches', scroll: "Touche Arrêt défil : allume et éteint", gaming: 'Mode Gaming activé',
  recording: 'Enregistrement de touches ou de macro', profile: 'Autre profil que le premier', on: 'Toujours allumée', off: 'Toujours éteinte',
};
export const SCROLL_KEY = { light: 'Allumer ou éteindre sa LED', gaming: 'Activer ou couper le mode Gaming', none: 'Ne rien changer' };
export const USUAL = { roles: { 1: 'digits', S: 'scroll', M: 'recording', G: 'gaming' }, key: 'light' };
const own = (list, name, usual) => typeof name === 'string' && Object.hasOwn(list, name) ? name : usual;
export const cleanLights = x => ({ roles: Object.fromEntries(Object.keys(LIGHTS).map(l => [l, own(ROLES, x?.roles?.[l], USUAL.roles[l])])), key: own(SCROLL_KEY, x?.key, USUAL.key) });
// Names of the lights to turn on. now: { role: true or false }.
export const lit = ({ roles }, now) => Object.keys(LIGHTS).filter(l => roles[l] === 'on' || !!now[roles[l]]);
