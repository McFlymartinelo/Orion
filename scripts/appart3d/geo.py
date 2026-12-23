import numpy as np,json,zlib,base64
from PIL import Image
g=np.load('cuit/geo.npz');M=json.load(open('cuit/mat.json'))
co=g['co'];li=g['li'];uv=g['uv'];mu=g['mu'];mi=g['mi'];n=len(li)
P=co[li];fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);ar=np.linalg.norm(fn,axis=1,keepdims=True);fn/=np.maximum(ar,1e-12)
# faces toujours dans le noir (doublons caches a l'interieur des meubles) : retirees
J=np.load('cuit/jour.npy').max(2);c_=uv.mean(1);vu_=np.zeros(n)
for p_ in [c_]+[c_*.4+uv[:,k]*.6 for k in range(3)]:
    x_=(p_*2048).astype(int).clip(0,2047);vu_=np.maximum(vu_,J[x_[:,1],x_[:,0]])
garde=(vu_>.0015)|(mu>0);print('retirees',int((~garde).sum()),'aire',round(float(ar[~garde].sum()/2),2),[(M['noms'][k],int(v)) for k,v in sorted(enumerate(np.bincount(mi[~garde],minlength=len(M['noms']))),key=lambda t:-t[1])[:8]])
li=li[garde];uv=uv[garde];mu=mu[garde];mi=mi[garde];fn=fn[garde];ar=ar[garde];n=len(li)
# normales adoucies : faces voisines a moins de 40 degres ; sommets reunis par position
_,pid=np.unique(np.round(co*2000).astype('i8'),axis=0,return_inverse=True);pid=pid.reshape(-1)
c=pid[li].reshape(-1);f=np.repeat(np.arange(n),3);o=np.argsort(c,kind='stable');cs=c[o];deb=np.searchsorted(cs,cs,'left');fin=np.searchsorted(cs,cs,'right')
N=np.zeros((3*n,3));fo=f[o];k=0
while True:
    j=deb+k;ok=j<fin
    if not ok.any() or k>60: break
    a=fo[np.minimum(j,3*n-1)];w=(fn[a]*fn[fo]).sum(1)>.766;N[o]+=np.where((ok&w)[:,None],fn[a]*ar[a],0);k+=1
N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);bad=np.linalg.norm(N,axis=1)<.5;N[bad]=fn[f][bad]
GE=['','cave','pc','lampes_bureau','ruban_tv','hueplay_tv_gauche','hueplay_tv_droite','fixe']
def ge(nom):
    if nom=='V11_Afficheur': return 7
    if nom not in M['emissifs']: return 0
    q=M['emissifs'][nom][0]
    return next(i for i,x in enumerate(GE) if x and q.startswith(x))
E=np.array([ge(x) for x in M['noms']])[mi]
# bords des ilots rentres de 0,8 point : pas de couleur voisine
uq=np.round(uv.reshape(-1,2).astype('f8')*4e6).astype('i8');_,vu=np.unique(np.c_[li.reshape(-1),uq],axis=0,return_inverse=True);vu=vu.reshape(-1,3)
ed=np.sort(np.concatenate([vu[:,[0,1]],vu[:,[1,2]],vu[:,[2,0]]]),axis=1);_,ie,ce=np.unique(ed,axis=0,return_inverse=True,return_counts=True)
seul=ed[ce[ie.reshape(-1)]==1];nb=vu.max()+1;bord=np.zeros(nb,bool);bord[seul.reshape(-1)]=True
A2=uv.astype('f8');mil=A2.mean(1,keepdims=True);dir_=mil-A2;L_=np.linalg.norm(dir_,axis=2,keepdims=True);som=np.zeros((nb,2));dmin=np.full(nb,9.)
np.add.at(som,vu.reshape(-1),(dir_/np.maximum(L_,1e-12)).reshape(-1,2));np.minimum.at(dmin,vu.reshape(-1),L_.reshape(-1))
som/=np.maximum(np.linalg.norm(som,axis=1,keepdims=True),1e-9);dec=som*np.minimum(.8/2048,dmin*.45)[:,None]*bord[:,None]
uv=(A2+dec[vu])
mn=co.min(0);et=(co.max(0)-mn).max()/65535
pos=np.round((co[li].reshape(-1,3)-mn)/et).astype('i8');U=np.round(np.clip(uv.reshape(-1,2),0,1)*65535).astype('i8');nq=np.round(N*127).astype('i8')
w=np.repeat(mu+8*E,3).astype('i8')
V,idx=np.unique(np.c_[w,pos,U,nq],axis=0,return_inverse=True);idx=idx.reshape(-1,3)
# ordre d'apparition : delta petits, cache GPU meilleur
cen=np.round((co[li].mean(1)-mn)*4).astype(int);ordre=np.lexsort((np.arange(n),mi));idx=idx[ordre]
_,prem,inv=np.unique(idx.reshape(-1),return_index=True,return_inverse=True);r=np.argsort(np.argsort(prem));idx=r[inv].reshape(-1,3);V=V[np.unique(np.zeros(1))*0 + np.arange(len(V))] if 0 else V[idx_src] if 0 else V
u=np.empty(len(V),'i8');src=np.sort(prem) ;
orig=np.unique(np.c_[w,pos,U,nq],axis=0,return_inverse=True)[1].reshape(-1,3)[ordre].reshape(-1);V=V[orig[src]]
assert (V[idx.reshape(-1)]==np.unique(np.c_[w,pos,U,nq],axis=0)[orig]).all()
out=b''
def col(a,bits):
    global out
    d=np.diff(a,prepend=0)&((1<<bits)-1)
    for s in range(0,bits,8): out+=((d>>s)&255).astype('u1').tobytes()
for k in(1,2,3): col(V[:,k],16)
col(V[:,0],16)
for k in(4,5): col(V[:,k],16)
for k in(6,7,8): col(V[:,k],8)
col(idx.reshape(-1),24)
vp=np.round((g['vc']-mn)/et).astype('i8').clip(0,65535);vw=np.zeros(len(vp),'i8');vw[g['vt'].reshape(-1)]=np.repeat(g['vw'],3)
for k in range(3): col(vp[:,k],16)
col(vw,16);col(g['vt'].reshape(-1).astype('i8'),24)
lut=np.asarray(Image.open('lut.png').convert('RGB'));out+=lut[::-1].reshape(32,32,32,3).tobytes()  # [v(r?)] rangs : ligne=b, bloc=g, colonne=r
z=zlib.compress(out,9);json.dump(dict(n=len(V),t=len(idx),vn=len(vp),vt=len(g['vt']),min=mn.tolist(),pas=float(et),em=GE,z=base64.b64encode(z).decode()),open('cuit/modele.json','w'))
print(len(V),len(idx),len(out),len(z))
