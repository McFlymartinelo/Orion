"""
Orion - rendu "maquette coupee" de l'appartement, a partir de appart.glb
(style diorama isometrique, ambiances jour / soir 20:00)
v9 : soir "tout eteint" plus sombre, LUMIERES (un groupe a la fois), export complet (un PNG par calque + lampes.json)
v8 : PC (type HYTE Y60 de la photo, dimensions reelles) sur le bureau, penderies des chambres 1 et 2

MODE D'EMPLOI
  1. Blender : Fichier > Nouveau > General  (ne pas reutiliser l'ancien fichier de test)
  2. Fichier > Importer > glTF 2.0 > choisir appart.glb (celui du projet Orion)
  3. Onglet Scriptage > Texte > Ouvrir > ce fichier > bouton Lecture
  4. F12 pour le rendu, puis Image > Enregistrer sous...

EXPORT COMPLET (v9, pour Orion)
  1. Mets QUALITE = "final" (Cycles, GPU si dispo : plusieurs minutes par image) ou "apercu" pour un essai.
  2. Mets EXPORT_COMPLET = True, puis bouton Lecture. Le script ecrit dans DOSSIER_EXPORT :
       jour.png, soir_tout_allume.png, soir_base.png, calques/<groupe>.png (16 fichiers), lampes.json
  3. Convertis-les avec : node orion/scripts/rendu-webp.mjs "<DOSSIER_EXPORT>"
  4. Remets EXPORT_COMPLET = False pour tes essais (sinon chaque lecture relance tout l'export).

Change les REGLAGES ci-dessous et relance le script autant que tu veux :
il remplace ce qu'il a cree la fois d'avant.
"""
import json
import math
import os
import re

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

# ======================= REGLAGES =======================
AMBIANCE = "jour"        # "jour" ou "soir" (20:00)
QUALITE = "apercu"       # "apercu" (rapide) ou "final" (Cycles : plus beau, plus long)
VUE = "sud-est"          # "sud-est" (garde les murs nord + ouest) ou "sud-ouest" (nord + est)
ELEVATION = 35           # degres : hauteur de la camera (35 = vue isometrique classique)
RESOLUTION = (1920, 1080)
H_MUR = 2.50             # m : hauteur sous plafond
H_CLOISONS = 0.90        # m : hauteur des cloisons interieures (pour voir dans les pieces)
H_FACADES_AVANT = 0.30   # m : hauteur des murs du cote camera
H_SPECIFIQUES = {5: 0.45}  # m : cloisons plus basses (5 = mur entre sejour et cuisine : il cachait le canape)
AJOUTS = True            # True = ajoute buffet, cave a vin, arbre a chat et tapis (absents du modele)
PC_PHOTO = "pc_photo.jpg"  # photo du PC : a mettre dans le meme dossier que ce script
TV_BUREAU_RELEVEE_CM = 40  # la TV du bureau est remontee de cette hauteur (cm)
# --- v9 : lumieres, export, ecran ---
LUMIERES = "toutes"        # le soir seulement : "toutes", "aucune" (soir_base) ou un groupe de GROUPES_LUMIERE
EXPORT_COMPLET = False     # True : rend jour.png, soir_tout_allume.png, soir_base.png, calques/*.png, lampes.json
DOSSIER_EXPORT = r"C:\Users\alex-\Workspace\Perso\Orion\rendu_brut"  # sortie de l'export complet (PNG brut)
SOIR_AMBIANCE = 40.0       # lumiere bleutee d'ambiance le soir (v8 : 150). Plus bas = soir_base plus sombre
SOIR_MONDE = 0.5           # intensite du fond le soir (v8 : 0.8)
ECRAN_HAUTEUR_CM = 75.0    # hauteur de l'ecran du bureau (75 = sur le plateau, comme v8). Baisser pour degager le PC
ECRAN_DZ_CM = 0.0          # decalage de l'ecran vers le sud, donc vers la camera (cm). Ex. 15 pour degager le PC
VERIF_PC = True            # True : rayons depuis la camera pour savoir si le PC est visible (resultat dans la console)
# --- v8 : PC et penderies (tout en cm du fichier) ---
PC_DIM_CM = (45.6, 28.5, 46.2)   # L (parallele au bord du bureau, axe est-ouest) x l x H : dimensions reelles
PC_X0_CM = 62.0                  # bord ouest du PC = bout ouest du bureau (x ~62 a ~242)
PC_Z0_CM = 753.0                 # bord nord (cote chaise) du PC : bureau z 749-815, PC pres du bord avant
PC_SUR_PLATEAU = True            # True = sur le plateau du bureau (75 cm) ; False = au sol
PC_VITRE_LONGUE = "nord"         # grande vitre (456) du cote de la chaise ("nord") ; "sud" pour la voir depuis la camera
PC_VITRE_COURTE = "est"          # petite vitre (285) tournee vers l'ecran : "est" (comme sur la photo) ou "ouest"
H_PENDERIES_CM = 200.0           # hauteur des penderies (non precisee : a ajuster)
PENDERIE_CH2_CM = (139.0, 43.0)  # chambre 2 (bureau) : longueur x profondeur
PENDERIE_CH1_CM = (178.0, 50.0)  # chambre 1 : longueur x profondeur
PENDERIE_CH2_MUR = "auto"        # "auto", "nord" (meme mur que le canape) ou "est"
PENDERIE_CH1_MUR = "auto"        # "auto", "sud" (mur de la tete de lit) ou "est"
LIT_CH1_CM = (47.0, 232.0, 908.0, 1125.0)  # lit double : x0, x1, z0, z1
SOFA_BUREAU = ("Sectional_Sofa_126_1176", "Sectional_Sofa_126_13660_1177", "Sectional_Sofa_126_21477_1178")
# ========================================================

scene = bpy.context.scene
soir = AMBIANCE == "soir"

# Emprise du modele en cm (repere du fichier) : x min, z min, x max, z max (balcon inclus)
BBOX_CM = (-185.0, -24.0, 573.0, 1132.0)


def log(*args):
    print("[Orion]", *args)


def essayer(nom, fn):
    """Une etape qui echoue n'empeche pas les suivantes."""
    try:
        fn()
    except Exception as e:  # noqa: BLE001
        log(f"! {nom} ignore :", e)


def pos(x_cm, z_cm, y_m):
    """cm du fichier (x, z) + hauteur en m  ->  metres Blender (X est, Y nord, Z haut)."""
    return Vector((x_cm * 0.01, -z_cm * 0.01, y_m))


# ---------- v9 : registres lus par appliquer_etat() ----------
GROUPES_LUMIERE = ("plafonnier_cuisine", "plafonnier_entree", "plafonnier_degagement", "plafonnier_bureau",
                   "plafonnier_chambre1", "plafonnier_wc", "plafonnier_sdb", "lustre_sejour", "ruban_tv",
                   "hueplay_tv_gauche", "hueplay_tv_droite", "bande_sejour", "cave",
                   "lampes_bureau_gauche", "lampes_bureau_droite", "pc")
EMISSIFS = []      # (materiau, groupe, emission le soir si le groupe est allume, emission en jour)
LUMIERES_OBJ = {}  # groupe -> lampes Blender (cachees sauf le soir, groupe allume)
ANCRES = {}        # groupe -> positions des lampes (m Blender), pour lampes.json
MONDE = {}         # noeuds du fond degrade, pilotes par appliquer_etat()


