import bpy,time,json,os,sys,traceback
D='model-source/refonte-3d/'
J=json.load(open(D+'job11.json'))
LOG=open(D+'v11.log','w')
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
    # ---------- PortaSplit devant la baie (518 x 340 x 646 mm, groupe exterieur 500 x 260 x 438 mm) ----------
    BL=mat('V11_Blanc',(.86,.85,.82),rough=.4);TX=mat('V11_Textile',(.42,.41,.40),rough=.95);relief(TX,bruit(TX,None,(0,0,0),(1,1,1),320,detail=1),.3,.002)
    GC=mat('V11_Groupe',(.66,.675,.665),rough=.6);GF=mat('V11_Fonce',(.03,.034,.04),rough=.6);AF=mat('V11_Afficheur',(.8,.95,1),rough=.4,emis=(.75,.93,1),force=1.2)
    px0,px1,pz0,pz1=2,36,92,143.8
    def doux(n0,larg):
        o=bpy.data.objects[n0] if n0 in bpy.data.objects else None
        md=o.modifiers.new('Arete','BEVEL');md.width=larg;md.segments=4
    boite_cm('Orion_V11_Caisse',px0,px1,pz0,pz1,4.5,35,BL);doux('Orion_V11_Caisse',.016)
    boite_cm('Orion_V11_Bandeau',px0-.5,px1+.5,pz0-.5,pz1+.5,35.6,63.4,TX);doux('Orion_V11_Bandeau',.016)
    boite_cm('Orion_V11_Dessus',px0+.6,px1-.6,pz0+.6,pz1-.6,63.4,64.6,BL);boite_cm('Orion_V11_Fente',px0+7,px1-7,pz0+5,pz1-5,64.6,64.8,GF)
    boite_cm('Orion_V11_Affichage',px1+.5,px1+.7,113,129,50,57,AF)
    for k,(x,z) in enumerate([(px0+4,pz0+5),(px1-4,pz0+5),(px0+4,pz1-5),(px1-4,pz1-5)]): boite_cm(f'Orion_V11_Roue{k}',x-2,x+2,z-1,z+1,.6,5,GF)
    gx0,gx1,gz0,gz1=-66,-40,92,142
    boite_cm('Orion_V11_Groupe',gx0,gx1,gz0,gz1,6,47,GC);doux('Orion_V11_Groupe',.025);boite_cm('Orion_V11_Pieds',gx0+3,gx1-3,gz0+4,gz1-4,3,6,GF)
    import math as M_
    bpy.ops.mesh.primitive_cylinder_add(radius=.165,depth=.012,vertices=64,location=pos(gx0+.2,112,.265),rotation=(0,M_.pi/2,0));o=bpy.context.object;o.name='Orion_V11_Ventilo';o.data.materials.append(GF)
    for k,rr in enumerate((.05,.09,.13,.165)):
        bpy.ops.mesh.primitive_torus_add(major_radius=rr,minor_radius=.0035,major_segments=48,minor_segments=6,location=pos(gx0-.6,112,.265),rotation=(0,M_.pi/2,0));o=bpy.context.object;o.name=f'Orion_V11_Grille{k}';o.data.materials.append(GC)
    cu=bpy.data.curves.new('Orion_V11_Gaine','CURVE');cu.dimensions='3D';cu.bevel_depth=.02;sp=cu.splines.new('BEZIER');P=[(px0,128,.22),(-10,134,.10),(-21,134,.045),(-32,130,.09),(gx1,126,.20)];sp.bezier_points.add(len(P)-1)
    for bp_,q_ in zip(sp.bezier_points,P): bp_.co=pos(q_[0],q_[1],q_[2]);bp_.handle_left_type=bp_.handle_right_type='AUTO'
    og=bpy.data.objects.new('Orion_V11_Gaine',cu);scene.collection.objects.link(og);cu.materials.append(BL)
    boite_cm('Orion_V11_DessusFrigo',237,297.5,489,552,200.8,202,mat('V11_Frigo',(.42,.42,.43),rough=.35))
    bpy.data.objects['Orion_led_tv'].visible_camera=False
    boite_cm('Orion_V11_DosTV',146,279,-15.4,-14.6,104,164,GF)
    # ---------- murs selon l'angle ----------
    hautO=[o for o in bpy.data.objects if o.name.startswith('Orion_FacadeO')];av=set(o.name for o in bpy.data.objects)
    facade_ouest(30,False);basO=[o for o in bpy.data.objects if o.name not in av]
    MU={}
    for o in meshes:
        q_=RE_MUR.match(o.name)
        if q_ and int(q_.group(1)) in (1,20,21,2,3): MU.setdefault(int(q_.group(1)),[]).append(o)
    NORM={1:(0,1),20:(0,1),21:(0,1),2:(1,0),3:(0,-1)}
    bl=boite_monde(MU[3][0]);
    import numpy as np
    T0=cible.copy();S0=cam_d.ortho_scale;NA=36
    def murs(i):
        th=math.radians(-45+10*i);d=(math.cos(th),math.sin(th))
        for w,obs in MU.items():
            bas=d[0]*NORM[w][0]+d[1]*NORM[w][1]>.05
            for o in obs: o.scale.z=((H_FACADES_AVANT if bas else H_MUR)+w*.0004)/2.5;affecter(o,M_COUPE if bas else M_MUR)
        bas=-d[0]>.05
        for o in hautO:o.hide_render=bas
        for o in basO:o.hide_render=not bas
        return d
    def axes(d): return np.array([[-d[1],d[0],0],[-math.sin(el)*d[0],-math.sin(el)*d[1],math.cos(el)]])
    PTS=[]
    for i in range(NA):
        d=murs(i);bpy.context.view_layer.update();P=[]
        for o in bpy.data.objects:
            if o.type!='MESH' or o.hide_render or max(o.dimensions)<1.5 or max(o.dimensions)>16: continue
            P+=[tuple(o.matrix_world@Vector(c)) for c in o.bound_box]
        PTS.append((np.array(P),axes(d)))
    K=[]
    for i in range(NA):
        g=min(1,min(10*i,360-10*i)/50);K.append(g*g*(3-2*g))
    def besoin(c,i):
        P,A=PTS[i];q=np.abs((P-c)@A.T).max(0);return max(q[0]/.404,q[1]/(.5*.5625*.985))
    rng=np.random.default_rng(1)
    ref=np.array([(PTS[0][0][:,j].max()+PTS[0][0][:,j].min())/2 for j in range(3)]);best=(1e9,ref)
    for it in range(1500):
        c=best[1]+rng.normal(size=3)*(.6 if it<300 else .12);v=max(besoin(c,i) for i in range(5,32))
        if v<best[0]: best=(v,c)
    S1=best[0];t0v=np.array(T0);CAM=[]
    for i in range(NA):
        c=t0v+(best[1]-t0v)*K[i];sc=S0+(S1-S0)*K[i]
        if i: sc=max(sc,besoin(c,i))
        CAM.append([*[round(float(x),4) for x in c],round(float(sc),4)])
    dit('cadrage',S0,S1,list(T0),[c[3] for c in CAM],'shift',cam_d.shift_x,cam_d.shift_y)
    def tourner(i):
        d=murs(i);c=Vector(CAM[i][:3]);cam_d.ortho_scale=CAM[i][3];dr=Vector((math.cos(el)*d[0],math.cos(el)*d[1],math.sin(el)))
        cam.location=c+dr*80;cam.rotation_euler=(-dr).to_track_quat('-Z','Y').to_euler();fo.rotation_euler=cam.rotation_euler
    json.dump(dict(el=el,cam=CAM),open(D+'cam.json','w'))
    scene.render.use_persistent_data=True;scene.render.use_border=True;scene.render.use_crop_to_border=True
    scene.render.border_min_x,scene.render.border_max_x,scene.render.border_min_y,scene.render.border_max_y=.09,.91,0,1
    scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB'
    try: scene.cycles.denoising_use_gpu=True
    except Exception: pass
    dit('pret',time.time()-t0,scene.cycles.device)
    for lot in J:
        scene.render.resolution_x,scene.render.resolution_y=lot['res'];scene.cycles.samples=lot['spp'];os.makedirs(D+lot['dir'],exist_ok=True)
        for i in lot['angles']:
            tourner(i);t=time.time()
            for nom in lot['rendus']:
                f=D+lot['dir']+f'/{i:02d}_{nom}.png'
                if os.path.exists(f) and not lot.get('refaire'): continue
                if nom=='jour': appliquer_etat(False)
                elif nom=='base': appliquer_etat(True)
                elif nom=='tout': appliquer_etat(True,GROUPES_LUMIERE)
                else: appliquer_etat(True,[g for g in GROUPES_LUMIERE if g.startswith(nom)],True)
                scene.render.filepath=f;bpy.ops.render.render(write_still=True)
            dit(lot['dir'],i,round(time.time()-t,1))
except Exception: dit(traceback.format_exc())
dit('FIN')
