# GRIDLOCK: City Under Pressure

> Jeu d'arcade 2D / vue du dessus en **théorie des jeux appliquée au trafic urbain**, développé avec React 19, TypeScript strict, Vite 6, Tailwind CSS 4, rendu pixel natif sur HTML5 Canvas (`ImageData` / `Uint32Array`) et synthèse audio Web Audio API (zéro fichier audio externe).

🌐 **Jouer en ligne :** https://gridlock-city-under-pressure.netlify.app

---

## Présentation générale du jeu

Dans **GRIDLOCK: City Under Pressure**, vous pilotez une voiture lancée à pleine vitesse sur une autoroute estivale à embranchements multiples menant au centre-ville (**Downtown**). Vous affrontez simultanément **5 conducteurs IA dotés de profils stratégiques distincts** au milieu d'un trafic routier dense et dynamique.

À chaque intersection majeure (**3 zones de séparation/fusion** par mission), le choix de votre voie — combiné à celui des autres conducteurs — détermine directement la fluidité ou la congestion de votre itinéraire selon les modèles mathématiques de la **théorie des jeux**.

### Fonctionnalités principales
- **Accélération automatique & conduite directe :** La partie démarre directement sur la route sans panneau encombrant.
- **Objectif chronométré & pénalités de collision :** Chaque mission fixe un objectif de temps à battre avant la ligne d'arrivée ; chaque choc contre un autre véhicule ajoute **`+0.5s`** à votre chronomètre.
- **Trafic multi-agents réaliste (`6` coureurs + trafic civil) :** Aucun marqueur artificiel au-dessus des voitures adverses — les véhicules changent de file pour dépasser, freinent en file lors des ralentissements et continuent de rouler après la ligne d'arrivée.
- **Écran de découverte post-course non intrusif :** À la fin de chaque mission, une synthèse pédagogique affiche votre classement, les résultats des 5 profils IA et la preuve mathématique exacte de ce que vous venez d'expérimenter.
- **Évaluation finale (`FINAL LEARNING ASSESSMENT`) :** Bilan global attribuant un rang (`S`, `A`, `B` ou `C`) et un taux de maîtrise par concept.

---

## Contrôles

| Touche | Action |
| :--- | :--- |
| **Accélération** | **Automatique** dès le départ de la course |
| `←` / `→` (`ArrowLeft` / `ArrowRight`) | Tourner / changer de file ou d'embranchement |
| `↓` (`ArrowDown`) | **Freinage serré** (décélère rapidement, améliore la réactivité en virage, allume les feux stop et laisse des traces de pneus) |
| `Échap` (`Escape`) ou bouton `⏸ PAUSE` | Ouvrir le menu Pause (`Resume`, `Options` avec contrôle du volume / mute audio, `Exit`) |

---

## Les 5 profils stratégiques d'IA adverses

Sur chaque mission, vous courez au sein d'un peloton de **6 pilotes** (vous + 5 IA autonomes prenant leurs décisions à l'approche de chaque bifurcation selon leur profil) :

1. **Nash Best-Responder** *(Ambre)* — Évalue la congestion et choisit dynamiquement la meilleure réponse (la voie dégagée opposée).
2. **Adaptive Predictor** *(Rouge)* — Observe vos choix récents pour anticiper et bloquer les joueurs trop prévisibles.
3. **Mixed Strategist** *(Violet)* — Tire ses embranchements de manière probabiliste selon les distributions d'équilibre mixte.
4. **Selfish Charger** *(Blanc)* — Fonce systématiquement sur l'axe le plus tentant (`Route A` / `Expressway`), même au prix d'un ralentissement collectif.
5. **Pareto Navigator** *(Émeraude)* — Privilégie les itinéraires équilibrés (`Riverside` / `Midtown Ave` / `Balanced Ring`) en conservant une distance de sécurité prudente.

---

## Théorie des jeux par mission

Dans l'ensemble du moteur mathématique (`src/game/gameTheoryEngine.ts`), le **coût** $c_i$ représente le temps de trajet (en minutes) et l'**utilité** vaut :

$$u_i = -c_i$$

Réduire son temps de trajet revient donc à **maximiser son utilité**.

---

### Mission 01 — `THE BEST ROUTE` : Équilibre de Nash Pur

- **Concept :** Équilibre de Nash en stratégies pures (*Pure Nash Equilibrium*).
- **Configuration :** Route de `4000 px`, `3` bifurcations à 2 voies (`Route A: Expressway` vs `Route B: Riverside`), `28` véhicules civils + `5` IA profilées, objectif chrono **`23s`**.
- **Modèle mathématique (`MISSION_1_MATRIX`, utilités $(u_1, u_2)$) :**

| Vous \ IA | IA : Route A (`Expressway`) | IA : Route B (`Riverside`) |
| :--- | :---: | :---: |
| **Vous : Route A (`Expressway`)** | $(-14,\ -14)$ | **$(-7,\ -10)$ ★ Nash Pur** |
| **Vous : Route B (`Riverside`)** | **$(-10,\ -7)$ ★ Nash Pur** | $(-12,\ -12)$ |