def emissif(m, groupe, force_soir, force_jour=0.0):
    EMISSIFS.append((m, groupe, force_soir, force_jour))


# ---------- Nettoyage ----------
for nm in ("Cube", "Light", "Camera"):
    o = bpy.data.objects.get(nm)
    if o:
        bpy.data.objects.remove(o, do_unlink=True)
for o in list(bpy.data.objects):
    if o.name.startswith("Orion_") and o.name != "Orion_Root":
        bpy.data.objects.remove(o, do_unlink=True)
for coll in (bpy.data.lights, bpy.data.cameras):
    for d in list(coll):
        if d.users == 0:
            coll.remove(d)

meshes = [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith("Orion_")]
if not meshes:
    raise RuntimeError("Aucun objet : importe d'abord appart.glb (Fichier > Importer > glTF 2.0)")
if not any(o.name.startswith("wall_") for o in meshes):
    raise RuntimeError(
        "Ce n'est pas le bon fichier : je ne trouve pas les murs de appart.glb (objets wall_...). "
        "Fais Fichier > Nouveau > General, puis importe appart.glb (le modele du projet Orion, 7 Mo) "
        "et pas appartement_e36.glb."
    )

# ---------- Mise a l'echelle : le fichier est en centimetres ----------
root = bpy.data.objects.get("Orion_Root")
if root is None:
    root = bpy.data.objects.new("Orion_Root", None)
    scene.collection.objects.link(root)
    bpy.context.view_layer.update()
    ext = 0.0
    for o in meshes:
        for c in o.bound_box:
            ext = max(ext, max(abs(v) for v in (o.matrix_world @ Vector(c))))
    root.scale = (0.01, 0.01, 0.01) if ext > 60 else (1.0, 1.0, 1.0)
for o in meshes:
    if o.parent is None:
        o.parent = root
bpy.context.view_layer.update()


def boite_monde(o):
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    lo = Vector((min(p[i] for p in pts) for i in range(3)))
    hi = Vector((max(p[i] for p in pts) for i in range(3)))
    return lo, hi


def cacher(o):
    o.hide_render = True
    try:
        o.hide_set(True)
    except RuntimeError:
        pass


# ======================= MATERIAUX =======================
def principled(m):
    return next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)


def mat(nom, couleur, rough=0.8, metal=0.0, alpha=1.0, emis=None, force=0.0):
    m = bpy.data.materials.get(nom) or bpy.data.materials.new(nom)
    m.use_nodes = True
    b = principled(m)
    if b is None:
        return m
    b.inputs["Base Color"].default_value = (*couleur, 1.0)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Alpha"].default_value = alpha
    if emis is not None:
        b.inputs["Emission Color"].default_value = (*emis, 1.0)
        b.inputs["Emission Strength"].default_value = force
    if alpha < 1.0:
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:  # noqa: BLE001
            pass
    return m


def mat_briques(nom, c1, c2, c_joint, largeur, hauteur, joint, decalage, rough):
    """Parquet / carrelage procedural. Dimensions en cm (coordonnees objet du fichier)."""
    m = bpy.data.materials.get(nom) or bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = decalage
    br.offset_frequency = 2
    br.inputs["Color1"].default_value = (*c1, 1.0)
    br.inputs["Color2"].default_value = (*c2, 1.0)
    br.inputs["Mortar"].default_value = (*c_joint, 1.0)
    br.inputs["Scale"].default_value = 1.0
    br.inputs["Mortar Size"].default_value = joint
    br.inputs["Mortar Smooth"].default_value = 0.0
    br.inputs["Brick Width"].default_value = largeur
    br.inputs["Row Height"].default_value = hauteur
    bsdf.inputs["Roughness"].default_value = rough
    nt.links.new(tc.outputs["Object"], br.inputs["Vector"])
    nt.links.new(br.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m


M_MUR = mat("Orion_Mur", (0.93, 0.90, 0.85), rough=0.95)
M_COUPE = mat("Orion_MurExterieur", (0.95, 0.80, 0.68), rough=0.9)
M_SOCLE = mat("Orion_Socle", (0.90, 0.78, 0.66), rough=0.9)
M_BETON = mat("Orion_Beton", (0.66, 0.65, 0.63), rough=0.95)
M_CADRE = mat("Orion_Cadre", (0.92, 0.91, 0.88), rough=0.5)
M_METAL = mat("Orion_Metal", (0.10, 0.11, 0.13), rough=0.4, metal=0.6)
M_VERRE = mat("Orion_Verre", (0.80, 0.90, 0.95), rough=0.02, alpha=0.18)
M_PARQUET = mat_briques("Orion_Parquet", (0.56, 0.37, 0.21), (0.45, 0.29, 0.16),
                        (0.14, 0.09, 0.05), 100.0, 14.0, 0.12, 0.5, 0.42)
M_CARREAU = mat_briques("Orion_Carrelage", (0.84, 0.84, 0.82), (0.78, 0.78, 0.77),
                        (0.50, 0.50, 0.50), 60.0, 60.0, 0.12, 0.0, 0.22)


def affecter(o, m):
    o.data.materials.clear()
    o.data.materials.append(m)


# ======================= GEOMETRIE AJOUTEE =======================
def creer_boite(nom, x0, x1, y0, y1, z0, z1, m):
    """Boite en metres Blender (x, y, z)."""
    verts = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me = bpy.data.meshes.new(nom)
    me.from_pydata(verts, [], faces)
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nom, me)
    scene.collection.objects.link(ob)
    if m:
        me.materials.append(m)
    return ob


def boite_cm(nom, x0, x1, z0, z1, h0, h1, m):
    """Boite definie en cm du fichier (x, z) et hauteurs en cm."""
    creer_boite(nom, x0 * 0.01, x1 * 0.01, -z1 * 0.01, -z0 * 0.01, h0 * 0.01, h1 * 0.01, m)


