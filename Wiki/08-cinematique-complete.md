# Cinématique complète de Synapse, de l'installation à la LED

![Vue étendue des acteurs et chemins](cinematique-complete.png)

Les phases ci-dessous décrivent le build Mac 4.4.25.194. La présence d'un acteur est vérifiée dans les ressources locales/publiques ; la causalité exacte de l'événement de frappe à l'effet a été confirmée visuellement en mode local, mais tous les appels internes n'ont pas été instrumentés.

~~~mermaid
flowchart TD
  A[Installateur Razer : EngineInstall / SynapseInstall / ChromaInstall] --> B[Applications/Razer/Razer Synapse.app ou Razer Chroma.app]
  B --> C[AppEngine signé : ~/Library/Razer/RazerAppEngine/Razer.app]
  C --> D{User Data/Apps absent ?}
  D -->|Oui + source AIO existante| E[checkPreinstalledAIO : copie initiale]
  D -->|Oui + aucune source| F[Initialisation standard, profil neuf]
  D -->|Non, réinstallation incomplète| G[Profil existant conservé, import AIO ignoré]
  E --> H[User Data]
  F --> H
  G --> H
  H --> I[appSetting.json et Chromium Default]
  I --> J[État de session / Razer ID officiel]
  J -->|Compte reconnu ou connexion| K[Compte, profils cloud et synchro]
  J -->|Hors ligne| L[Compte éventuel en cache, synchro suspendue]
  I --> M[background-manager/index.html]
  M --> N[sw.js et service-worker-message.js]
  N --> O[AvailableDevices/UnavailableDevices<br/>cache DeviceDataJson]
  O --> P[Fusion getLatestDeviceData]
  Q[Default/Local Storage/leveldb : clé aioDevices] --> P
  P -->|542 non admis| R[Indisponible]
  P -->|542 admis| S[openDeviceMWTab /synapse/products/542/mw/index.html]
  S --> T{Module accessible à la même origine ?}
  T -->|403 Mac officiel| U[Blocage actuel]
  T -->|module local validé| V[product.mjs + hid.mjs + layout.mjs + fr.json]
  V --> W[USB 1532:021E / interface HID 2 / rapport 90 octets]
  W --> X[Éditeur Studio EditorCanvas et moteur natif]
  Y[Frappe physique : touche Z — HID 0x1A] --> Z[Événement clavier et position LED 2,3]
  W --> Z
  Z --> X
  X --> AA[Effet ondulation, trames couleur → driver Mac]
  AA --> AB[LED physique s’allume et onde se propage]
  K -. contexte connecté souhaité .-> X
  L -. effets locaux éventuellement conservés .-> X
~~~

## Détails des branches
- **Installation neuve véritable :** pas de profil existant Apps. L'import AIO, si source constructeur présente, peut copier ses données initiales. Aucun paquet 542 officiel n'a été validé.
- **Réinstallation avec traces :** si User Data/Apps subsiste, le code de préinstallation AIO ne copie rien. Une trace 542 dans le stockage local de la même origine pourrait être relue lors de la fusion, tant qu'elle subsiste. Cela ne garantit pas que son module est accessible ni que tous les profils ont été conservés.
- **Compte :** dans Synapse officiel, Razer ID et synchronisation sont gérés séparément de l'admission du périphérique. Le compte déjà connecté a survécu à une coupure Internet courte. L'essai local connecté a échoué HTTP 501 sur la récupération du compte ; la pleine intégration reste non validée.
- **Module :** le module officiel 542 Mac renvoie HTTP 403. Le manifeste lumineux répond 200 ; la géométrie seule ne suffit pas. Le mode local sert un vrai module 542 qui a piloté le périphérique physique.
- **Frappes :** sur notre portage local réel, l'utilisateur a confirmé une ondulation partant de la touche pressée. La correspondance Z ↔ HID 0x1A ↔ LED (2,3) est testée. Les rapports HID et le driver officiel Mac participent au pipeline ; l'ordre de toutes les fonctions internes n'a pas été tracé.

Voir [chemins complets](06-instances.md), [preuve AIO](07-preinstallation-aio.md), [fichiers du pilote](02-fichiers.md).
