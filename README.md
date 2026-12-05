# GRIDLOCK : Ville Sous Pression

> Jeu de course arcade 2.5D/3D et d'**apprentissage intégré de la théorie des jeux appliquée au trafic urbain**, développé avec React 19, TypeScript strict, Vite 6, Tailwind CSS 4, rendu HTML5 Canvas haute définition à 60 FPS et synthèse audio Web Audio API (zéro fichier audio externe).

🔗 **Dépôt GitHub :** https://github.com/am11iin/GRIDLOCK-City-Under-Pressure

---

## Présentation générale du jeu

Dans **GRIDLOCK : Ville Sous Pression**, vous pilotez une voiture lancée à pleine vitesse sur une autoroute urbaine à embranchements multiples menant au centre-ville. Vous affrontez simultanément **5 pilotes IA dotés de profils stratégiques distincts** au milieu d'un trafic routier dynamique.

À chaque intersection majeure (**3 zones de séparation/fusion** par mission), le choix de votre voie — combiné à celui des autres conducteurs — détermine directement la fluidité ou la congestion de votre itinéraire selon les modèles mathématiques de la **théorie des jeux**.

### Fonctionnalités principales
- **Écran Titre Arcade & Mode Éducatif :** Menu principal stylisé avec fond 3D nocturne, logo **GR🚦DLOCK**, tutoriel rapide, paramètres audio et bouton **🎓 Mode Éducatif ON/OFF** pour activer ou masquer les indices en course.
- **Hub de Sélection des Missions (3 colonnes) :** Barre latérale (`Accueil`, `Missions`, `Garage`, `Progression`, `Paramètres`), 4 cartes illustrées par mission, panneau de briefing détaillé et **Garage** permettant de choisir la livrée de votre véhicule (*Rouge Corsa GT*, *Cyan Apex GT*, *Solaris Sunset*, *Néon Nocturne*, *Émeraude Flow*).
- **Rendu Autoroutier 2.5D/3D HD (60 FPS) :** Autoroute continue multi-bifurcations, voitures 3D stylisées avec phares LED, feux de freinage, rétroviseurs et vitres teintées, immeubles 2.5D, arbres low-poly, lampadaires et passages piétons.
- **HUD Arcade complet :**
  - Carte mission biseautée (`M01`..`M04`), chrono vs objectif, score en direct, position (`1er/6`) et alerte de choc (`+0.5s`).
  - Encart discret `💡` sous la carte mission affichant la situation stratégique sans jamais bloquer la route.
  - Compteur de vitesse circulaire (`KM/H`) en bas à gauche avec barre `TURBO / FREIN` et **mini-carte GPS en direct** en bas à droite.
- **Cycle d'Apprentissage Intégré (`src/learning/`) :**
  1. **Situation stratégique** annoncée avant la bifurcation (`DecisionIndicator`).
  2. **Décision en course** naturelle avec les flèches directionnelles.
  3. **Retour immédiat** après le passage de la bifurcation (`StrategyFeedback`).
  4. **Preuves mathématiques interactives** post-course à la demande (`NashExplanation`, `MixedNashExplanation`, `DominanceExplanation`, `ParetoExplanation`) s'appuyant exclusivement sur les calculs exacts de `gameTheoryEngine.ts`.
- **Évaluation finale (`BILAN FINAL`) :** Bilan global attribuant un rang (`S`, `A`, `B` ou `C`), les étoiles et le suivi de validation par concept.

---

## Contrôles

| Touche | Action |
| :--- | :--- |
| **Accélération** | **Automatique** dès le départ de la course |
| `←` / `→` (`ArrowLeft` / `ArrowRight`) | Tourner / changer de file ou d'embranchement |
| `↓` (`ArrowDown`) | **Freinage serré** (décélère rapidement, améliore la réactivité en virage, allume les feux stop et laisse des traces de pneus) |
| `Échap` (`Escape`) ou bouton `⏸ PAUSE` | Ouvrir le menu Pause (`Reprendre`, `Options` audio, `Quitter`) |

---

## Les 5 profils stratégiques d'IA adverses