- **Analyse :**
  - Si l'IA prend **A**, votre meilleure réponse $BR_1(A)$ est **B** ($-10 > -14$). Si l'IA prend **B**, $BR_1(B)$ est **A** ($-7 > -12$).
  - Les intersections de meilleures réponses forment **deux équilibres de Nash purs : $(A, B)$ et $(B, A)$**.
  - Dans le jeu, se jeter dans la même branche que le flux principal déclenche une forte congestion (`12–14 min`), tandis que se séparer sur la voie libre garantit une situation stable où aucun pilote n'a intérêt à changer de route unilatéralement.

---

### Mission 02 — `THE UNPREDICTABLE TRAFFIC` : Équilibre de Nash en Stratégies Mixtes

- **Concept :** Équilibre de Nash mixte & condition d'indifférence (*Mixed Nash Equilibrium*).
- **Configuration :** Route de `4200 px`, `3` bifurcations à 2 voies (`Fast Lane A` vs `Side Avenue B`), `30` véhicules civils + `5` IA profilées, objectif chrono **`24s`**.
- **Modèle mathématique (`MISSION_2_MATRIX`, utilités $(u_1, u_2)$) :**

| Vous \ IA | IA : Patrol Fast (A) | IA : Patrol Side (B) |
| :--- | :---: | :---: |
| **Vous : Fast Lane (A)** | $(-12,\ -4)$ | $(-2,\ -10)$ |
| **Vous : Side Avenue (B)** | $(-6,\ -8)$ | $(-11,\ -4)$ |

- **Analyse (`solveMixedNash2x2`) :**
  - Aucun équilibre pur n'existe (les meilleures réponses forment un cycle).
  - Par la **condition d'indifférence**, l'IA joue `Patrol Fast (A)` avec probabilité $q^*$ telle que les deux routes du joueur aient la même espérance d'utilité :
    $$-12 q^* - 2(1 - q^*) = -6 q^* - 11(1 - q^*) \implies q^* = \frac{9}{15} = 0.60 \quad (60\%\text{ Fast} / 40\%\text{ Side})$$
  - À $q^* = 0.60$, l'utilité espérée du joueur vaut $E[u_1] = -8.0$ (soit $8.0$ min en moyenne).
  - Réciproquement, le joueur rend l'IA indifférente avec $p^* = P(\text{Fast Lane A})$ :
    $$-4 p^* - 8(1 - p^*) = -10 p^* - 4(1 - p^*) \implies p^* = \frac{4}{10} = 0.40 \quad (40\%\text{ Fast} / 60\%\text{ Side})$$
  - En course, répéter toujours la même voie vous rend exploitable par l'`Adaptive Predictor` (`11–12 min` de blocage), alors que varier stratégiquement vos embranchements protège votre temps.

---

### Mission 03 — `THE DOMINATED ROUTE` : Dominance Stricte & IESDS

- **Concept :** Stratégies strictement dominées et **Élimination Itérée des Stratégies Strictement Dominées (IESDS)**.
- **Configuration :** Route de `4200 px`, `3` bifurcations à 3 voies (`R1: North Express`, `R2: Midtown Ave`, `R3: Old Tunnel`), `32` véhicules civils + `5` IA profilées, objectif chrono **`24s`**.
- **Modèle mathématique (`MISSION_3_MATRIX`, utilités $(u_1, u_2)$) :**

| Vous \ Vague IA | `C1: Early Wave` | `C2: Midday Surge` | `C3: Late Convoy` |
| :--- | :---: | :---: | :---: |
| **`R1: North Express`** | $(-11,\ -5)$ | $(-12,\ -7)$ | $(-5,\ -9)$ |
| **`R2: Midtown Ave`** | $(-8,\ -9)$ | **$(-7,\ -5)$ ✓ Survivant IESDS** | $(-9,\ -10)$ |
| **`R3: Old Tunnel`** *(Dominée)* | $(-13,\ -7)$ | $(-10,\ -8)$ | $(-14,\ -4)$ |

- **Déroulement exact de l'IESDS (`checkStrictDominance` — comparaison terme à terme, jamais par moyenne) :**
  1. **Élimination de `R3` :** Contre chaque colonne $(C1, C2, C3)$, `R3` $(-13, -10, -14)$ est strictement inférieure à `R2` $(-8, -7, -9)$. `R3` est surlignée en rouge sur la carte, encombrée, puis effacée visuellement dès le deuxième tronçon.
  2. **Élimination de `C3` :** Sans `R3`, la colonne `C3` donne à l'IA $(-9, -10)$, strictement dominée par `C2` $(-7, -5)$ sur les deux lignes restantes.
  3. **Élimination de `R1` :** Sans `C3`, `R1` $(-11, -12)$ devient strictement dominée par `R2` $(-8, -7)$.
  4. **Élimination de `C1` :** Enfin `C1` $(-9)$ est dominée par `C2` $(-5)$, ne laissant qu'un unique profil rationnel : **`(R2 Midtown Ave, C2 Midday Surge)` avec $(-7, -5)$**.

---

### Mission 04 — `SAVE THE CITY` : Optimalité de Pareto vs Piège de Nash

