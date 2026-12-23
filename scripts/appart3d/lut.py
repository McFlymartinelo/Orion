# grille 32^3 passee par l'affichage AgX de Blender ; entree log2 de 2^-12 a 2^5
import bpy,sys,numpy as np
D='model-source/refonte-3d/'
s=bpy.context.scene;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=0;s.view_settings.gamma=1
n=32;v=2.0**(np.arange(n)/(n-1)*17-12);v[0]=0
b,g,r=np.meshgrid(v,v,v,indexing='ij')
px=np.stack([r,g,b,np.ones_like(r)],-1).reshape(n,n*n,4).astype('f4')
im=bpy.data.images.new('lut',n*n,n,alpha=False,float_buffer=True);im.colorspace_settings.name='Linear Rec.709';im.pixels.foreach_set(px.ravel());im.update()
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.render.image_settings.color_depth='8'
im.save_render(D+'lut.png',scene=s)
open(D+'lut.log','w').write('FIN')