Sur chaque mission, vous courez au sein d'un peloton de **6 pilotes** (vous + 5 IA autonomes prenant leurs décisions à l'approche de chaque bifurcation selon leur profil) :

1. **Réponse Optimale** *(Ambre)* — Évalue la congestion et choisit dynamiquement la meilleure réponse (la voie dégagée opposée).
2. **Chasseur Adaptatif** *(Rouge)* — Observe vos choix récents pour anticiper et bloquer les joueurs trop prévisibles.
3. **Stratège Mixte** *(Violet)* — Tire ses embranchements de manière probabiliste selon les distributions d'équilibre mixte.
4. **Fonceur Égoïste** *(Blanc)* — Fonce systématiquement sur l'axe le plus tentant (`Route A` / `Autoroute`), même au prix d'un ralentissement collectif.
5. **Navigateur Pareto** *(Émeraude)* — Privilégie les itinéraires équilibrés (`Rive Sud` / `Midtown Ave` / `Rocade Équilibrée`) en conservant une distance de sécurité prudente.

---

## Théorie des jeux par mission

Dans l'ensemble du moteur mathématique (`src/game/gameTheoryEngine.ts`), le **coût** $c_i$ représente le temps de trajet (en minutes) et l'**utilité** vaut :

$$u_i = -c_i$$

Réduire son temps de trajet revient donc à **maximiser son utilité**.

---

### Mission 01 — `LA MEILLEURE VOIE` : Équilibre de Nash Pur

- **Concept :** Équilibre de Nash en stratégies pures (*Pure Nash Equilibrium*).
- **Configuration :** Route de `4000 px`, `3` bifurcations à 2 voies (`Route A : Autoroute` vs `Route B : Rive Sud`), `28` véhicules civils + `5` IA profilées, objectif chrono **`23s`**.
- **Modèle mathématique (`MISSION_1_MATRIX`, utilités $(u_1, u_2)$) :**

| Vous \ IA | IA : Route A (`Autoroute`) | IA : Route B (`Rive Sud`) |
| :--- | :---: | :---: |
| **Vous : Route A (`Autoroute`)** | $(-14,\ -14)$ | **$(-7,\ -10)$ ★ Nash Pur** |
| **Vous : Route B (`Rive Sud`)** | **$(-10,\ -7)$ ★ Nash Pur** | $(-12,\ -12)$ |

- **Analyse (`analyzePureNash2x2`) :**
  - Si l'IA prend **A**, votre meilleure réponse $BR_1(A)$ est **B** ($-10 > -14$). Si l'IA prend **B**, $BR_1(B)$ est **A** ($-7 > -12$).
  - Les intersections de meilleures réponses forment **deux équilibres de Nash purs : $(A, B)$ et $(B, A)$**, vérifiés après la course via le testeur interactif de déviations unilatérales.

---

### Mission 02 — `TRAFIC IMPRÉVISIBLE` : Équilibre de Nash en Stratégies Mixtes

- **Concept :** Équilibre de Nash mixte & condition d'indifférence (*Mixed Nash Equilibrium*).
- **Configuration :** Route de `4200 px`, `3` bifurcations à 2 voies (`Voie Rapide (A)` vs `Avenue Latérale (B)`), `30` véhicules civils + `5` IA profilées, objectif chrono **`24s`**.
- **Modèle mathématique (`MISSION_2_MATRIX`, utilités $(u_1, u_2)$) :**

| Vous \ IA | `Patrouille Rapide (A)` | `Patrouille Latérale (B)` |
| :--- | :---: | :---: |
| **Vous : `Voie Rapide (A)`** | $(-12,\ -4)$ | $(-2,\ -10)$ |
| **Vous : `Avenue Latérale (B)`** | $(-6,\ -8)$ | $(-11,\ -4)$ |