def creer_bouteilles(nom, centres, rayon, longueur, m):
    """Cylindres couches (axe avant-arriere) regroupes en un seul objet. Centres en metres Blender."""
    try:
        bm = bmesh.new()
        for (cx, cy, cz) in centres:
            r = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=12,
                                      radius1=rayon, radius2=rayon, depth=longueur)
            bmesh.ops.rotate(bm, verts=r["verts"], cent=(0.0, 0.0, 0.0),
                             matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
            bmesh.ops.translate(bm, verts=r["verts"], vec=(cx, cy, cz))
        me = bpy.data.meshes.new(nom)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(nom, me)
        scene.collection.objects.link(ob)
        me.materials.append(m)
    except Exception as e:  # noqa: BLE001
        log("bouteilles en volumes simples :", e)
        for (cx, cy, cz) in centres:
            creer_boite(nom, cx - rayon, cx + rayon, cy - longueur / 2, cy + longueur / 2,
                        cz - rayon, cz + rayon, m)


def socle():
    x0, z0, x1, z1 = BBOX_CM
    boite_cm("Orion_Socle", -24, x1, z0, z1, -25, 0, M_SOCLE)       # batiment
    boite_cm("Orion_SocleBalcon", x0, -17, z0, 341, -20, 0, M_SOCLE)  # balcon
    boite_cm("Orion_DalleBalcon", x0, -17, z0, 341, 0, 3, M_BETON)


def garde_corps():
    x0 = BBOX_CM[0]
    for nom, (a, b, c, d) in {
        "O": (x0, x0 + 6, -24, 341),
        "N": (x0, -17, -24, -18),
        "S": (x0, -17, 335, 341),
    }.items():
        boite_cm(f"Orion_GC_{nom}_verre", a, b, c, d, 0.8, 100, M_VERRE)
        boite_cm(f"Orion_GC_{nom}_main", a - 1, b + 1, c - 1, d + 1, 100, 104, M_METAL)


def facade_ouest(h_cm, avec_fenetres):
    """Remplace le mur ouest plein par un mur avec les baies du plan (cm)."""
    x0, x1, z0, z1 = -24.0, -17.0, -24.0, 1132.0
    ouvertures = [(150, 190, 0, 215), (455, 120, 95, 210), (668, 120, 95, 210), (939, 130, 95, 210)]

    def pan(za, zb, ya, yb, m, ep=0.0):
        if zb - za < 0.5 or yb - ya < 0.5:
            return
        boite_cm("Orion_FacadeO", x0 - ep, x1 + ep, za, zb, ya, yb, m)

    if not avec_fenetres:
        pan(z0, z1, 0, h_cm, M_COUPE)
        return
    curseur = z0
    for zc, larg, allege, haut in ouvertures:
        za, zb = zc - larg / 2, zc + larg / 2
        pan(curseur, za, 0, h_cm, M_MUR)
        pan(za, zb, 0, allege, M_MUR)
        pan(za, zb, haut, h_cm, M_MUR)
        curseur = zb
        f = 5
        pan(za, za + f, allege, haut, M_CADRE, 1)
        pan(zb - f, zb, allege, haut, M_CADRE, 1)
        pan(za, zb, haut - f, haut, M_CADRE, 1)
        if allege > 0:
            pan(za, zb, allege, allege + f, M_CADRE, 1)
        boite_cm("Orion_FacadeO_vitre", (x0 + x1) / 2 - 0.5, (x0 + x1) / 2 + 0.5,
                 za + f, zb - f, allege + f, haut - f, M_VERRE)
    pan(curseur, z1, 0, h_cm, M_MUR)


# ======================= MURS, SOLS, OBJETS SUSPENDUS =======================
RE_MUR = re.compile(r"^wall_(\d+)_")
RE_PIECE = re.compile(r"^room_\d+_")

if VUE == "sud-est":
    MURS_PLEINS, MURS_BAS = {1, 4, 20, 21}, {2, 3}
else:
    MURS_PLEINS, MURS_BAS = {1, 2, 20, 21}, {3, 4}
OUEST_PLEIN = 4 in MURS_PLEINS


def murs():
    for o in meshes:
        mm = RE_MUR.match(o.name)
        if not mm:
            continue
        wid = int(mm.group(1))
        if wid in (17, 18, 19, 4):      # balcon et facade ouest : reconstruits
            cacher(o)
            continue
        if wid in MURS_PLEINS:
            h, m = H_MUR, M_MUR
        elif wid in MURS_BAS:
            h, m = H_FACADES_AVANT, M_COUPE
        else:
            h, m = H_SPECIFIQUES.get(wid, H_CLOISONS), M_MUR
        o.scale.z = h / 2.5
        affecter(o, m)
    facade_ouest(H_MUR * 100 if OUEST_PLEIN else H_FACADES_AVANT * 100, OUEST_PLEIN)


def zone_carrelage(x_cm, z_cm):
    if z_cm < 358:
        return False                    # sejour
    if x_cm < 366:
        return z_cm < 555               # cuisine (au-dela : chambres)
    return True                         # entree, couloir, WC, salle de bains


def sols():
    for o in meshes:
        if o.name.startswith("ground"):
            affecter(o, M_PARQUET)
        elif RE_PIECE.match(o.name):
            lo, hi = boite_monde(o)
            if lo.z > 0.5:              # patch de plafond
                cacher(o)
                continue
            cx, cz = (lo.x + hi.x) / 2 / 0.01, -(lo.y + hi.y) / 2 / 0.01
            affecter(o, M_CARREAU if zone_carrelage(cx, cz) else M_PARQUET)


SUSPENDUS = ("Ceiling_lamp", "Circle_Circle", "bulb1_")
LUSTRE_NUM = {"1185", "1186", "1192", "1193"}


def objets_suspendus():
    for o in meshes:
        if o.name.startswith(SUSPENDUS) or o.name in LUSTRE_NUM:
            cacher(o)


# ======================= MOBILIER AJOUTE (absent de appart.glb) =======================
def ajouts():
    bois = mat("Orion_BoisFonce", (0.20, 0.12, 0.07), rough=0.45)
    bois_clair = mat("Orion_BoisTop", (0.30, 0.19, 0.11), rough=0.4)
    sillon = mat("Orion_Sillon", (0.05, 0.03, 0.02), rough=0.6)
    poignee = mat("Orion_Poignee", (0.75, 0.72, 0.65), rough=0.3, metal=0.8)
    sisal = mat("Orion_ArbreChat", (0.80, 0.70, 0.54), rough=1.0)
    tapis_sejour = mat("Orion_TapisSejour", (0.52, 0.55, 0.60), rough=1.0)
    tapis_chambre = mat("Orion_TapisChambre", (0.80, 0.75, 0.68), rough=1.0)

    # buffet contre le mur nord, entre le meuble TV et la cave a vin
    bx0, bx1, bz0, bz1 = 325.0, 497.0, -17.0, 20.0
    boite_cm("Orion_Buffet", bx0, bx1, bz0, bz1, 0, 82, bois)
    boite_cm("Orion_BuffetPlateau", bx0 - 1, bx1 + 1, bz0, bz1 + 1.5, 82, 86, bois_clair)
    largeur = (bx1 - bx0) / 3.0
    for i in (1, 2):
        xs = bx0 + largeur * i
        boite_cm("Orion_BuffetSillon", xs - 0.4, xs + 0.4, bz1 - 0.3, bz1 + 0.2, 4, 80, sillon)
    for i in range(3):
        xc = bx0 + largeur * (i + 0.5)
        boite_cm("Orion_BuffetPoignee", xc - 6, xc + 6, bz1 - 0.2, bz1 + 1.8, 62, 64, poignee)

    # arbre a chat pres de la baie vitree
    x0, x1, z0, z1 = -8.0, 67.0, 277.0, 336.0
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    boite_cm("Orion_ArbreChatBase", x0, x1, z0, z1, 0, 6, sisal)
    boite_cm("Orion_ArbreChatMat", cx - 6, cx + 6, cz - 6, cz + 6, 6, 160, sisal)
    for h, t in ((55, 17), (105, 15), (160, 13)):
        boite_cm("Orion_ArbreChatPlateau", cx - t, cx + t, cz - t, cz + t, h, h + 4, sisal)

    # tapis : sejour (sous la table basse et le canape) et chambre 1 (au pied du lit)
    boite_cm("Orion_TapisSejour", 68, 352, 190, 340, 0, 1.2, tapis_sejour)
    boite_cm("Orion_TapisChambre", 20, 255, 830, 965, 0, 1.2, tapis_chambre)


def cave_a_vin():
    """Cave a vin 50 (l) x 54 (p) x 127 (h) cm, contre le mur nord, tout a droite (mur est)."""
    cx0, cx1, cz0, cz1, ch = 516.0, 566.0, -17.0, 37.0, 127.0
    carcasse = mat("Orion_CaveCarcasse", (0.045, 0.045, 0.05), rough=0.35, metal=0.2)
    etagere = mat("Orion_CaveEtagere", (0.05, 0.04, 0.035), rough=0.5)
    verre = mat("Orion_CaveVerre", (0.10, 0.12, 0.14), rough=0.05, alpha=0.30)
    inox = mat("Orion_CavePoignee", (0.75, 0.72, 0.65), rough=0.3, metal=0.8)
    bouteille = mat("Orion_CaveBouteilles", (0.03, 0.08, 0.04), rough=0.15)
    led = mat("Orion_CaveLedMat", (1.0, 0.85, 0.60), rough=0.5, emis=(1.0, 0.82, 0.55))
    emissif(led, "cave", 8.0, 1.5)
    e = 3.0
    boite_cm("Orion_CaveFond", cx0, cx1, cz0, cz0 + 2, 0, ch, carcasse)
    boite_cm("Orion_CaveCoteG", cx0, cx0 + e, cz0, cz1, 0, ch, carcasse)
    boite_cm("Orion_CaveCoteD", cx1 - e, cx1, cz0, cz1, 0, ch, carcasse)
    boite_cm("Orion_CaveToit", cx0, cx1, cz0, cz1, ch - 4, ch, carcasse)
    boite_cm("Orion_CaveSocle", cx0, cx1, cz0, cz1, 0, 8, carcasse)
    boite_cm("Orion_CaveVitre", cx0 + e, cx1 - e, cz1 - 2.5, cz1 - 1.5, 8, ch - 4, verre)
    boite_cm("Orion_CavePoignee", cx0 + 4, cx0 + 6, cz1, cz1 + 2.5, 30, 100, inox)
    boite_cm("Orion_CaveLED", cx0 + e + 1, cx1 - e - 1, cz1 - 7, cz1 - 5, ch - 7, ch - 5, led)
    larg = (cx1 - e) - (cx0 + e)
    bouteilles = []
    for i in range(5):                      # 5 etageres
        h = 8 + 22 * i
        boite_cm("Orion_CaveEtagere", cx0 + e, cx1 - e, cz0 + 2, cz1 - 3, h, h + 1.2, etagere)
        hc = (h + 1.2 + 3.7) * 0.01
        for k in range(6):                  # 6 bouteilles de large, sur 2 rangees
            xc = (cx0 + e + (k + 0.5) * larg / 6) * 0.01
            for zc in (-3.0, 21.5):
                bouteilles.append((xc, -zc * 0.01, hc))
    creer_bouteilles("Orion_CaveBouteilles", bouteilles, 0.036, 0.235, bouteille)


# ======================= PENDERIES (v8) =======================
def murs_cm():
    """Murs du modele en cm du fichier : (nom, x0, x1, z0, z1)."""
    res = []
    for o in meshes:
        if RE_MUR.match(o.name):
            lo, hi = boite_monde(o)
            res.append((o.name, lo.x / 0.01, hi.x / 0.01, -hi.y / 0.01, -lo.y / 0.01))
    return res


def bbox_cm(noms):
    """Emprise (x0, x1, z0, z1) en cm du fichier d'un groupe d'objets, ou None."""
    pts = []
    for n in noms:
        o = bpy.data.objects.get(n)
        if o is not None:
            lo, hi = boite_monde(o)
            pts.append((lo.x / 0.01, hi.x / 0.01, -hi.y / 0.01, -lo.y / 0.01))
    if not pts:
        return None
    return (min(p[0] for p in pts), max(p[1] for p in pts), min(p[2] for p in pts), max(p[3] for p in pts))


def face_mur(cote, a0, a1, ref, tol=25.0, ep_max=40.0, murs=None):
    """Face (cm) du mur le plus proche de `ref`, cote = 'est' | 'ouest' | 'nord' | 'sud'.
    [a0, a1] = intervalle de l'autre axe que le mur doit recouvrir. Retourne (position, nom du mur) ou None.
    Murs fins seulement (epaisseur <= ep_max) ; face = celle qui regarde la piece."""
    best = None
    for nom, x0, x1, z0, z1 in (murs if murs is not None else murs_cm()):
        if cote in ("est", "ouest"):
            if x1 - x0 > ep_max or min(z1, a1) - max(z0, a0) < 10:
                continue
            cand, ok = (x0, x0 >= ref - tol) if cote == "est" else (x1, x1 <= ref + tol)
        else:
            if z1 - z0 > ep_max or min(x1, a1) - max(x0, a0) < 10:
                continue
            cand, ok = (z0, z0 >= ref - tol) if cote == "sud" else (z1, z1 <= ref + tol)
        if ok and (best is None or abs(cand - ref) < abs(best[0] - ref)):
            best = (cand, nom)
    return best


def armoire(nom, x0, x1, z0, z1, h, face, m_corps, m_sillon, m_poignee):
    """Penderie : caisson + sillons de portes + poignees. face = cote des portes : 'n' 's' 'e' 'o'."""
    boite_cm(nom, x0, x1, z0, z1, 0, h, m_corps)
    sur_x = face in ("n", "s")
    a0, a1 = (x0, x1) if sur_x else (z0, z1)
    n = max(2, round((a1 - a0) / 45.0))
    pas = (a1 - a0) / n
    plan = {"s": z1, "n": z0, "e": x1, "o": x0}[face]
    s = 1.0 if face in ("s", "e") else -1.0
    g = sorted((plan - s * 0.3, plan + s * 0.2))
    p = sorted((plan - s * 0.2, plan + s * 1.8))

    def barre_(suffixe, a, demi, d, ha, hb, m):
        if sur_x:
            boite_cm(f"{nom}_{suffixe}", a - demi, a + demi, d[0], d[1], ha, hb, m)
        else:
            boite_cm(f"{nom}_{suffixe}", d[0], d[1], a - demi, a + demi, ha, hb, m)

    for i in range(1, n):
        barre_("Sillon", a0 + pas * i, 0.4, g, 3, h - 3, m_sillon)
    for i in range(n):
        a = a0 + pas * i + (6.0 if i % 2 == 0 else pas - 6.0)
        barre_("Poignee", a, 1.0, p, 90, 125, m_poignee)


def placer_long_mur(cote, debut, long_cm, prof_cm, ref, borne, murs=None):
    """Penderie plaquee contre un mur nord ou sud, le long de x a partir de `debut`.
    Retourne (x0, x1, z0, z1, face_des_portes) ou None si elle ne tient pas avant `borne` (x)."""
    if debut + long_cm > borne + 0.5:
        return None
    f = face_mur(cote, debut, debut + long_cm, ref, murs=murs)
    if f is None:
        return None
    zm = f[0]
    if cote == "nord":
        return (debut, debut + long_cm, zm, zm + prof_cm, "s")
    return (debut, debut + long_cm, zm - prof_cm, zm, "n")


def placer_mur_est(x_ref, z_debut, long_cm, prof_cm, murs=None):
    """Penderie plaquee contre le mur est (longueur selon z a partir de z_debut), a droite de x_ref."""
    f = face_mur("est", z_debut, z_debut + long_cm, x_ref, murs=murs)
    if f is None:
        return None
    xm = f[0]
    if xm - prof_cm < x_ref - 0.5:
        return None
    return (xm - prof_cm, xm, z_debut, z_debut + long_cm, "o")


def penderies():
    m_corps = mat("Orion_Penderie", (0.84, 0.82, 0.78), rough=0.5)
    m_sillon = mat("Orion_PenderieSillon", (0.30, 0.28, 0.26), rough=0.6)
    m_poignee = mat("Orion_Poignee", (0.75, 0.72, 0.65), rough=0.3, metal=0.8)
    murs = murs_cm()
    for nom, x0, x1, z0, z1 in murs:
        log(f"mur {nom} : x {x0:.0f}-{x1:.0f}, z {z0:.0f}-{z1:.0f}")

    # --- chambre 2 (bureau) : a droite du canape ---
    long2, prof2 = PENDERIE_CH2_CM
    sb = bbox_cm(SOFA_BUREAU)
    if sb is None:
        log("! canape du bureau introuvable : penderie de la chambre 2 ignoree")
    else:
        sx0, sx1, sz0, sz1 = sb
        log(f"canape du bureau : x {sx0:.0f}-{sx1:.0f}, z {sz0:.0f}-{sz1:.0f}")
        res = None
        if PENDERIE_CH2_MUR in ("auto", "nord"):
            est = face_mur("est", sz0, sz1, sx1, murs=murs)
            res = placer_long_mur("nord", sx1 + 1.0, long2, prof2, sz0, est[0] if est else 1e9, murs=murs)
        if res is None and PENDERIE_CH2_MUR in ("auto", "est"):
            res = placer_mur_est(sx1, sz0, long2, prof2, murs=murs)
        if res is None:
            log("! penderie chambre 2 : aucun mur trouve (regarde la liste des murs ci-dessus)")
        else:
            x0, x1, z0, z1, face = res
            armoire("Orion_PenderieCh2", x0, x1, z0, z1, H_PENDERIES_CM, face, m_corps, m_sillon, m_poignee)
            log(f"penderie chambre 2 : x {x0:.0f}-{x1:.0f}, z {z0:.0f}-{z1:.0f}, portes vers '{face}'")

    # --- chambre 1 : a droite du lit ---
    long1, prof1 = PENDERIE_CH1_CM
    bx0, bx1, bz0, bz1 = LIT_CH1_CM
    res = None
    if PENDERIE_CH1_MUR in ("auto", "sud"):
        est = face_mur("est", bz0, bz1, bx1, murs=murs)
        res = placer_long_mur("sud", bx1 + 1.0, long1, prof1, bz1, est[0] if est else 1e9, murs=murs)
    if res is None and PENDERIE_CH1_MUR in ("auto", "est"):
        res = placer_mur_est(bx1, bz1 - long1, long1, prof1, murs=murs)   # alignee sur la tete de lit
    if res is None:
        log("! penderie chambre 1 : aucun mur trouve (regarde la liste des murs ci-dessus)")
    else:
        x0, x1, z0, z1, face = res
        armoire("Orion_PenderieCh1", x0, x1, z0, z1, H_PENDERIES_CM, face, m_corps, m_sillon, m_poignee)
        log(f"penderie chambre 1 : x {x0:.0f}-{x1:.0f}, z {z0:.0f}-{z1:.0f}, portes vers '{face}'")


# ======================= RETOUCHES DU MODELE ET PC =======================
def deplacer(noms, dx_cm=0.0, dz_cm=0.0, dh_cm=0.0):
    """Deplace des objets du modele. Valeurs ABSOLUES par rapport a l'origine : on peut relancer le script."""
    for nom in noms:
        o = bpy.data.objects.get(nom)
        if o is None:
            log("objet introuvable :", nom)
            continue
        if "orion_loc0" not in o:
            o["orion_loc0"] = list(o.location)
        x0, y0, z0 = o["orion_loc0"]
        o.location = (x0 + dx_cm, y0 - dz_cm, z0 + dh_cm)


PREFIXES_PC = ("Boolean_", "boitier", "bouttondvd", "Cube_", "diode", "dvd", "jack", "rackdvd",
               "reset", "start", "volumedvd")


def retouches_modele():
    # canape du bureau colle au mur nord (12 cm) et au mur ouest (11 cm)
    deplacer(SOFA_BUREAU, dx_cm=-11.0, dz_cm=-12.0)
    # TV du bureau plus haute
    deplacer(("2167", "2168", "2169", "2170"), dh_cm=TV_BUREAU_RELEVEE_CM)
    # ecran pose sur le bureau (il etait au sol) : hauteur ECRAN_HAUTEUR_CM, decalage ECRAN_DZ_CM
    deplacer([o.name for o in meshes if o.name.startswith("monitorLCD")], dz_cm=ECRAN_DZ_CM, dh_cm=ECRAN_HAUTEUR_CM)
    # ancienne tour de PC masquee : remplacee par le PC de la photo
    for o in meshes:
        if o.name.startswith(PREFIXES_PC):
            cacher(o)
    bpy.context.view_layer.update()   # v8 : les penderies lisent la position du canape apres deplacement


def trouver_photo(nom):
    if os.path.isabs(nom) and os.path.isfile(nom):
        return nom
    dossiers = []
    for t in bpy.data.texts:
        if t.filepath:
            dossiers.append(os.path.dirname(bpy.path.abspath(t.filepath)))
    dossiers.append(bpy.path.abspath("//"))
    home = os.path.expanduser("~")
    for d in ("Downloads", "Telechargements", "Desktop", "Bureau", "Documents"):
        dossiers.append(os.path.join(home, d))
    for d in dossiers:
        p = os.path.join(d, nom)
        if os.path.isfile(p):
            return p
    return None


def mat_photo(nom, img):
    m = bpy.data.materials.get(nom) or bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img
    nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(t.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1.0 if soir else 0.25
    b.inputs["Roughness"].default_value = 0.4
    nt.links.new(b.outputs["BSDF"], out.inputs["Surface"])
    return m


def creer_pc(nom, x0, x1, z0, z1, h0, h1, mats):
    """Boitier pose avec son grand cote parallele au bord du bureau (axe est-ouest).
    La photo entiere est collee sur les deux grandes faces : sud (vue de la camera) et nord (cote chaise).
    Dimensions en cm du fichier (x, z) et hauteurs en cm."""
    X0, X1 = x0 * 0.01, x1 * 0.01
    Y0, Y1 = -z1 * 0.01, -z0 * 0.01
    Z0, Z1 = h0 * 0.01, h1 * 0.01
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z)) for z in (Z0, Z1) for y in (Y0, Y1) for x in (X0, X1)]
    for f in [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]:
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        if n.y < -0.9:        # face sud : photo vue de l'exterieur, de l'ouest vers l'est
            f.material_index = 1
            for lo in f.loops:
                p = lo.vert.co
                lo[uv].uv = ((p.x - X0) / (X1 - X0), (p.z - Z0) / (Z1 - Z0))
        elif n.y > 0.9:       # face nord : photo vue de l'exterieur, de l'est vers l'ouest
            f.material_index = 1
            for lo in f.loops:
                p = lo.vert.co
                lo[uv].uv = ((X1 - p.x) / (X1 - X0), (p.z - Z0) / (Z1 - Z0))
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(nom, me)
    scene.collection.objects.link(ob)


