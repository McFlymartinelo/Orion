# Disposition compacte (Pad Lite, ~1097x640) : classes ajoutées puis règles @media
def cl(old,name,n=1):
    global main
    assert main.count(old)>=1,old[:80]
    main=main.replace(old,old.replace(' style="',f' class="{name}" style="',1) if ' style="' in old else old, n)
cl('<header style="','k-h');cl('<footer style="','k-f')
for a,c in [('<main style="flex: 1 1 0; min-height: 0; background: {{ciel}}; padding: 16px 32px 32px; box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 1fr) 320px','k-p'),('<main style="flex: 1 1 0; min-height: 0; background: {{ciel}}; padding: 16px 32px 32px; box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 1fr) 420px','k-p'),('<main style="flex: 1 1 0; min-height: 0; overflow-y: auto','k-p k-r'),
 ('<section aria-label="Télécommande" style="','k-s k-t'),('<section aria-label="Pièce" style="','k-s'),
 ('<div style="align-self: center; position: relative; width: 220px','k-ok'),
 ('<div style="display: flex; align-items: center; gap: 14px; height: 60px','k-l'),
 ('<div style="display: grid; grid-template-columns: 210px minmax(0, 1fr) 64px','k-l2'),
 ('gap: 8px; height: 170px"',None),
 ('<div style="display: flex; justify-content: space-between; align-items: center; height: 52px','k-l3')]:
    if c: cl(a,c)
main=main.replace('<div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; height: 170px"','<div class="k-j" style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; height: 170px"')
cl('<div style="display: flex; justify-content: space-between; align-items: center; height: 60px','k-l4',9)
cl('<div style="display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 68px','k-l5',9)
cl('<div style="display: flex; justify-content: space-between; align-items: center; height: 56px','k-l6',9)
cl('<p style="margin: auto 0 0; font-size: 14px','k-n',9)
cl('<div style="display: flex; flex-direction: column; gap: 10px">\n<sc-for list="{{piece.lampes}}"','k-la')
import re
main=re.sub(r'<h1 style="([^"]*?)font-size: 46px',r'<h1 class="k-h1" style="\1font-size: 46px',main)
main=main.replace('font-size: 168px','font-size: clamp(120px, 21vh, 168px)')
main=main.replace('min-width: 1100px; min-height: 740px','min-width: 1000px; min-height: 560px')
# télécommande et cave sur une même ligne : une rangée de moins
i=main.index('<sc-if value="{{estSejour}}" hint-placeholder-val="{{false}}"><button onClick="{{ouvrirTelec}}"');j=main.index('</div></sc-if>\n</section>',i)
bloc=main[i:j].replace('font-weight: 600; padding: 0"','font-weight: 600; padding: 0 22px"').replace('Ouvrir la télécommande','Télécommande')
main=main[:i]+'<div style="display: flex; align-items: center; justify-content: space-between; gap: 16px">'+bloc.replace('<div style="display: flex; justify-content: space-between"><span style="font-weight: 600">{{piece.lireN}}','<div style="flex: 1; display: flex; justify-content: space-between; gap: 8px"><span style="font-weight: 600">{{piece.lireN}}')+'</div>'+main[j:]
K='''@media (max-height:720px){
.k-h{height:56px!important}.k-f{height:68px!important;padding:6px 32px 12px!important}
.k-h1{font-size:36px!important}.k-s .k-h1{font-size:28px!important}
.k-p{padding:8px 32px 16px!important;row-gap:16px!important}
.k-s{padding:12px 20px!important;gap:12px!important;bottom:-60px!important}.k-t{gap:8px!important}
.k-la{gap:4px!important}.k-ok{width:196px!important;height:196px!important}
.k-l{height:52px!important}.k-l2{height:38px!important}.k-j{height:128px!important}
.k-l3{height:45px!important}.k-l4{height:48px!important}.k-l5{min-height:60px!important}.k-l6{height:48px!important}
.k-n{display:none}
}
'''
STYLE=STYLE.replace('@media (prefers',K+'@media (prefers')

exec(open('../courbes.py',encoding='utf-8').read())
main=remplacer(main,'flex: 1; min-height: 180px','20px 0 28px 44px',True,12,'{{','}}')
for n,co in PUCES:
    assert f'<span>{n}</span><span' in main
    main=main.replace(f'<span>{n}</span><span',puce(n,co)+'<span')

exec(open('../energie.py',encoding='utf-8').read())
i,j=decouper(main,'{{','}}')
main=main[:i]+'<sc-if value="{{energie}}" hint-placeholder-val="{{false}}">'+page_tablette(switch('e').replace('{{','[[').replace('}}',']]'),H1).replace('[[','{{').replace(']]','}}')+main[j:]