- **Analyse (`solveMixedNash2x2` & `expectedPayoff2x2`) :**
  - Aucun équilibre pur n'existe (les meilleures réponses forment un cycle).
  - Par la **condition d'indifférence**, l'IA joue `Patrouille Rapide (A)` avec $q^* = 0.60$ ($60\% / 40\%$) pour égaliser votre espérance à $E[u_1] = -8.0$, et vous rendez l'IA indifférente avec $p^* = 0.40$ ($40\% / 60\%$).
  - L'écran post-course inclut un simulateur de fréquences et rappelle explicitement qu'un échantillon de 3 bifurcations ne prouve pas une distribution mixte.

---

### Mission 03 — `LE TUNNEL PIÉGÉ` : Dominance Stricte & IESDS

- **Concept :** Stratégies strictement dominées et **Élimination Itérée des Stratégies Strictement Dominées (IESDS)**.
- **Configuration :** Route de `4200 px`, `3` bifurcations à 3 voies (`R1 : Express Nord`, `R2 : Midtown Ave`, `R3 : Vieux Tunnel`), `32` véhicules civils + `5` IA profilées, objectif chrono **`24s`**.
- **Modèle mathématique (`MISSION_3_MATRIX`, utilités $(u_1, u_2)$) :**

| Vous \ Vague IA | `C1 : Vague Tôt` | `C2 : Pic Midi` | `C3 : Convoi Tard` |
| :--- | :---: | :---: | :---: |
| **`R1 : Express Nord`** | $(-11,\ -5)$ | $(-12,\ -7)$ | $(-5,\ -9)$ |
| **`R2 : Midtown Ave`** | $(-8,\ -9)$ | **$(-7,\ -5)$ ✓ Survivant IESDS** | $(-9,\ -10)$ |
| **`R3 : Vieux Tunnel`** *(Dominée)* | $(-13,\ -7)$ | $(-10,\ -8)$ | $(-14,\ -4)$ |

- **Déroulement exact de l'IESDS (`checkStrictDominance` & `findStrictlyDominatedInSubgame`) :**
  1. `R3` $(-13, -10, -14)$ est strictement dominée terme à terme par `R2` $(-8, -7, -9)$.
  2. Sans `R3`, `C3` est strictement dominée par `C2`.
  3. Sans `C3`, `R1` devient strictement dominée par `R2`.
  4. Enfin `C1` est dominée par `C2`, ne laissant que l'issue rationnelle **`(R2 Midtown Ave, C2 Pic Midi)` avec $(-7, -5)$**.

---

### Mission 04 — `SAUVER LA VILLE` : Optimalité de Pareto vs Piège de Nash