PC_LUM = None   # position (m Blender) de la lumiere cyan interieure du PC, remplie par pc_hyte()


def pc_hyte():
    """PC type HYTE Y60 (photo) : chassis noir, vitre panoramique sur un grand cote et un petit cote,
    deux ventilateurs a anneaux cyan, carte graphique verticale, eclairage cyan. Dimensions PC_DIM_CM."""
    global PC_LUM
    L, l, H = PC_DIM_CM
    X0, Z0 = PC_X0_CM, PC_Z0_CM
    h0 = 75.0 if PC_SUR_PLATEAU else 0.0
    est, nord = PC_VITRE_COURTE == "est", PC_VITRE_LONGUE == "nord"
    noir = mat("Orion_PCBoitier", (0.03, 0.03, 0.035), rough=0.35, metal=0.3)
    verre = mat("Orion_PCVerre", (0.05, 0.07, 0.08), rough=0.03, alpha=0.12)
    gris = mat("Orion_PCInterieur", (0.055, 0.06, 0.065), rough=0.5, metal=0.3)
    cyan = mat("Orion_PCCyan", (0.0, 0.8, 1.0), rough=0.4, emis=(0.0, 0.8, 1.0))
    blanc = mat("Orion_PCBouton", (0.9, 0.95, 1.0), rough=0.4, emis=(0.9, 0.95, 1.0))
    emissif(cyan, "pc", 8.0, 4.0)
    emissif(blanc, "pc", 3.0, 3.0)

    def b(nom, a0, a1, b0, b1, ha, hb, m):
        """a : depuis la petite vitre le long du grand cote ; b : depuis la grande vitre vers l'interieur ;
        ha, hb : hauteurs depuis la base du PC (cm)."""
        xs = sorted((X0 + L - a0, X0 + L - a1) if est else (X0 + a0, X0 + a1))
        zs = sorted((Z0 + b0, Z0 + b1) if nord else (Z0 + l - b0, Z0 + l - b1))
        boite_cm(f"Orion_PC_{nom}", xs[0], xs[1], zs[0], zs[1], h0 + ha, h0 + hb, m)

    hh = H - 4.0
    b("Base", 0, L, 0, l, 0, 4.5, noir)
    b("Toit", 0, L, 0, l, hh, H, noir)
    b("Dos", 0, L, l - 2, l, 4.5, hh, noir)
    b("BoutPlein", L - 2, L, 0, l, 4.5, hh, noir)
    b("Montant", 0, 1.5, 0, 1.5, 4.5, hh, noir)
    b("VitreLongue", 1.5, L - 2, 0, 0.5, 4.5, hh, verre)
    b("VitreCourte", 0, 0.5, 1.5, l - 2, 4.5, hh, verre)
    b("CarteMere", 3, L - 4, l - 5, l - 2, 8, hh - 2, gris)
    b("GPU", 4, 8, 4, 24, 8, 34, gris)
    b("GPU_led", 4, 8, 4, 24, 34, 34.8, cyan)
    for i in range(2):                       # deux ventilateurs empiles contre la grande vitre, cote plein
        h_a = 12.0 + 14.6 * i
        b("Ventilo", L - 20, L - 5, 3, 6, h_a, h_a + 14.4, gris)
        for nom, (a0, a1, ha, hb) in {
            "H": (L - 20, L - 5, h_a + 13.8, h_a + 14.4), "B": (L - 20, L - 5, h_a, h_a + 0.6),
            "G": (L - 20, L - 19.4, h_a, h_a + 14.4), "D": (L - 5.6, L - 5, h_a, h_a + 14.4),
        }.items():
            b(f"Anneau{i}{nom}", a0, a1, 2.6, 3, ha, hb, cyan)
    b("LedSol_long", 3, L - 3, 1.5, 2.5, 4.5, 5.3, cyan)
    b("LedSol_court", 1.5, 2.5, 2.5, l - 3, 4.5, 5.3, cyan)
    b("Bouton", 18, 20.5, -0.3, 0.2, 1.5, 3.0, blanc)
    ax = 14.0
    PC_LUM = pos(X0 + L - ax if est else X0 + ax, Z0 + 14.0 if nord else Z0 + l - 14.0, (h0 + 25.0) * 0.01)
    log(f"PC : x {X0:.1f}-{X0 + L:.1f}, z {Z0:.1f}-{Z0 + l:.1f}, h {h0:.0f}-{h0 + H:.1f} cm "
        f"(grande vitre {PC_VITRE_LONGUE}, petite vitre {PC_VITRE_COURTE})")


