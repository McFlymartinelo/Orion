import numpy as np,json,sys,os,cv2,time
from PIL import Image
cv2.setNumThreads(4)
T=2048
if not os.path.exists('cuit/raster2.npz'):
    g=np.load('cuit/geo.npz');uv=g['uv'].astype('f8');P=g['co'][g['li']].astype('f8');n=len(uv)
    tid=np.full((T,T),0,'i4');q=np.round((uv*T-.5)*16).astype('i4')
    for i in range(n): cv2.fillConvexPoly(tid,q[i],i+1,lineType=8,shift=4)
    ok=tid>0;y,x=np.nonzero(ok);t=tid[ok]-1
    a=uv[t]*T-.5;e1=a[:,1]-a[:,0];e2=a[:,2]-a[:,0];d=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0];d=np.where(np.abs(d)<1e-9,1e-9,d)
    p=np.c_[x,y]-a[:,0];b=((p[:,0]*e2[:,1]-p[:,1]*e2[:,0])/d).clip(-.5,1.5);c=((e1[:,0]*p[:,1]-e1[:,1]*p[:,0])/d).clip(-.5,1.5)
    W=P[t];pos=W[:,0]+b[:,None]*(W[:,1]-W[:,0])+c[:,None]*(W[:,2]-W[:,0])
    N=np.cross(W[:,1]-W[:,0],W[:,2]-W[:,0]);N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
    PM=np.full((T,T,3),1e3,'f4');PM[ok]=pos;NM=np.zeros((T,T,3),'f4');NM[ok]=N
    np.savez('cuit/raster2.npz',ok=ok,P=PM,N=NM);print('raster',ok.mean())
r=np.load('cuit/raster2.npz');ok=r['ok'];P=r['P'];N=r['N']
cv_=(np.load('cuit/jour.npy').max(2)>1e-4);print('texels non cuits retires',round(float((ok&~cv_).sum()/ok.sum()),4));ok=ok&cv_
_,lab=cv2.distanceTransformWithLabels((~ok).astype('u1'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
yy,xx=np.nonzero(ok);pl=np.zeros(lab.max()+1,'i8');pl[lab[ok]]=yy*T+xx;proche=pl[lab]
def dec(a,dy,dx): return cv2.warpAffine(a,np.float32([[1,0,dx],[0,1,dy]]),(T,T),flags=cv2.INTER_NEAREST,borderValue=(1e3,1e3,1e3))
def lucioles(L):
    m=np.stack([cv2.medianBlur(np.ascontiguousarray(L[:,:,k]),5) for k in range(3)],2)
    return np.minimum(L,m*1.5+.004*np.percentile(L,99.5))
def lisse(L,passes,sl):
    for k in range(passes):
        s=1<<k;S=np.zeros_like(L);w=np.zeros((T,T,1),'f4');lo=np.log2(L.mean(2,keepdims=True)+.004)
        for dy in(-1,0,1):
            for dx in(-1,0,1):
                h=(2-abs(dx))*(2-abs(dy))/16
                if not dx and not dy: S+=h*L;w+=h;continue
                Q=dec(P,dy*s,dx*s);R=dec(N,dy*s,dx*s);q=dec(L,dy*s,dx*s);q=q.reshape(T,T,-1);l=dec(lo,dy*s,dx*s).reshape(T,T,1)
                c=h*np.exp(-((Q-P)**2).sum(2,keepdims=True)/(2*(.03*s)**2)-((l-lo)/(sl/(1+k*.5)))**2)*(np.clip((R*N).sum(2,keepdims=True),0,1)**16)
                S+=c*q;w+=c
        L=S/w
    return L
E=json.load(open('cuit/echelles.json')) if os.path.exists('cuit/echelles.json') else {}
for nom in sys.argv[1:]:
    t=time.time()
    if nom=='albedo':
        a=Image.open('cuit/albedo.png').convert('RGB').transpose(Image.FLIP_TOP_BOTTOM);a.save('web/albedo.webp',quality=84,method=4);continue
    if nom=='jour_soleil': L=np.load('cuit/jour.npy').astype('f4');S=np.load('cuit/soleil.npy').astype('f4');L=lisse(lucioles(L),4,1.6)+lisse(S,2,.8)
    else: L=lisse(lucioles(np.load('cuit/'+nom+'.npy').astype('f4')),4,1.6)
    L=L.reshape(-1,3)[proche.reshape(-1)].reshape(T,T,3);couleur=nom in('jour_soleil','nuit')
    m=L[ok].mean(0);teinte=(m/max(m.max(),1e-9)).tolist()
    if not couleur: L=L.max(2,keepdims=True)
    e=float(np.percentile(L[ok],99.97));I=np.clip(np.sqrt(np.clip(L/e,0,1))*255+.5,0,255).astype('u1')
    im=Image.fromarray(I if couleur else I[:,:,0]);im.save('web/'+nom+'.webp',quality=88 if couleur else 82,method=4)
    json.dump(dict(e=e,t=teinte),open('web/'+nom+'.json','w'));print(nom,round(time.time()-t,1),round(e,3),[round(v,2) for v in teinte],os.path.getsize('web/'+nom+'.webp')//1024,'Ko')