- **Concept :** Efficacité collective (**Optimum de Pareto**) contre intérêt individuel (**Équilibre de Nash**).
- **Configuration :** Route de `4500 px`, `3` bifurcations à 2 voies (`Autoroute (E)` vs `Rocade Équilibrée (B)`), `34` véhicules civils + `5` IA profilées, objectif chrono **`26s`**.
- **Modèle à 3 conducteurs (`buildParetoCityConfigs`) :**
  Soit $k_E \in \{0, 1, 2, 3\}$ le nombre de conducteurs empruntant `Autoroute (E)` (malus d'embouteillage $= 3 \cdot k_E$) :
  - **Piège de Nash (`E-E-E`, $k_E=3$) :** Coûts `(13, 14, 15)` min (total **`42 min`**). Aucun conducteur ne gagne à changer seul ($8 + 6 = 14 > 13$), mais l'issue est **Pareto-dominée**.
  - **Optimum de Pareto (`B-B-B`, $k_E=0$) :** Coûts **`(8, 9, 10)`** min (total **`27 min`**). **Tous** les conducteurs gagnent simultanément `5` minutes par rapport à `E-E-E`.
  - Visualisation interactive sur le graphique SVG `ParetoFrontierChart`.

---

## Architecture technique & structure du projet

- **Frontend UI :** React 19 (`^19.0.0`) + TypeScript (`~5.7.2`)
- **Build & Dev :** Vite 6 (`^6.0.0`) + Tailwind CSS 4 (`^4.0.0`)
- **Moteur graphique :** HTML5 Canvas 2D HD à 60 FPS (`PixelRenderer.ts`)
- **Synthèse audio :** Web Audio API (`SoundEngine.ts`)
- **Stockage :** `localStorage` versionné (`gridlock_save_v2`, `gridlock_learning_v1`, `gridlock_garage_livery_v1`)

```text
GRIDLOCK-City-Under-Pressure/
├── index.html
├── netlify.toml
├── package.json
├── public/
│   └── art/                          # Illustrations des 4 missions & écran titre
└── src/
    ├── App.tsx                       # Boucle 60 FPS, clavier (← → ↓ Échap) & orchestration
    ├── index.css                     # Tokens design arcade & utilitaires CSS
    ├── audio/
    │   └── SoundEngine.ts            # Synthétiseur Web Audio API + volume/muet
    ├── components/
    │   ├── TitleScreen.tsx           # Écran titre stylisé (menu vertical, tutoriel, options)
    │   ├── MissionSelect.tsx         # Hub 3 colonnes (barre latérale, cartes, garage, briefing)
    │   ├── TopHud.tsx                # HUD biseauté, compteur circulaire KM/H & alertes
    │   ├── MiniMap.tsx               # Mini-carte GPS en direct
    │   ├── PauseModal.tsx            # Menu Pause (Reprendre, Options audio, Quitter)
    │   ├── DiscoveryModal.tsx        # Écran de fin de course & bilan stratégique
    │   ├── ParetoFrontierChart.tsx   # Graphique SVG de la frontière de Pareto
    │   ├── AssessmentModal.tsx       # Bilan final (rangs S / A / B / C)
    │   └── Learning/
    │       ├── DecisionIndicator.tsx     # Rappel de situation avant bifurcation
    │       ├── StrategyFeedback.tsx      # Retour stratégique immédiat
    │       ├── LearningProgress.tsx      # Barre de progression conceptuelle
    │       ├── NashExplanation.tsx       # Preuve interactive Mission 01 (déviations)
    │       ├── MixedNashExplanation.tsx  # Preuve interactive Mission 02 (simulateur p)
    │       ├── DominanceExplanation.tsx  # Preuve interactive Mission 03 (IESDS pas à pas)
    │       └── ParetoExplanation.tsx     # Preuve interactive Mission 04 (Pareto vs Nash)
    ├── engine/
    │   ├── PixelRenderer.ts          # Rendu autoroute 2.5D/3D HD, décors & voitures 3D
    │   └── PixelSprites.ts           # Palettes et types de livrées véhicules
    ├── game/
    │   ├── GameSimulation.ts         # Physique arcade, 5 profils IA, trafic & collisions
    │   ├── gameTheoryEngine.ts       # Solveurs Nash Pur, Nash Mixte, IESDS & Pareto
    │   ├── missions.ts               # Configurations & matrices des 4 missions
    │   ├── missionThemes.ts          # Thèmes visuels par mission & livrées du Garage
    │   ├── roadGeometry.ts           # Géométrie des routes à 3 bifurcations & tangentes
    │   └── seasons.ts                # Helpers couleur RGBA & palette estivale
    ├── learning/
    │   ├── LearningAnalyzer.ts       # Analyse des décisions à partir du moteur mathématique
    │   ├── LearningEngine.ts         # Orchestration du cycle d'apprentissage intégré
    │   ├── LearningMessages.ts       # Génération de messages pédagogiques en français
    │   ├── LearningTracker.ts        # Suivi et persistance des acquis (localStorage)
    │   └── types.ts                  # Types stricts de la couche d'apprentissage
    ├── storage/
    │   └── saveSystem.ts             # Persistance localStorage v2 (progression, étoiles, volume)
    └── types/
        └── game.ts                   # Types stricts du jeu et du HUD
```

---

## Installation et lancement en local

```bash
# Cloner le dépôt
git clone https://github.com/am11iin/GRIDLOCK-City-Under-Pressure.git
cd GRIDLOCK-City-Under-Pressure

# Installer les dépendances
npm install

# Lancer le serveur de développement
npm run dev

# Vérifier le typage TypeScript strict et générer le build de production
npm run typecheck
npm run build
```
"# tj-game" 