- **Concept :** Efficacité collective (**Optimum de Pareto**) contre intérêt individuel (**Équilibre de Nash**).
- **Configuration :** Route de `4500 px`, `3` bifurcations à 2 voies (`Expressway (E)` vs `Balanced Ring (B)`), `34` véhicules civils + `5` IA profilées, objectif chrono **`26s`**.
- **Modèle à 3 conducteurs (`buildParetoCityConfigs`) :**
  Soit $k_E \in \{0, 1, 2, 3\}$ le nombre de conducteurs empruntant `Expressway (E)` (malus d'embouteillage $= 3 \cdot k_E$) :
  - Conducteur 1 (Vous) : $t_1 = (4 \text{ si } E,\ 8 \text{ si } B) + 3 k_E$
  - Conducteur 2 (Navette) : $t_2 = (5 \text{ si } E,\ 9 \text{ si } B) + 3 k_E$
  - Conducteur 3 (Cargo) : $t_3 = (6 \text{ si } E,\ 10 \text{ si } B) + 3 k_E$

- **Comparaison clé des issues :**
  - **Piège de Nash (`E-E-E`, $k_E=3$) :** Coûts `(13, 14, 15)` min (total **`42 min`**, utilités `(-13, -14, -15)`). Aucun conducteur n'améliore son propre trajet en quittant `E` seul (passer sur `B` seul donne $8 + 6 = 14 > 13$), mais l'issue est **Pareto-dominée**.
  - **Optimum de Pareto (`B-B-B`, $k_E=0$) :** Coûts **`(8, 9, 10)`** min (total **`27 min`**, utilités **`(-8, -9, -10)`**). **Tous** les conducteurs gagnent simultanément `5` minutes par rapport à `E-E-E`.
  - D'autres profils comme `E-B-B` (`32 min`), `B-E-B` (`32 min`) et `B-B-E` (`32 min`) appartiennent également à la **frontière de Pareto** : une fois sur cette frontière, améliorer le sort d'un pilote dégrade nécessairement celui d'au moins un autre.

---

## Architecture technique & structure du projet

- **Frontend UI :** React 19 (`^19.0.0`) + TypeScript (`~5.7.2`)
- **Build & Dev :** Vite 6 (`^6.0.0`) + Tailwind CSS 4 (`^4.0.0`)
- **Moteur graphique :** HTML5 Canvas natif via buffer mémoire direct `ImageData` (`Uint32Array`) + rotation affine inverse des sprites véhicules
- **Synthèse audio :** Web Audio API (`SoundEngine.ts`) — moteur réactif à la vitesse, crissement de frein, chocs et fanfare de victoire sans fichier MP3
- **Stockage :** `localStorage` versionné (`gridlock_save_v2`)

```text
gridlock/
├── index.html
├── netlify.toml
├── package.json
└── src/
    ├── App.tsx                       # Boucle de jeu, entrées clavier (← → ↓ Échap) & écrans
    ├── index.css                     # Thème estival (Summer Design Tokens) & Tailwind CSS 4
    ├── audio/
    │   └── SoundEngine.ts            # Synthétiseur Web Audio API + contrôle volume/mute
    ├── components/
    │   ├── TitleScreen.tsx           # Écran d'accueil épuré
    │   ├── MissionSelect.tsx         # Sélection des 4 missions & suivi de progression
    │   ├── TopHud.tsx                # Chrono, objectif temps, pénalité +0.5s, vitesse, rang & Pause
    │   ├── PauseModal.tsx            # Menu Pause (Resume, Options multimédia, Exit)
    │   ├── DiscoveryModal.tsx        # Bilan post-course, classement des 5 profils IA & preuves maths
    │   ├── ParetoFrontierChart.tsx   # Visualisation SVG de la frontière de Pareto
    │   └── AssessmentModal.tsx       # Évaluation finale (rangs S / A / B / C)
    ├── engine/
    │   ├── PixelRenderer.ts          # Rendu route défilante 60 FPS, décors 2.5D & voitures tournantes
    │   └── PixelSprites.ts           # Sprites pixel art des véhicules & police bitmap
    ├── game/
    │   ├── GameSimulation.ts         # Physique arcade, 5 profils IA, trafic, pénalités & finish
    │   ├── gameTheoryEngine.ts       # Solveurs Nash Pur, Nash Mixte, IESDS & Pareto
    │   ├── missions.ts               # Configurations et matrices des 4 missions
    │   ├── roadGeometry.ts           # Géométrie des routes à 3 bifurcations & tangentes
    │   └── seasons.ts                # Palette Summer unifiée & helpers RGBA
    ├── storage/
    │   └── saveSystem.ts             # Persistance localStorage v2 (progression, étoiles, volume)
    └── types/
        └── game.ts                   # Types stricts TypeScript
```

---

## Installation et lancement en local

```bash
# Cloner le dépôt
git clone https://github.com/chakibKED999/atelier-creative-projet-2.git
cd atelier-creative-projet-2

# Installer les dépendances
npm install

# Lancer le serveur de développement
npm run dev

# Vérifier le typage TypeScript strict et générer le build de production
npm run typecheck
npm run build
```
