# Appartement en 3D (refonte)

Sources du modèle 3D temps réel et de la maquette « Refonte Orion ».
Les scripts se lancent depuis le dossier `orion/`. Les fichiers lourds sont dans
`model-source/refonte-3d/` (hors git : à sauvegarder à part).

| Fichier | Rôle |
| --- | --- |
| `v10.py`, `v11.py`, `v12.py` | Ajouts successifs à la scène Blender (PortaSplit, balcon…) → `v12.blend` |
| `g1c.py` | Fusion, allègement et dépliage UV → `cuit.blend` |
| `g3.py` + `p3.json` | Calcul de la lumière de chaque lampe → `cuit/*.npy` (non conservés, à recalculer) |
| `geo.py`, `lum.py`, `lut.py` | Export du modèle, des lumières (`web/*.webp`) et des couleurs (`lut.png`) |
| `moteur.js` | Moteur d'affichage WebGL2 validé dans la maquette |
| `maquette/` | Générateurs de la maquette HTML ; dernière version dans `model-source/refonte-3d/maquette/` |

Blender 4.5 : `blender -b -P scripts/appart3d/g3.py -- <arguments>`.

Attention : `lum.py albedo` écrase `web/albedo.webp` par une version aux bords non remplis.