essayer("murs", murs)
essayer("sols", sols)
essayer("objets suspendus", objets_suspendus)
essayer("retouches du modele", retouches_modele)
essayer("socle", socle)
essayer("garde-corps", garde_corps)
if AJOUTS:
    essayer("mobilier ajoute", ajouts)
    essayer("cave a vin", cave_a_vin)
    essayer("penderies", penderies)
essayer("PC", pc_hyte)

# ======================= LUMIERES =======================
CHAUD = (1.0, 0.78, 0.52)
LED_TV = (0.25, 0.45, 1.0)
PLAY_G = (0.95, 0.25, 0.85)
PLAY_D = (0.20, 0.55, 1.00)
BANDE_SEJOUR = (0.55, 0.35, 1.0)
BUREAU = (0.90, 0.35, 0.90)

# mesh du modele -> (appareil, gain) : les memes que dans lampMeshes.js
LAMPES_MESHES = {
    'Table_lamp_003_7996_1159': ('hueplay-bureau-gauche', 0.6),
    'Table_lamp_003_31128_1161': ('hueplay-bureau-gauche', 1.0),
    'Table_lamp_003_39828_1165': ('hueplay-bureau-gauche', 1.0),
    'Table_lamp_003_7996_1168': ('hueplay-bureau-droite', 0.6),
    'Table_lamp_003_31128_1170': ('hueplay-bureau-droite', 1.0),
    'Table_lamp_003_39828_1174': ('hueplay-bureau-droite', 1.0),
}
COULEUR_APPAREIL = {'hueplay-bureau-gauche': BUREAU, 'hueplay-bureau-droite': BUREAU}


