import bpy,time,json,os,sys,traceback
D='model-source/refonte-3d/'
J=json.load(open(D+'job.json'))
LOG=open(D+'v10.log','w')
def dit(*a): LOG.write(' '.join(map(str,a))+'\n');LOG.flush()
try:
    t0=time.time()
    bpy.ops.wm.open_mainfile(filepath=D+'v9.blend')
    src=open('orion_rendu_maquette_v9.py',encoding='utf-8').read().split('def popup(')[0]
    def sub(a,b):
        global src
        assert a in src,a
        src=src.replace(a,b)
    sub('QUALITE = "apercu"','QUALITE = "final"');sub('EXPORT_COMPLET = True','EXPORT_COMPLET = False') if 'EXPORT_COMPLET = True ' in src.split('# =====',2)[1] else None
    sub('H_PENDERIES_CM = 200.0','H_PENDERIES_CM = 90.0')      # coupees comme les cloisons : elles cachaient lit et bureau
    sub('rayon=0.06','rayon=0.14')                               # ombres plus douces
    sub('barre("led_tv", 138, 287, -17.5, -16.5, 97, 171','barre("led_tv", 147, 278, -17.5, -16.5, 106, 162')
    sub('pos(213, -13, 1.35), LED_TV, 40','pos(213, -16, 1.35), LED_TV, 55')
    sub('pan(za, zb, haut - f, haut, M_CADRE, 1)','pan(za + f, zb - f, haut - f, haut, M_CADRE, 1)');sub('pan(za, zb, allege, allege + f, M_CADRE, 1)','pan(za + f, zb - f, allege, allege + f, M_CADRE, 1)')
    sub('o.scale.z = h / 2.5','o.scale.z = (h + wid * 0.0004) / 2.5');sub('100, 104, M_METAL','100, 104 + 0.1 * "ONS".index(nom), M_METAL')
    exec(compile(src,'v9','exec'),globals())
    N=lambda m:m.node_tree
    def bruit(m,entree,c1,c2,echelle,etire=(1,1,1),coord='Object',detail=6):
        nt=N(m);tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=etire
        no=nt.nodes.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=echelle;no.inputs['Detail'].default_value=detail
        ra=nt.nodes.new('ShaderNodeValToRGB');ra.color_ramp.elements[0].position=.3;ra.color_ramp.elements[1].position=.7
        ra.color_ramp.elements[0].color=(*c1,1);ra.color_ramp.elements[1].color=(*c2,1)
        nt.links.new(tc.outputs[coord],mp.inputs[0]);nt.links.new(mp.outputs[0],no.inputs['Vector']);nt.links.new(no.outputs['Fac'],ra.inputs[0])
        return ra.outputs[0]
    def relief(m,sortie,force,dist):
        nt=N(m);b=nt.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=force;b.inputs['Distance'].default_value=dist
        nt.links.new(sortie,b.inputs['Height']);nt.links.new(b.outputs[0],principled(m).inputs['Normal'])
    # --- sols : un seul par piece, plus de surfaces superposees (boites en metres) ---
    def sol(nom,c1,c2,joint,w,h,ep,dec,rough,bois):
        m=mat_briques(nom,c1,c2,joint,w,h,ep,dec,rough);nt=N(m);br=next(n for n in nt.nodes if n.type=='TEX_BRICK');p=principled(m)
        if bois:
            v=bruit(m,None,(.62,.62,.62),(1.12,1.1,1.06),3.2,(1.2,22,1))
            mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1
            nt.links.new(br.outputs['Color'],mx.inputs[6]);nt.links.new(v,mx.inputs[7]);nt.links.new(mx.outputs[2],p.inputs['Base Color'])
        inv=nt.nodes.new('ShaderNodeInvert');nt.links.new(br.outputs['Fac'],inv.inputs['Color']);relief(m,inv.outputs[0],.35,.002)
        return m
    PARQ=sol('V10_Parquet',(.60,.41,.25),(.47,.31,.18),(.16,.10,.06),1.25,.145,.0022,.37,.38,True)
    CARR=sol('V10_Carrelage',(.62,.61,.585),(.56,.555,.535),(.36,.355,.34),.60,.60,.0035,0,.28,False)
    for o in meshes:
        if o.name.startswith('ground') or RE_PIECE.match(o.name): cacher(o)
    boite_cm('Orion_V10_SolBois',-17,570,-20,1129,-1,.3,PARQ)
    for i,(a,b,c,d) in enumerate([(-17,362,362,552),(366,570,362,1129)]): boite_cm(f'Orion_V10_SolCar{i}',a,b,c,d,.3,.6,CARR)
    # --- cuisine : plans de travail, evier, plaque remontee, poignees ---
    PLAN=mat('V10_Plan',(.70,.68,.64),rough=.25);N(PLAN).links.new(bruit(PLAN,None,(.60,.58,.545),(.80,.785,.75),9),principled(PLAN).inputs['Base Color'])
    INOX=mat('V10_Inox',(.62,.63,.64),rough=.22,metal=1);NOIR=mat('V10_Noir',(.02,.02,.022),rough=.08)
    boite_cm('Orion_V10_PlanS',-17,237,491,552,79,83,PLAN);boite_cm('Orion_V10_PlanN',-17,229,362,429,79,83,PLAN)
    boite_cm('Orion_V10_EvierBord',128,186,503,541,83,83.6,INOX);boite_cm('Orion_V10_EvierFond',131,183,506,538,83.5,83.8,mat('V10_InoxF',(.20,.205,.21),rough=.35,metal=1))
    boite_cm('Orion_V10_Robinet',155,158,543,546,83,108,INOX);boite_cm('Orion_V10_RobinetBec',155,158,526,546,106,108.5,INOX)
    deplacer([o.name for o in meshes if o.name.startswith('Stovetop')],dh_cm=83.5)
    boite_cm('Orion_V10_Plaque',44,103,500,548,83,84.2,NOIR)
    ANN=mat('V10_Foyer',(.22,.22,.23),rough=.3)
    for i,(x,z,r) in enumerate([(58,512,9),(58,535,7),(87,512,7),(87,535,10)]):
        bpy.ops.mesh.primitive_torus_add(major_radius=r*.01,minor_radius=.0025,major_segments=48,minor_segments=8,location=pos(x,z,.843));o=bpy.context.object;o.name=f'Orion_V10_Foyer{i}';o.data.materials.append(ANN)
    # --- plinthes : detachent les murs du sol ---
    PL=mat('V10_Plinthe',(.88,.86,.82),rough=.5)
    boite_cm('Orion_V10_PlintheO2',-17.2,-15.2,-8,55,0.2,8,PL);boite_cm('Orion_V10_PlintheO',-17,-15.4,245,1129,0.3,8,PL);boite_cm('Orion_V10_PlintheN',122,570,-20,-18.4,.3,8,PL)
    for o in list(bpy.data.objects):
        if o.name.startswith('Orion_Penderie') and 'Poignee' in o.name: bpy.data.objects.remove(o,do_unlink=True)
    # --- matieres ---
    N(M_MUR).links.new(bruit(M_MUR,None,(.86,.83,.775),(.92,.895,.85),1.4),principled(M_MUR).inputs['Base Color'])
    principled(M_VERRE).inputs['Alpha'].default_value=.10
    b=principled(M_VERRE);b.inputs['Base Color'].default_value=(.55,.70,.85,1)
    for m in bpy.data.materials:
        if m.name in('Sofa_fabric','Pillows_Sectional_Sofa_126_13660_1177','Blanket','Sheet','Pillows','Seat_Chair7_1341') and m.use_nodes and principled(m):
            p=principled(m);p.inputs['Roughness'].default_value=.95;p.inputs['Sheen Weight'].default_value=.35;relief(m,bruit(m,None,(0,0,0),(1,1,1),260,detail=2),.18,.002)
        if m.name in('Orion_TapisSejour','Orion_TapisChambre'): relief(m,bruit(m,None,(0,0,0),(1,1,1),90,detail=3),.7,.01)
    # coupe des murs : lisible la nuit
    for m in(M_COUPE,M_SOCLE): principled(m).inputs['Base Color'].default_value=(.42,.36,.40,1)
    # --- aretes adoucies sur les meubles ajoutes ---
    for o in bpy.data.objects:
        if o.type=='MESH' and o.name.startswith(('Orion_Buffet','Orion_Penderie','Orion_Cave','Orion_ArbreChat','Orion_Tapis','Orion_V10_Plan','Orion_V10_Evier')) and 'vitre' not in o.name and min(o.dimensions)>.012:
            md=o.modifiers.new('Arete','BEVEL');md.width=.006;md.segments=3
    sun_d.angle=math.radians(1.6);sun_d.color=(1,.90,.76)
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.cycles.use_adaptive_sampling=True;scene.cycles.max_bounces=8;scene.cycles.sample_clamp_indirect=4
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    face=bpy.data.lights.new('Orion_V10_Face','SUN');face.angle=1.2;fo=bpy.data.objects.new('Orion_V10_Face',face);scene.collection.objects.link(fo);fo.rotation_euler=cam.rotation_euler;face.use_shadow=True
    v9etat=appliquer_etat
    def appliquer_etat(soir_on,groupes=(),calque=False):
        v9etat(soir_on,groupes,calque)
        face.energy=0 if calque else(.16 if soir_on else .55);face.color=(.6,.7,1) if soir_on else (1,.95,.88)
        if not soir_on: sun_d.energy=5.4;fill_d.energy=620;scene.view_settings.exposure=-.1;MONDE['bg'].inputs['Strength'].default_value=1.3*2**-.5
    dit('pret',time.time()-t0,scene.cycles.device)
    scene.render.resolution_percentage=J['pc'];scene.cycles.samples=J['spp']
    scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB'
    for nom in J['rendus']:
        t=time.time()
        if nom=='jour': appliquer_etat(False)
        elif nom=='base': appliquer_etat(True)
        elif nom=='tout': appliquer_etat(True,GROUPES_LUMIERE)
        else: appliquer_etat(True,[g for g in GROUPES_LUMIERE if g.startswith(nom)],True)
        scene.render.filepath=D+J['dir']+'/'+nom+'.png';bpy.ops.render.render(write_still=True);dit(nom,time.time()-t)
except Exception: dit(traceback.format_exc())
dit('FIN')