def emission_meshes():
    for nom, (appareil, gain) in LAMPES_MESHES.items():
        o = bpy.data.objects.get(nom)
        if o is None:
            continue
        for i, slot in enumerate(o.material_slots):
            if slot.material is None:
                continue
            # copie unique par emplacement : relancer le script ne recopie pas la copie
            m = bpy.data.materials.get(f"Orion_Emis_{nom}_{i}")
            if m is None:
                m = slot.material.copy()
                m.name = f"Orion_Emis_{nom}_{i}"
            slot.material = m
            b = principled(m)
            if b is None:
                continue
            b.inputs["Emission Color"].default_value = (*COULEUR_APPAREIL[appareil], 1.0)
            emissif(m, f"lampes_bureau_{appareil.split('-')[-1]}", 3.0 * gain)   # v9 : 10 -> 3 (globes blancs a cause de AgX)


def lampe(nom, p, couleur, watts, groupe, rayon=0.06):
    d = bpy.data.lights.new(nom, 'POINT')
    d.color = couleur
    d.energy = watts
    d.shadow_soft_size = rayon
    o = bpy.data.objects.new(nom, d)
    o.location = p
    scene.collection.objects.link(o)
    LUMIERES_OBJ.setdefault(groupe, []).append(o)
    ANCRES.setdefault(groupe, []).append(p)


def barre(nom, x0, x1, z0, z1, h0, h1, couleur, groupe):
    m = mat(f"Orion_Led_{nom}", couleur, rough=0.4, emis=couleur, force=0.0)
    emissif(m, groupe, 4.0)   # v9 : 14 -> 4 (rubans brules en blanc)
    boite_cm(f"Orion_{nom}", x0, x1, z0, z1, h0, h1, m)


def lumieres_soir():
    # plafonniers : (nom, x cm, z cm, hauteur m, watts, groupe)
    for nom, x, z, h, w, groupe in [
        ("cuisine", 183.7, 455.2, 1.9, 70, "plafonnier_cuisine"),
        ("entree", 470, 450, 1.95, 80, "plafonnier_entree"),
        ("degagement", 422, 685, 1.95, 80, "plafonnier_degagement"),
        ("bureau", 179, 667.8, 1.95, 90, "plafonnier_bureau"),
        ("chambre1", 175.5, 939.5, 1.95, 90, "plafonnier_chambre1"),
        ("wc", 522.8, 783.9, 1.95, 40, "plafonnier_wc"),
        ("sdb", 456, 1029.1, 1.95, 70, "plafonnier_sdb"),
    ]:
        lampe(f"Orion_lum_{nom}", pos(x, z, h), CHAUD, w, groupe)
    # lustre du sejour : 5 globes
    for i, x in enumerate([185.7, 220.9, 269.3, 304.5, 339.7], start=1):
        lampe(f"Orion_lum_lustre{i}", pos(x, 167, 1.9), CHAUD, 45, "lustre_sejour")
    # lampes de table du bureau
    for nom, x in (("g", 112.0), ("d", 203.6)):
        lampe(f"Orion_lum_bureau_table_{nom}", pos(x, 799.5, 0.95), BUREAU, 25, f"lampes_bureau_{'gauche' if nom == 'g' else 'droite'}")
    # ruban LED derriere la TV + barres Hue Play
    lampe("Orion_lum_led_tv", pos(213, -13, 1.35), LED_TV, 40, "ruban_tv", 0.15)
    lampe("Orion_lum_playG", pos(140, 12, 0.60), PLAY_G, 18, "hueplay_tv_gauche")
    lampe("Orion_lum_playD", pos(292, 12, 0.60), PLAY_D, 18, "hueplay_tv_droite")
    # ruban au-dessus du canape (lumiere seule, sans objet visible)
    lampe("Orion_lum_bande_sejour", pos(207, 300, 1.2), BANDE_SEJOUR, 30, "bande_sejour", 0.2)
    if PC_LUM is not None:
        lampe("Orion_lum_pc", PC_LUM, (0.1, 0.8, 1.0), 25, "pc", 0.08)
    if AJOUTS:
        lampe("Orion_lum_cave", pos(541, 10, 0.85), (1.0, 0.82, 0.55), 12, "cave", 0.1)


def objets_lumineux():
    barre("led_tv", 138, 287, -17.5, -16.5, 97, 171, LED_TV, "ruban_tv")
    barre("play_g", 128, 152, 10, 13, 55, 58, PLAY_G, "hueplay_tv_gauche")
    barre("play_d", 280, 304, 10, 13, 55, 58, PLAY_D, "hueplay_tv_droite")


if LUMIERES not in ("toutes", "aucune") and LUMIERES not in GROUPES_LUMIERE:
    raise RuntimeError(f"LUMIERES inconnu : {LUMIERES!r}. Valeurs : toutes, aucune, ou un de {GROUPES_LUMIERE}")
essayer("lampes de table", emission_meshes)
essayer("rubans", objets_lumineux)
essayer("lumieres", lumieres_soir)     # toujours creees : cachees par appliquer_etat() hors soir

# soleil (jour) et lumiere d'ambiance : energie et couleur fixees par appliquer_etat()
sun_d = bpy.data.lights.new("Orion_Soleil", 'SUN')
sun_d.angle = math.radians(3)
sun_d.color = (1.0, 0.93, 0.82)
sun = bpy.data.objects.new("Orion_Soleil", sun_d)
scene.collection.objects.link(sun)
sun.rotation_euler = (0.0, math.radians(-45), math.radians(15))

fill_d = bpy.data.lights.new("Orion_Ambiance", 'AREA')
fill_d.shape = 'RECTANGLE'
fill_d.size, fill_d.size_y = 16.0, 20.0
fill = bpy.data.objects.new("Orion_Ambiance", fill_d)
fill.location = (2.0, -5.5, 9.0)
scene.collection.objects.link(fill)


# ======================= FOND (degrade sombre) =======================
def fond():
    w = scene.world or bpy.data.worlds.new("Orion_Monde")
    scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(tc.outputs["Window"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Y"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[1].position = 1.0
    MONDE["ramp"], MONDE["bg"] = ramp, bg


essayer("fond", fond)


def appliquer_etat(soir_on, groupes=(), calque=False):
    """v9 : fixe jour / soir, les groupes de lumieres allumes, et le mode calque. Relancable.
    calque = un seul groupe sur fond noir, sans soleil ni ambiance (le calque ne contient que sa lumiere)."""
    groupes = frozenset(groupes)
    sun_d.energy = 0.0 if soir_on else 3.5
    fill_d.energy = 0.0 if calque else (SOIR_AMBIANCE if soir_on else 700.0)
    fill_d.color = (0.55, 0.65, 1.0) if soir_on else (1.0, 0.96, 0.90)
    bg, ramp = MONDE["bg"], MONDE["ramp"]
    if soir_on:
        bas, haut = (0.05, 0.02, 0.05, 1), (0.01, 0.02, 0.06, 1)
        bg.inputs["Strength"].default_value = 0.0 if calque else SOIR_MONDE
    else:
        bas, haut = (0.10, 0.035, 0.07, 1), (0.03, 0.05, 0.12, 1)
        bg.inputs["Strength"].default_value = 1.3
    ramp.color_ramp.elements[0].color = bas
    ramp.color_ramp.elements[1].color = haut
    scene.view_settings.exposure = 0.0 if soir_on else -0.6
    for groupe, objets in LUMIERES_OBJ.items():
        for o in objets:
            o.hide_render = not (soir_on and groupe in groupes)
    for m, groupe, force_soir, force_jour in EMISSIFS:
        if soir_on:
            force = force_soir if groupe in groupes else 0.0
        else:
            force = force_jour
        b = principled(m)
        if b is not None:
            b.inputs["Emission Strength"].default_value = force


# ======================= CAMERA (orthographique) =======================
x0, z0, x1, z1 = BBOX_CM
cible = pos((x0 + x1) / 2, (z0 + z1) / 2, 0.8)
el = math.radians(ELEVATION)
sens = 1.0 if VUE == "sud-est" else -1.0
direction = Vector((sens * math.cos(el) * 0.7071, -math.cos(el) * 0.7071, math.sin(el)))

cam_d = bpy.data.cameras.new("Orion_Camera")
cam_d.type = 'ORTHO'
cam_d.ortho_scale = ((x1 - x0) + (z1 - z0)) * 0.01 / 1.4142 * 1.25
cam_d.clip_start = 0.1
cam_d.clip_end = 300.0
cam = bpy.data.objects.new("Orion_Camera", cam_d)
cam.location = cible + direction * 80.0
cam.rotation_euler = (cible - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(cam)
scene.camera = cam

# ======================= RENDU =======================
scene.render.resolution_x, scene.render.resolution_y = RESOLUTION
scene.render.resolution_percentage = 100


def moteur():
    if QUALITE == "final":
        scene.render.engine = 'CYCLES'
        scene.cycles.samples = 128
        scene.cycles.use_denoising = True
        scene.cycles.max_bounces = 6
        try:
            prefs = bpy.context.preferences.addons['cycles'].preferences
            for t in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
                try:
                    prefs.compute_device_type = t
                    prefs.get_devices()
                    gpus = [d for d in prefs.devices if d.type != 'CPU']
                    if gpus:
                        for d in prefs.devices:
                            d.use = d.type != 'CPU'
                        scene.cycles.device = 'GPU'
                        log("GPU utilise :", t)
                        return
                except Exception:  # noqa: BLE001
                    continue
        except Exception:  # noqa: BLE001
            pass
        scene.cycles.device = 'CPU'
        log("Rendu Cycles sur le processeur (plus lent)")
    else:
        for eng in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
            try:
                scene.render.engine = eng
                break
            except TypeError:
                continue
        try:
            scene.eevee.use_raytracing = True
            scene.eevee.taa_render_samples = 64
        except Exception:  # noqa: BLE001
            pass
        # beaucoup de lampes le soir : on agrandit le pool d'ombres (sinon "Shadow buffer full")
        for taille in ('2048', '1024', '512'):
            try:
                scene.eevee.shadow_pool_size = taille
                log("Pool d'ombres EEVEE :", taille, "Mo")
                break
            except Exception:  # noqa: BLE001
                continue


def etalonnage():
    scene.view_settings.view_transform = 'AgX'
    for look in ("AgX - Medium High Contrast", "Medium High Contrast", "AgX - High Contrast", "High Contrast"):
        try:
            scene.view_settings.look = look
            break
        except TypeError:
            continue


def groupes_choisis():
    if LUMIERES == "toutes":
        return GROUPES_LUMIERE
    if LUMIERES == "aucune":
        return ()
    return (LUMIERES,)


def verifier_pc():
    """v9 : un rayon par piece du PC, lance depuis la camera. Dit si l'ecran ou autre chose le cache.
    Ne modifie rien."""
    parties = [o for o in bpy.data.objects if o.name.startswith("Orion_PC_") and o.type == 'MESH']
    if not parties:
        log("PC : aucune piece a verifier")
        return
    bpy.context.view_layer.update()
    cam = scene.camera
    fwd = (cam.matrix_world.to_3x3() @ Vector((0.0, 0.0, -1.0))).normalized()
    dg = bpy.context.evaluated_depsgraph_get()
    touches = {}
    for o in parties:
        lo, hi = boite_monde(o)
        centre = (lo + hi) / 2
        ok, _loc, _nor, _idx, hit, _mat = scene.ray_cast(dg, centre - fwd * 60.0, fwd)
        nom = hit.name if ok and hit else "rien"
        touches[nom] = touches.get(nom, 0) + 1
    arretes = sum(v for k, v in touches.items() if k.startswith("Orion_PC_"))
    log(f"PC : {arretes}/{len(parties)} rayons atteignent le PC en premier. Premier objet touche : {touches}")
    if arretes < len(parties):
        log("PC : cache partiellement par un autre objet (ecran ?). Baisse ECRAN_HAUTEUR_CM ou change ECRAN_DZ_CM.")


def ecrire_lampes(dossier):
    """lampes.json : position 2D normalisee (0..1, origine en haut a gauche) de chaque groupe.

    x/y = projection de la lampe elle-meme ; xSol/ySol = projection du point au sol
    sous la lampe. La camera est orthographique a 35 deg : une lampe de plafond
    (1,95 m) sort ~16,8 % plus haut dans l'image que sa piece. Pour des pastilles
    tactiles, utiliser xSol/ySol (la pastille reste dans la bonne piece).
    """
    cam = scene.camera
    res = {"image": {"largeur": scene.render.resolution_x, "hauteur": scene.render.resolution_y}, "groupes": {}}
    for groupe in GROUPES_LUMIERE:
        pts = ANCRES.get(groupe)
        if not pts:
            log("pas de lampe pour le groupe", groupe)
            continue
        centre = sum(pts, Vector((0.0, 0.0, 0.0))) / len(pts)
        co = world_to_camera_view(scene, cam, centre)
        sol = Vector((centre.x, centre.y, 0.0))
        co_sol = world_to_camera_view(scene, cam, sol)
        res["groupes"][groupe] = {
            "x": round(co.x, 4),
            "y": round(1.0 - co.y, 4),
            "xSol": round(co_sol.x, 4),
            "ySol": round(1.0 - co_sol.y, 4),
        }
    with open(os.path.join(dossier, "lampes.json"), "w", encoding="utf-8") as f:
        json.dump(res, f, indent=2, ensure_ascii=False)
    log("lampes.json ecrit")


def exporter():
    """v9 : jour, soir tout allume, soir de base, puis un calque par groupe, et lampes.json."""
    dossier = DOSSIER_EXPORT
    os.makedirs(os.path.join(dossier, "calques"), exist_ok=True)
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.film_transparent = False
    rendus = [
        ("jour.png", False, (), False),
        ("soir_tout_allume.png", True, GROUPES_LUMIERE, False),
        ("soir_base.png", True, (), False),
    ]
    rendus += [(os.path.join("calques", f"{g}.png"), True, (g,), True) for g in GROUPES_LUMIERE]
    for nom, soir_on, groupes, calque in rendus:
        appliquer_etat(soir_on, groupes, calque)
        scene.render.filepath = os.path.join(dossier, nom)
        log("rendu", nom)
        bpy.ops.render.render(write_still=True)
    ecrire_lampes(dossier)
    log("Export termine :", dossier)


essayer("moteur de rendu", moteur)
essayer("etalonnage", etalonnage)
essayer("etat de la scene", lambda: appliquer_etat(soir, groupes_choisis()))
if VERIF_PC:
    essayer("visibilite du PC", verifier_pc)
if EXPORT_COMPLET:
    essayer("export complet", exporter)

log(f"Termine : ambiance {AMBIANCE}, lumieres {LUMIERES}, vue {VUE}, qualite {QUALITE}. Appuie sur F12.")


def popup(texte):
    def draw(self, context):
        self.layout.label(text=texte)
    try:
        bpy.context.window_manager.popup_menu(draw, title="Orion", icon='INFO')
    except Exception:  # noqa: BLE001
        pass


popup(f"Maquette prete ({AMBIANCE}). Appuie sur F12 pour le rendu.")
